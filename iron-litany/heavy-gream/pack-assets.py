"""Build the public Heavy Gream rig and motion packet from a local Practice HTML."""

import argparse
import base64
import gzip
import json
import math
import re
import struct
from pathlib import Path


SCRIPT = re.compile(
    r'<script\b[^>]*\bid="(data|new-model|practice-motion)"[^>]*>(.*?)</script>',
    re.DOTALL,
)
PRIVATE_OR_MEDIA = re.compile(
    rb"sourceArchive|file://|[a-z]:[\\/]|(?:/Users/|/home/)|data:image/|"
    rb"\.(?:zip|dae|blend|png|jpe?g|webp|gif)\b",
    re.IGNORECASE,
)
FIST_PREFIX = "Supplied fist | "
NODE_EXTRAS = {"role", "fitting", "shieldSurface", "part", "floorProfileYZ"}


def public_json(value):
    raw = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
    if PRIVATE_OR_MEDIA.search(raw):
        raise ValueError("Unexpected source path, archive reference, or media in output")
    return raw


def read_glb(raw):
    magic, version, size, json_size, json_kind = struct.unpack_from("<4sIII4s", raw)
    binary_offset = 20 + json_size
    binary_size, binary_kind = struct.unpack_from("<I4s", raw, binary_offset)
    if (
        (magic, version, size, json_kind, binary_kind)
        != (b"glTF", 2, len(raw), b"JSON", b"BIN\x00")
        or binary_offset + 8 + binary_size != len(raw)
    ):
        raise ValueError("Expected a glTF 2.0 binary with one JSON and one BIN chunk")
    model = json.loads(raw[20:binary_offset])
    if (
        len(model["buffers"]) != 1
        or "uri" in model["buffers"][0]
        or any(model.get(key) for key in ("images", "textures", "extensionsUsed"))
    ):
        raise ValueError("Expected a self-contained rig with untextured mesh geometry")
    return model, raw[binary_offset + 8 :]


class RigBuffers:
    """Rebuild only views reached by mesh, animation, and skin accessors."""

    def __init__(self, model, original_blob, hand_primitives):
        self.source_blob = original_blob
        self.source_accessors = model["accessors"]
        self.source_views = model["bufferViews"]
        self.accessor_ids = {}
        self.view_ids = {}
        self.blob = bytearray()
        self.accessors = []
        self.views = []
        self.hand_ranges = []
        for primitive in hand_primitives:
            for index in [primitive["indices"], *primitive["attributes"].values()]:
                view = self.source_views[self.source_accessors[index]["bufferView"]]
                start = view.get("byteOffset", 0)
                self.hand_ranges.append((start, start + view["byteLength"]))

    def add_view(self, data, properties):
        self.blob.extend(bytes(-len(self.blob) % 4))
        index = len(self.views)
        self.views.append({**properties, "buffer": 0, "byteOffset": len(self.blob), "byteLength": len(data)})
        self.blob.extend(data)
        return index

    def keep_accessor(self, index):
        if index in self.accessor_ids:
            return self.accessor_ids[index]
        accessor = self.source_accessors[index].copy()
        old_view_id = accessor["bufferView"]
        if old_view_id not in self.view_ids:
            view = self.source_views[old_view_id]
            start = view.get("byteOffset", 0)
            end = start + view["byteLength"]
            if not (0 <= start <= end <= len(self.source_blob)) or view["buffer"] != 0:
                raise ValueError("Invalid source buffer range")
            if any(start < right and left < end for left, right in self.hand_ranges):
                raise ValueError("Retained rig data overlaps external hand geometry")
            self.view_ids[old_view_id] = self.add_view(self.source_blob[start:end], view)
        accessor["bufferView"] = self.view_ids[old_view_id]
        new_index = len(self.accessors)
        self.accessors.append(accessor)
        self.accessor_ids[index] = new_index
        return new_index

    def add_accessor(self, data, *, target, component_type, kind, count, bounds=None):
        index = len(self.accessors)
        accessor = {
            "bufferView": self.add_view(data, {"target": target}),
            "componentType": component_type,
            "count": count,
            "type": kind,
        }
        if bounds is not None:
            accessor["min"], accessor["max"] = bounds
        self.accessors.append(accessor)
        return index

    def encode(self, model):
        self.blob.extend(bytes(-len(self.blob) % 4))
        model["accessors"] = self.accessors
        model["bufferViews"] = self.views
        model["buffers"] = [{"byteLength": len(self.blob)}]
        meta = public_json(model)
        meta += b" " * (-len(meta) % 4)
        return (
            struct.pack("<4sIII4s", b"glTF", 2, 28 + len(meta) + len(self.blob), len(meta), b"JSON")
            + meta
            + struct.pack("<I4s", len(self.blob), b"BIN\x00")
            + self.blob
        )


