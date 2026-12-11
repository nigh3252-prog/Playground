import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { loadHeavyGream } from "./actor.js";

const METERS_PER_PIXEL = .062;
const TILT = THREE.MathUtils.degToRad(19);
const SIN_TILT = Math.sin(TILT);
const COS_TILT = Math.cos(TILT);
const RELEASE_MS = 160;
const MAX_POOLED_SPRITES = 12;
const MAX_POOLED_PIXELS = 512 * 512;

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xd6e6f4, 0x666f70, .99));
  const key = new THREE.DirectionalLight(0xffecd8, 2.13);
  key.position.set(-5.7, 10, 5.6);
  const rim = new THREE.DirectionalLight(0xc7e2ff, 1.17);
  rim.position.set(3, 6, -5);
  scene.add(key, rim);
}

function createEnvironment(renderer) {
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    return generator.fromScene(room, .025);
  } finally {
    generator.dispose();
    room.dispose();
  }
}

function disposeRenderer(renderer) {
  renderer.dispose();
  if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
}

function createSpriteTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function createSprite(geometry, camera) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  const texture = createSpriteTexture(canvas);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    // Fully transparent pixels must leave the shared depth buffer untouched.
    alphaTest: .5 / 255,
    toneMapped: false
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.quaternion.copy(camera.quaternion);
  return { canvas, context, texture, mesh, offset: new THREE.Vector3(), releaseAt: null };
}

function paintSprite(sprite, draw, bounds, ratio) {
  const { canvas, context } = sprite;
  // Align each local canvas to the original pixel grid. Grow in blocks so
  // scrolling past a fractional pixel never reallocates the texture.
  const left = Math.floor(bounds.left * ratio) - 1;
  const top = Math.floor(bounds.top * ratio) - 1;
  const width = Math.ceil(bounds.width * ratio) + 3;
  const height = Math.ceil(bounds.height * ratio) + 3;
  if (width > canvas.width || height > canvas.height) {
    // WebGL textures have immutable storage after their first upload. A pooled
    // pickup canvas can grow into an enemy or reward card; replace the texture
    // rather than uploading a larger image into its old GPU allocation.
    sprite.texture.dispose();
    if (width > canvas.width) canvas.width = Math.ceil(width / 16) * 16;
    if (height > canvas.height) canvas.height = Math.ceil(height / 16) * 16;
    sprite.texture = createSpriteTexture(canvas);
    sprite.mesh.material.map = sprite.texture;
    sprite.mesh.material.needsUpdate = true;
  }

  context.resetTransform();
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.save();
  try {
    context.beginPath();
    context.rect(0, 0, width, height);
    context.clip();
    context.beginPath();
    context.setTransform(ratio, 0, 0, ratio, -left, -top);
    draw(context);
  } finally {
    context.restore();
  }
  sprite.texture.needsUpdate = true;
  return {
    x: (left + canvas.width / 2) / ratio,
    y: (top + canvas.height / 2) / ratio
  };
}

function disposeSprite(sprite) {
  sprite.mesh.removeFromParent();
  sprite.mesh.material.dispose();
  sprite.texture.dispose();
}

// Use the same world-space view as the Canvas2D floor and effects, but
// project directly into the final screen buffer so wide fields don't crop.
export function updateStageProjection(camera, view, width, height) {
  const left = view?.left ?? 0, right = view?.right ?? width;
  const top = view?.top ?? 0, bottom = view?.bottom ?? height;
  const next = [(left - width / 2) * METERS_PER_PIXEL, (right - width / 2) * METERS_PER_PIXEL,
    (height / 2 - top) * METERS_PER_PIXEL, (height / 2 - bottom) * METERS_PER_PIXEL];
  if (camera.left === next[0] && camera.right === next[1]
      && camera.top === next[2] && camera.bottom === next[3]) return;
  [camera.left, camera.right, camera.top, camera.bottom] = next;
  camera.updateProjectionMatrix();
}

