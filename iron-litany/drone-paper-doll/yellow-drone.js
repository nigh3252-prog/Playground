/* The yellow Drone's paper-doll visuals, driven by existing combat state. */
(function(){
  'use strict';
  const source=new Image(), lit=document.createElement('canvas'), dark=document.createElement('canvas');
  source.onload=()=>{
    for(const [canvas,color,opacity] of [[lit,'#ffe8a3',1],[dark,'#0b111a',.32]]) {
      canvas.width=source.width;canvas.height=source.height;
      const g=canvas.getContext('2d');
      g.drawImage(source,0,0);g.globalCompositeOperation='source-atop';
      g.globalAlpha=opacity;g.fillStyle=color;g.fillRect(0,0,source.width,source.height);
    }
  };
  source.src=new URL('yellow-drone-parts.webp',document.currentScript.src).href;
  // Crop-local source pivots, in pixels before atlas packing.
  const part=(c,x,y,endX=x,endY=y+100)=>[c*157,x/2,y/2,(endX-x)/2,(endY-y)/2];
  const pod=part(0,163,240), chassis=part(1,158,197);
  const thigh=part(2,159,119,160,234), shin=part(3,162,132,173,257);
  const mix=(a,b,t)=>a+(b-a)*t;
  const limit=t=>Math.min(1,Math.max(0,t));
  const smooth=t=>{t=limit(t);return t*t*(3-2*t)};
  function stance(e,t){
    const moving=!e.act&&!e.stun&&!e.air&&!e.z&&!e.grabbedBy&&!e.frozen&&!e.dead&&!e.down;
    const velocity=Math.hypot(e.vx||0,(e.vy||0)*.8);
    const gait=moving?limit((velocity-.07)/1.03):0;
    const recoil=e.stun>0?limit(e.stun/9):0;
    let wind=0,strike=0;
    if(e.act?.mv&&!e.dead&&!e.down&&!e.stun&&!e.grabbedBy){
      const {s,a,r}=e.act.mv,k=e.act.t;
      const lead=Math.min(6,s);
      if(k<s){wind=smooth(k/Math.max(1,s-lead));strike=smooth((k-s+lead)/Math.max(1,lead));}
      else strike=1-smooth((k-s-Math.max(0,a-1))/Math.max(1,r*.75));
    }
    const legs=Array.from({length:4},(_,i)=>{
      const far=i<2,front=i%2===1;
      const offset=front===far?.5:0;
      const u=((t/23+offset)%1+1)%1, planted=u<.59;
      const p=planted?u/.59:(u-.59)/.41;
      return {far,front,reach:(planted?mix(11,-11,p):mix(-11,11,smooth(p)))*gait,
        lift:(planted?0:Math.sin(p*Math.PI)*8)*gait};
    });
    return {gait,recoil,wind,strike,legs,fall:e.dead?1.16*smooth(e.deadT/10):e.down?1.16:0};
  }
  function draw(ctx,e,x,y,h,t){
    if(!source.complete||!source.naturalWidth)return false;
    const {gait,recoil,wind,strike,legs,fall}=stance(e,t);
    const flash=e.flash>0&&lit.width===source.width;
    const back=flash?lit:dark.width===source.width?dark:source;
    const main=flash?lit:source;
    const scale=h/100;
    // Facing is mirrored in world space; the atlas shell itself faces left.
    ctx.save();
    try{
      ctx.translate(x,y);ctx.scale(e.face*scale,scale);
      ctx.translate(0,fall?-19:0);ctx.rotate(-fall);
      const rootX=9*strike-4*wind-6*recoil;
      const rootY=-27+wind*6*(1-strike)-3*strike+2*recoil-(1-Math.cos(t/23*Math.PI*4))*1.2*gait+Math.sin(t*.13)*.5;
      const tilt=-.37*wind*(1-strike)+.48*strike-.41*recoil;
      function stamp(img,p,x,y,angle,sx,sy=sx){
        ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sx,sy);
        ctx.drawImage(img,p[0],0,157,157,-p[1],-p[2],157,157);
        ctx.restore();
      }
      function segment(img,p,a,b,thickness){
        const dx=b[0]-a[0],dy=b[1]-a[1];
        stamp(img,p,...a,Math.atan2(dy,dx)-Math.atan2(p[4],p[3]),
          thickness,Math.hypot(dx,dy)/Math.hypot(p[3],p[4]));
      }
      function leg(l){
        const side=l.front?1:-1,img=l.far?back:main;
        const a=[rootX+side*(l.far?21:17)+(l.far?4:-2),rootY+(l.far?-4:4)];
        const end=[side*(l.far?39:35)+(l.far?6:-2)+l.reach+(l.front?strike*7:-strike*4),
          (l.far?-6:-2)-l.lift-(fall?11:0)];
        const knee=[mix(a[0],end[0],.56)+side*4,mix(a[1],end[1],.32)-3];
        segment(img,thigh,a,knee,l.far?.47:.53);
        segment(img,shin,knee,end,l.far?.44:.53);
      }
      legs.slice(0,2).forEach(leg);
      stamp(main,chassis,rootX,rootY-1,0,-.77,.77);
      legs.slice(2).forEach(leg);
      stamp(main,pod,rootX+2,rootY-12,tilt,-.79,.79);
      return true;
    }finally{ctx.restore();}
  }
  window.ironLitanyYellowDrone={draw,stance};
})();
