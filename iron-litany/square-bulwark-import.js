(() => {
  'use strict';

  // This is the approved orange-and-bronze Lab build. Only that exact file may run,
  // and only inside a temporary opaque-origin frame. No artwork is included here.
  const labSHA256 = '018a701f132d38e731acda13b56bae07ae15db4ad42d5f27d6e8aa19e1426b83';
  const aliases = {
    walkBack: 'backwalk', jumpRise: 'air', jumpFall: 'fall', light4: 'rise', heavy: 'shield',
    forwardHeavy: 'dyna', airSlam: 'airPlant', grabThrow: 'grabSlam', getUp: 'getup',
    shiningHold: 'shiningBurn'
  };
  const clipNames = [
    'idle','walk','backwalk','run','dodge','dodgeBack','boostAir','jump','air','fall','land',
    'guardRaise','guard','guardLower','hurt','down','getup','light1','light2','light3','rise','shield','dyna',
    'ram','airLight','airDive','airPlant','grabReach','grabHold','grabPunch','grabSlam','super',
    'shiningReach','shiningBurn','shiningRelease'
  ];
  const sourceHeight = 104;
  let bank;
  let activeImport;

  function labRenderer() {
    const key = 'iron-litany-square-bulwark';
    const readLab = async () => {
      for (let wait = 0; !ready && wait < 400; wait++) {
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      if (!ready) throw new Error('The Lab sprite sheets could not be decoded.');
      const clips = {
        idle:[0], walk:[20], backwalk:[21], run:[100], dodge:[100], dodgeBack:[105], boostAir:[101],
        jump:[40], air:[41], fall:[44], land:[47], guardRaise:[120], guard:[130], guardLower:[140],
        hurt:[5000], down:[5110], getup:[5120],
        light1:[200], light2:[1000], light3:[210], rise:[squareRisingShield], shield:[squareShieldBlast],
        dyna:[squareDynaBlow], ram:[squareShoulderRam], airLight:[squareAirBlade], airDive:[squareKneeBlades],
        airPlant:[squareKneePlant], grabReach:[800], grabHold:[840,0,1], grabPunch:[squareGrabPunch],
        grabSlam:[840], super:[squareGigaCrush], shiningReach:[shiningArmId,0,shiningArmRetractAt],
        shiningBurn:[shiningArmId,0,shiningArmGripTicks], shiningRelease:[shiningArmId,shiningArmRetractAt]
      };
      const anchorX = 214, anchorY = 210;
      canvas.width = 520;
      canvas.height = 294;
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(1/SCALE,0,0,1/SCALE,0,0);
      const x = anchorX*SCALE, y = anchorY*SCALE;
      const edge = 2048;
      const atlases = [];
      const instructions = {};
      let atlas, paint, left, top, rowHeight;
      function page() {
        atlas = document.createElement('canvas');
        atlas.width = atlas.height = edge;
        paint = atlas.getContext('2d');
        atlases.push(atlas);
        left = top = rowHeight = 0;
      }
      function capture() {
        const {data} = ctx.getImageData(0,0,canvas.width,canvas.height);
        let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
        for (let cy=0;cy<canvas.height;cy++) {
          for (let cx=0;cx<canvas.width;cx++) {
            if (!data[(cy*canvas.width+cx)*4+3]) continue;
            minX=Math.min(minX,cx);minY=Math.min(minY,cy);
            maxX=Math.max(maxX,cx);maxY=Math.max(maxY,cy);
          }
        }
        if (maxX < 0) return null;
        const w=maxX-minX+1, h=maxY-minY+1;
        if (!atlas) page();
        if (left+w>edge) {left=0;top+=rowHeight;rowHeight=0;}
        if (top+h>edge) page();
        paint.drawImage(canvas,minX,minY,w,h,left,top,w,h);
        const tile=[atlases.length-1,left,top,w,h,minX-anchorX,minY-anchorY];
        left+=w;rowHeight=Math.max(rowHeight,h);
        return tile;
      }
      function clear() {
        ctx.clearRect(0,0,canvas.width*SCALE,canvas.height*SCALE);
      }
      function reactionPose(id, frame) {
        const body = assets.Blodia.actions[id].frames[frame];
        const socket = assets.Blodia.actions[id+10000].frames[frame];
        const bank = assets.Riot.actions[id+10000].frames;
        const arm = bank[Math.round(frame*(bank.length-1)/Math.max(1,assets.Blodia.actions[id].frames.length-1))];
        paintSquareArmor('Blodia',body,x,y,1);
        paintSquareArmor('Riot',arm,x+(socket[4]-arm[4]-24)*SCALE,y+(socket[5]-arm[5]-5)*SCALE,1);
      }
      function impactTick(name,id,action) {
        if (name==='airPlant') return 0;
        if (name==='grabPunch') return squareGrabPunchImpact;
        if (name==='grabReach') return 12;
        if (name==='grabSlam') return action.frames.slice(0,smashProfiles.Riot.throw.impact-1)
          .reduce((count,entry)=>count+timing(entry),1);
        const first = action.hit?.findIndex(boxes=>boxes.length);
        if (first<0 || first==null) return null;
        return action.frames.slice(0,first).reduce((sum,frame)=>sum+timing(frame),0);
      }
      for (const [name,[id,start=0,end]] of Object.entries(clips)) {
        const reaction = !squareActions[id];
        const action = reaction ? assets.Blodia.actions[id] : squareActions[id];
        const length = (end ?? action.duration ?? action.length)-start;
        const impact = impactTick(name,id,action);
        const sampleCount = Math.min(44,Math.max(1,length));
        const ticks = new Set(Array.from({length:sampleCount},(_,i)=>
          start+Math.round(i*(length-1)/Math.max(1,sampleCount-1))));
        if (impact!==null && impact>=start && impact<start+length) ticks.add(impact);
        const frames=[];
        for (const sample of [...ticks].sort((a,b)=>a-b)) {
          clear();
          let time=sample, age=-1, grip=null, rear=null;
          const hold=name==='shiningBurn';
          if (hold) {
            age=sample-start;
            time=Math.min(17+age,shiningArmRetractAt-1);
          }
          const bank = reaction ? assets.Blodia.actions : squareActions;
          const index=currentFrame(id,time,false,bank);
          if ((name==='grabHold'||name==='grabPunch'||name==='grabSlam') && (id!==840||index<14)) {
            const point=squareHeldPosition(id,index,x,0,1);
            grip=[(point.x-x)/SCALE,point.z/SCALE];
          } else if (hold) {
            const [gx,gy]=shiningArmGrip(index);
            grip=[gx/SCALE,Math.max(0,-gy/SCALE-38)];
          }
          if (reaction) {
            reactionPose(id,index);
          } else {
            const originalDrawTarget=drawTarget;
            drawTarget=()=>{
              rear=capture();
              clear();
            };
            const originalMove=actor.move;
            if (hold) {
              inspect.id=null;
              actor.move={shiningGrip:{start:17,age}};
            }
            try {
              drawSquare(id,index,time,x,y,1,grip ? target : undefined);
              for (const spec of action.effects) {
                if (time<spec.at || time>=spec.at+spec.lifespan) continue;
                const shot=effectStart(spec,x,y,1);
                shot.age=time-spec.at;
                drawShot(shot);
              }
              const burn=age-shiningArmBurnStart;
              const riot=assets.Riot;
              if (burn>=0 && burn<riot.actions[riotBurn].length) {
                const flame=riot.actions[riotBurn].frames[currentFrame(riotBurn,burn,false,riot.actions)];
                paintSprite(riot.image,flame,x+grip[0]*SCALE,y-(grip[1]+30)*SCALE,1,SCALE*.72);
              }
            } finally {
              drawTarget=originalDrawTarget;
              actor.move=originalMove;
            }
          }
          frames.push({
            at:(sample-start)/Math.max(1,length-1),
            rear, front:capture(), grip
          });
        }
        instructions[name]={
          frames,
          impact:impact!==null && impact>=start && impact<start+length
            ? (impact-start)/Math.max(1,length-1) : null
        };
      }
      const images=await Promise.all(atlases.map(atlas=>createImageBitmap(atlas)));
      parent.postMessage({key,instructions,images},'*',images);
    };
    readLab().catch(error=>parent.postMessage({key,error:String(error.message)},'*'));
  }

  async function renderFile(file) {
    if (!file || typeof file.arrayBuffer!=='function' || file.size>20*1024*1024) {
      throw new Error('Choose the approved mech-sparring-lab.html file.');
    }
    const bytes=await file.arrayBuffer();
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const fingerprint=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    if (fingerprint!==labSHA256) throw new Error('Choose the approved orange-and-bronze Mech Animation Lab build.');
    const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; img-src data:; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'">';
    const stopLoop='<script>window.requestAnimationFrame=()=>0;</script>';
    const bridge='<script>('+labRenderer.toString()+')();</script>';
    const html=new TextDecoder().decode(bytes)
      .replace('<head>','<head>'+policy+stopLoop).replace('</body>',bridge+'</body>');
    const frame=document.createElement('iframe');
    frame.sandbox='allow-scripts';
    frame.hidden=true;
    frame.title='Local Square Bulwark art importer';
    return new Promise((resolve,reject)=>{
      let timer;
      function settle(result,error) {
        clearTimeout(timer);
        window.removeEventListener('message',receive);
        frame.remove();
        if (error) reject(new Error(error));
        else resolve(result);
      }
      function receive(event) {
        if (event.origin!=='null' || event.source!==frame.contentWindow ||
            event.data?.key!=='iron-litany-square-bulwark') return;
        const {error,images,instructions}=event.data;
        if (error) {settle(null,error);return;}
        if (!Array.isArray(images)||!images.length||images.length>24||
            !images.every(image=>image instanceof ImageBitmap&&image.width===2048&&image.height===2048)||
            !clipNames.every(name=>instructions?.[name]?.frames?.length)) {
          settle(null,'The Lab did not return the expected Square Bulwark clips.');
          return;
        }
        settle({images,instructions});
      }
      timer=setTimeout(()=>settle(null,'The Lab sprite import timed out. Try selecting the file again.'),45000);
      window.addEventListener('message',receive);
      frame.srcdoc=html;
      document.body.append(frame);
    });
  }

  function storedFile(write) {
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('iron-litany-bulwark-art',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('files');
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result;
        const transaction=db.transaction('files',write ? 'readwrite' : 'readonly');
        const store=transaction.objectStore('files');
        const operation=write ? store.put(write,labSHA256) : store.get(labSHA256);
        transaction.oncomplete=()=>{db.close();resolve(operation.result);};
        transaction.onabort=transaction.onerror=()=>{db.close();reject(transaction.error);};
      };
    });
  }

  function importFile(file,save) {
    if (activeImport) return activeImport;
    activeImport=(async()=>{
      const fresh=await renderFile(file);
      bank?.images.forEach(image=>image.close());
      bank=fresh;
      if (save) await storedFile(file).catch(()=>{});
      return true;
    })().finally(()=>{activeImport=null;});
    return activeImport;
  }

  function getClip(clip) {
    return bank?.instructions[aliases[clip]??clip];
  }

  function pose(clip,progress) {
    const frames=getClip(clip)?.frames;
    if (!frames) return null;
    for (let i=frames.length-1;i>=0;i--) {
      if (frames[i].at<=progress) return frames[i];
    }
    return frames[0];
  }

  window.SquareBulwarkArt={
    get ready(){return Boolean(bank);},
    load(file){return importFile(file,true);},
    async restore(){
      if (bank) return true;
      const file=await storedFile().catch(()=>null);
      return file ? importFile(file,false).catch(()=>false) : false;
    },
    impact(clip){return getClip(clip)?.impact??null;},
    grip(clip,progress,height,face){
      const g=pose(clip,progress)?.grip;
      return g ? {x:g[0]*height/sourceHeight*(face<0?-1:1),z:g[1]*height/sourceHeight} : null;
    },
    draw(ctx,clip,progress,x,y,height,face,drawHeld){
      const frame=pose(clip,progress);
      if (!frame) return false;
      const direction=face<0 ? -1 : 1, scale=height/sourceHeight;
      function tile(t){
        if (!t) return;
        const [page,sx,sy,w,h,dx,dy]=t;
        ctx.save();
        ctx.imageSmoothingEnabled=false;
        ctx.translate(x,y);
        ctx.scale(direction*scale,scale);
        ctx.drawImage(bank.images[page],sx,sy,w,h,dx,dy,w,h);
        ctx.restore();
      }
      tile(frame.rear);
      drawHeld?.();
      tile(frame.front);
      return true;
    }
  };
})();