def shape_faces(name, low, high):
    """Make original beveled plates or radial hardware inside a fitted local box."""
    center = [(a + b) * .5 for a, b in zip(low, high)]
    radius = [(b - a) * .5 for a, b in zip(low, high)]
    if name.startswith(("Joint roller", "Link pin")):
        pin = name.startswith("Link pin")
        sides = 8 if pin else 12
        outline = [(math.cos(math.tau * i / sides), math.sin(math.tau * i / sides)) for i in range(sides)]
        axis = 1
        profile = ((-1, 1), (1, 1)) if pin else ((-1, .82), (-.71, 1), (.71, 1), (1, .82))
    else:
        outline = [(1, .66), (.70, 1), (-.70, 1), (-1, .66), (-1, -.66), (-.70, -1), (.70, -1), (1, -.66)]
        axis = min(range(3), key=radius.__getitem__)
        profile = ((-1, .85), (-.55, 1), (.55, 1), (1, .85))

    u, v = (axis + 1) % 3, (axis + 2) % 3
    rings = []
    for height, inset in profile:
        ring = []
        for a, b in outline:
            point = center.copy()
            point[axis] += height * radius[axis]
            point[u] += a * inset * radius[u]
            point[v] += b * inset * radius[v]
            ring.append(point)
        rings.append(ring)
    yield rings[0][::-1]
    for bottom, top in zip(rings, rings[1:]):
        for i in range(len(outline)):
            j = (i + 1) % len(outline)
            yield [bottom[i], bottom[j], top[j], top[i]]
    yield rings[-1]


def replacement_primitive(buffers, source, name):
    bounds = buffers.source_accessors[source["attributes"]["POSITION"]]
    low, high = bounds["min"], bounds["max"]
    positions, normals, indices = bytearray(), bytearray(), []
    vertex_count = 0
    for face in shape_faces(name, low, high):
        ax, ay, az = (b - a for a, b in zip(face[0], face[1]))
        bx, by, bz = (c - a for a, c in zip(face[0], face[2]))
        cross = (ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx)
        length = math.hypot(*cross)
        normal = struct.pack("<fff", *(n / length for n in cross))
        for point in face:
            positions.extend(struct.pack("<fff", *point))
            normals.extend(normal)
        for offset in range(1, len(face) - 1):
            indices.extend((vertex_count, vertex_count + offset, vertex_count + offset + 1))
        vertex_count += len(face)

    return {
        "attributes": {
            "POSITION": buffers.add_accessor(positions, target=34962, component_type=5126,
                                              kind="VEC3", count=vertex_count, bounds=(low, high)),
            "NORMAL": buffers.add_accessor(normals, target=34962, component_type=5126,
                                            kind="VEC3", count=vertex_count),
        },
        "indices": buffers.add_accessor(struct.pack(f"<{len(indices)}H", *indices), target=34963,
                                        component_type=5123, kind="SCALAR", count=len(indices)),
        "material": source["material"],
    }


def public_rig(source):
    model, original_blob = read_glb(source)
    hand_names = {
        node["mesh"]: node["name"].removeprefix(FIST_PREFIX)
        for node in model["nodes"]
        if node["name"].startswith(FIST_PREFIX)
    }
    if len(hand_names) != 43 or any(
        node.get("mesh") in hand_names and not node["name"].startswith(FIST_PREFIX)
        for node in model["nodes"]
    ):
        raise ValueError("Unexpected inventory of 43 fitted hand mesh parts")
    hand_meshes = [model["meshes"][index] for index in hand_names]
    if any(len(mesh["primitives"]) != 1 for mesh in hand_meshes):
        raise ValueError("Expected a single primitive per fitted hand part")
    buffers = RigBuffers(model, original_blob, [mesh["primitives"][0] for mesh in hand_meshes])

    for index, mesh in enumerate(model["meshes"]):
        if index in hand_names:
            name = hand_names[index]
            mesh["name"] = f"Rail Fist | {name}"
            mesh["primitives"] = [replacement_primitive(buffers, mesh["primitives"][0], name)]
            continue
        for primitive in mesh["primitives"]:
            primitive["attributes"] = {key: buffers.keep_accessor(value) for key, value in primitive["attributes"].items()}
            primitive["indices"] = buffers.keep_accessor(primitive["indices"])
    for animation in model["animations"]:
        for sampler in animation["samplers"]:
            sampler["input"] = buffers.keep_accessor(sampler["input"])
            sampler["output"] = buffers.keep_accessor(sampler["output"])
    for skin in model["skins"]:
        skin["inverseBindMatrices"] = buffers.keep_accessor(skin["inverseBindMatrices"])

    model["asset"]["generator"] = "Heavy Gream asset packer"
    for node in model["nodes"]:
        source_extras = node.pop("extras", {})
        extras = {key: value for key, value in source_extras.items() if key in NODE_EXTRAS}
        if extras.get("shieldSurface") and isinstance(source_extras.get("sourceNode"), int):
            extras["sourceNode"] = source_extras["sourceNode"]
        if extras:
            node["extras"] = extras
    return buffers.encode(model)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_html", type=Path)
    parser.add_argument("output_dir", type=Path)
    args = parser.parse_args()
    scripts = dict(SCRIPT.findall(args.source_html.read_text("utf-8")))
    if scripts.keys() != {"data", "new-model", "practice-motion"}:
        parser.error("Expected the data, new-model, and practice-motion scripts in the Practice HTML")
    data = json.loads(scripts["data"])
    motion = json.loads(gzip.decompress(base64.b64decode(scripts["practice-motion"])))
    packet = {key: data[key] for key in ("clips", "practiceProps", "effects")}
    packet["motions"] = motion
    motion_gzip = gzip.compress(public_json(packet), mtime=0)
    rig = public_rig(gzip.decompress(base64.b64decode(scripts["new-model"])))

    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "rig.glb").write_bytes(rig)
    (args.output_dir / "motion.json.gz").write_bytes(motion_gzip)
    print(f"rig.glb: {len(rig):,} bytes | motion.json.gz: {len(motion_gzip):,} bytes")


if __name__ == "__main__":
    main()
