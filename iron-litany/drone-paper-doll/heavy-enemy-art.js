/* Art-only rigs for G2 Gunner and B3 Brute. Combat still owns timing, hits and projectiles. */
(function(){
  'use strict';
  const CELL=128;
  const atlases={gunner:new Image(),brute:new Image()};
  for(const [kind,atlas] of Object.entries(atlases))
    atlas.src=new URL(kind+'-parts.webp',document.currentScript.src).href;
  const pin=(x,y,endX=x,endY=y)=>({x,y,dx:endX-x,dy:endY-y});
  // Crop-local pivot and distal pins, in packed atlas pixels.
  const gun={body:pin(64,66),barrel:pin(43,62,121,65),thigh:pin(70,27,50,103),shin:pin(44,27,56,88)};
  const big={body:pin(64,66),arm:pin(41,25,83,116),leg:pin(62,30,73,105),joint:pin(55,35,64,104)};
  const clamp=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function pose(kind,e,t){
    const clear=!e.down&&!e.dead&&!e.air&&!e.z&&!e.stun&&!e.grabbedBy&&!e.frozen;
    const gait=clear&&!e.act?clamp((Math.hypot(e.vx||0,(e.vy||0)*.8)-.07)/(kind==='gunner'?.88:.74)):0;
    const {mv,t:tick}=e.act||{};
    const fall=e.dead?ease((e.deadT||0)/12):e.down?1:0;
    const stagger=clamp((e.stun||0)/9);
    const k=(e.h||1)/100;
    let wind=0,hit=0,recoil=0;
    if(clear&&mv){
      const contact=Math.max(1,mv.s);
      const lead=Math.min(5,contact);
      wind=ease(tick/Math.max(1,contact-lead));
      if(tick<contact)hit=kind==='brute'?ease((tick-contact+lead)/lead):0;
      else{
        hit=1-ease((tick-contact-Math.max(0,mv.a-1))/Math.max(1,mv.r*.77));
        recoil=kind==='gunner'?ease((tick-contact)/3)*(1-ease((tick-contact-3)/12)):0;
      }
      if(tick>=contact)wind=0;
    }
    const bore=-.20*(1-hit)+.09*wind-.16*recoil+.22*fall;
    const muzzle={x:((e.w||13)+6)/k-12*recoil,y:-55-13*(1-hit)+5*wind-4*recoil-10*gait};
    const period=kind==='gunner'?32:45;
    const legs=Array.from({length:4},(_,i)=>{
      const near=i>=2,front=i%2===1;
      const u=((t/period+(front===near?0:.5))%1+1)%1,st=u<.62;
      const f=st?u/.62:(u-.62)/.38, ext=kind==='gunner'?24:22;
      return {near,front,step:gait*(st?mix(ext,-ext,f):mix(-ext,ext,ease(f))),lift:st?0:gait*(kind==='gunner'?20:18)*Math.sin(f*Math.PI)};
    });
    const slam=mv?.fx==='slam';
    const arms=Array.from({length:2},(_,i)=>{
      const far=i===1, depth=far?-5:0;
      const step=legs[far?1:3];
      const w=wind*(1-hit);
      const tip=[mix((far?-65:40)+step.step*.92-(far?9:31)*w,(slam?54:76)-(far?18:0),hit),
        mix(-3+depth-step.lift-91*w,(slam?0:-30)+depth,hit)];
      return {far,tip};
    });
    return {gait,wind:wind*(1-hit),hit,recoil,fall,stagger,bore,muzzle,legs,arms};
  }
  function draw(kind,ctx,e,x,y,t){
    const img=atlases[kind];
    if(!img?.complete||!img.naturalWidth)return false;
    const p=pose(kind,e,t),g=kind==='gunner', assets=g?gun:big;
    const dip=p.wind*(g?3:5), bob=(1-Math.cos(t/(g?32:45)*Math.PI*4))*p.gait*(g?1.4:1.9);
    const rootX=(g?-7:-4)+(g?-6*p.recoil:8*p.hit)-6*p.stagger;
    const rootY=(g?-38:-54)-bob-(g?14:9)*p.gait+dip+4*p.stagger+(g?2*p.recoil:10*p.hit);
    const flash=e.flash>0||e.dead&&e.deadT<6;
    ctx.save();
    try{
      const k=e.h/100;
      ctx.translate(x,y);ctx.scale((e.face||1)*k,k);
      if(p.fall){ctx.translate(0,-2*p.fall);ctx.scale(1,1-.52*p.fall);ctx.rotate(.26*p.fall);}
      function stamp(i,pin,x,y,a,sx,sy=sx){
        ctx.save();
        try{
          ctx.translate(x,y);ctx.rotate(a);ctx.scale(sx,sy);
          ctx.drawImage(img,(i%2)*CELL,(Math.floor(i/2)+(flash?2:0))*CELL,CELL,CELL,-pin.x,-pin.y,CELL,CELL);
        }finally{ctx.restore();}
      }
      function segment(i,pin,a,b,w){
        const dx=b[0]-a[0],dy=b[1]-a[1];
        stamp(i,pin,...a,Math.atan2(dy,dx)-Math.atan2(pin.dy,pin.dx),
          w,Math.hypot(dx,dy)/Math.hypot(pin.dx,pin.dy));
      }
      function dark(fn){
        const a=ctx.globalAlpha;
        try{ctx.globalAlpha=a*.68;fn();}finally{ctx.globalAlpha=a;}
      }
      function leg(l){
        const s=l.front?1:-1, far=l.near?0:1;
        const a=[rootX+s*(g?25:19)-6*far,rootY+(g?11:13)-3*far];
        const b=[rootX+s*(g?35:27)-9*far+l.step,-4-6*far-l.lift-10*p.fall];
        if(!g){segment(2,big.leg,a,b,far?.48:.59);return;}
        const knee=[mix(a[0],b[0],.52)+s*(l.front?-2:8),mix(a[1],b[1],.42)-3];
        segment(2,gun.thigh,a,knee,far?.39:.47);
        segment(3,gun.shin,knee,b,far?.44:.52);
      }
      function arm(a){
        const shoulder=[rootX+(a.far?-38:32),rootY-8-(a.far?3:0)];
        const elbow=[mix(shoulder[0],a.tip[0],.36)-(a.far?13:5),
          mix(shoulder[1],a.tip[1],.26)-9-7*p.wind];
        segment(3,big.joint,shoulder,elbow,a.far?.36:.43);
        segment(1,big.arm,elbow,a.tip,a.far?.48:.62);
      }
      dark(()=>{p.legs.slice(0,2).forEach(leg);if(!g)arm(p.arms[1]);});
      p.legs.slice(2).forEach(leg);
      stamp(0,assets.body,rootX,rootY,g?-.03*p.wind+.05*p.recoil:.12*p.hit-.08*p.wind,g?.96:1.16,g?.72:1);
      if(g){
        const s=.75, {bore:a,muzzle:m}=p;
        const dx=gun.barrel.dx*s,dy=gun.barrel.dy*s;
        stamp(1,gun.barrel,m.x-dx*Math.cos(a)+dy*Math.sin(a),m.y-dx*Math.sin(a)-dy*Math.cos(a),a,s);
      }else arm(p.arms[0]);
      return true;
    }finally{ctx.restore();}
  }
  window.ironLitanyHeavyEnemies={pose,draw};
})();