export async function createHeavyGreamStage(width = 640, height = 360) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  let assets;
  let environment;
  try {
    assets = await loadHeavyGream();
    renderer.setClearColor(0, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .98;
    renderer.setSize(width, height, false);
    environment = createEnvironment(renderer);
  } catch (error) {
    disposeRenderer(renderer);
    throw error;
  }

  const scene = new THREE.Scene();
  scene.environment = environment.texture;
  scene.environmentIntensity = .46;
  addLights(scene);

  const halfWidth = width * METERS_PER_PIXEL / 2;
  const halfHeight = height * METERS_PER_PIXEL / 2;
  const distance = height * METERS_PER_PIXEL / SIN_TILT + 40;
  const camera = new THREE.OrthographicCamera(
    -halfWidth, halfWidth, halfHeight, -halfHeight, .1, distance * 2
  );
  const cameraUp = new THREE.Vector3(0, COS_TILT, -SIN_TILT);
  const towardCamera = new THREE.Vector3(0, SIN_TILT, COS_TILT);
  camera.position.copy(towardCamera).multiplyScalar(distance);
  camera.lookAt(0, 0, 0);

  const geometry = new THREE.PlaneGeometry(1, 1);
  const actors = new Map();
  const sprites = new Map();
  const spritePool = [];
  const screenBounds = { left: 0, top: 0, width, height };
  const logicalCenter = new THREE.Vector3();
  let generation = 0;
  let pixelRatio = 1;
  let environmentDirty = false;
  let disposed = false;

  const handleRestore = () => { environmentDirty = true; };
  renderer.domElement.addEventListener("webglcontextrestored", handleRestore);

  function positionOnStage(target, entry) {
    // Camera-up dot position gives (screen center - lane + jump height).
    return target.set(
      (entry.x - width / 2) * METERS_PER_PIXEL,
      (entry.height ?? 0) * METERS_PER_PIXEL / COS_TILT,
      (entry.lane - height / 2) * METERS_PER_PIXEL / SIN_TILT
    );
  }

  function offsetInView(target, dx, dy) {
    target.x += dx * METERS_PER_PIXEL;
    target.addScaledVector(cameraUp, -dy * METERS_PER_PIXEL);
    return target;
  }

  function updateActors(entries) {
    for (const entry of entries) {
      if (!entry.pose) continue;
      let state = actors.get(entry.id);
      if (!state) {
        state = { actor: assets.createActor(scene), position: new THREE.Vector3() };
        actors.set(entry.id, state);
      }
      state.generation = generation;
      positionOnStage(state.position, entry);
      state.actor.update({ ...entry.pose, position: state.position });
    }
    for (const [id, state] of actors) {
      if (state.generation === generation) continue;
      state.actor.dispose();
      actors.delete(id);
    }
  }

  function updateSprite(sprite, entry, depthBias, now) {
    const bounds = entry.bounds ?? screenBounds;
    const center = paintSprite(sprite, entry.draw, bounds, pixelRatio);
    const boundsX = bounds.left + bounds.width / 2;
    const boundsY = bounds.top + bounds.height / 2;
    positionOnStage(logicalCenter, entry);
    offsetInView(logicalCenter, boundsX - entry.x, boundsY - entry.lane + (entry.height ?? 0));

    const grip = actors.get(entry.heldBy)?.actor.grip();
    let releaseWeight = 1;
    if (grip) {
      sprite.offset.subVectors(grip, logicalCenter);
      sprite.releaseAt = null;
    } else if (sprite.offset.lengthSq() > 0) {
      sprite.releaseAt ??= now;
      const elapsed = THREE.MathUtils.clamp((now - sprite.releaseAt) / RELEASE_MS, 0, 1);
      releaseWeight = (1 - elapsed) ** 2;
      if (elapsed === 1) sprite.offset.set(0, 0, 0);
    }

    const { mesh, canvas } = sprite;
    offsetInView(mesh.position.copy(logicalCenter), center.x - boundsX, center.y - boundsY);
    mesh.position.addScaledVector(sprite.offset, releaseWeight);
    mesh.position.addScaledVector(towardCamera, depthBias);
    mesh.scale.set(
      canvas.width * METERS_PER_PIXEL / pixelRatio,
      canvas.height * METERS_PER_PIXEL / pixelRatio,
      1
    );
  }

  function updateSprites(entries, now) {
    for (const [index, entry] of entries.entries()) {
      if (entry.pose || !entry.draw) continue;
      let sprite = sprites.get(entry.id);
      if (!sprite) {
        sprite = spritePool.pop() ?? createSprite(geometry, camera);
        scene.add(sprite.mesh);
        sprites.set(entry.id, sprite);
      }
      sprite.generation = generation;
      updateSprite(sprite, entry, index / entries.length * .001, now);
    }
    for (const [id, sprite] of sprites) {
      if (sprite.generation === generation) continue;
      sprites.delete(id);
      sprite.mesh.removeFromParent();
      if (spritePool.length >= MAX_POOLED_SPRITES
        || sprite.canvas.width * sprite.canvas.height > MAX_POOLED_PIXELS) {
        disposeSprite(sprite);
      } else {
        sprite.offset.set(0, 0, 0);
        sprite.releaseAt = null;
        spritePool.push(sprite);
      }
    }
  }

  function draw(ctx, frame) {
    if (disposed || renderer.getContext().isContextLost()) return false;
    if (environmentDirty) {
      environment.dispose();
      environment = createEnvironment(renderer);
      scene.environment = environment.texture;
      environmentDirty = false;
    }

    const ratio = frame.pixelRatio > 0 && Number.isFinite(frame.pixelRatio) ? frame.pixelRatio : 1;
    const renderRatio = Math.min(ratio, renderer.capabilities.maxTextureSize / Math.max(width, height));
    if (renderRatio !== pixelRatio) {
      pixelRatio = renderRatio;
      renderer.setPixelRatio(pixelRatio);
    }

    ++generation;
    updateActors(frame.entries);
    const now = Number.isFinite(frame.clock) ? frame.clock * 1000 / 60 : performance.now();
    updateSprites(frame.entries, now);
    updateStageProjection(camera, frame.view, width, height);
    renderer.render(scene, camera);
    if (renderer.getContext().isContextLost()) return false;

    // The original Canvas2D transform applies backing-pixel scale and shake.
    ctx.drawImage(renderer.domElement, 0, 0, width, height);
    return true;
  }

  function clear() {
    if (disposed) return;
    ++generation;
    updateActors([]);
    updateSprites([], 0);
  }

  function dispose() {
    if (disposed) return;
    clear();
    disposed = true;
    renderer.domElement.removeEventListener("webglcontextrestored", handleRestore);
    for (const sprite of spritePool) disposeSprite(sprite);
    spritePool.length = 0;
    geometry.dispose();
    environment.dispose();
    disposeRenderer(renderer);
  }

  return { clips: assets.clips, draw, clear, dispose };
}
