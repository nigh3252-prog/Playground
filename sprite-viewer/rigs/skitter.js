/* The #18 wedge Skitter: presentation only, driven by the existing move clock. */
(function(){
  'use strict';
  const atlas=new Image();
  atlas.src=new URL('skitter-parts.webp',document.currentScript.src).href;
  const CELL=128;
  // Left-facing body pivot, and start-to-end pins for the leg textures.
  const body={x:64,y:81}, upper={x:70,y:26,dx:-1,dy:70}, lower={x:69,y:23,dx:1,dy:72};
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
  const lerp=(a,b,t)=>a+(b-a)*t;
  function pose(e,t){
    const grounded=!e.z&&!e.air&&!e.stun&&!e.frozen&&!e.grabbedBy&&!e.down&&!e.dead;
    const gait=grounded&&!e.act?clamp((Math.hypot(e.vx||0,(e.vy||0)*.75)-.08)/1.65):0;
    const recoil=clamp((e.stun||0)/9);
    let wind=0,drive=0;
    if(grounded&&e.act?.mv){
      const {s,a,r}=e.act.mv,k=e.act.t;
      const lead=Math.min(6,s);
      if(k<s){
        wind=smooth(k/Math.max(1,s-lead));
        drive=smooth((k-s+lead)/Math.max(1,lead));
      }else{
        drive=1-smooth((k-s-Math.max(0,a-1))/Math.max(1,r*.78));
      }
    }
    const legs=Array.from({length:4},(_,i)=>{
      const far=i<2, front=i%2===0;
      const u=((t/17+(front===far?0:.5))%1+1)%1, planted=u<.57;
      const k=planted?u/.57:(u-.57)/.43;
      return {far,front,stride:gait*(planted?lerp(-12,12,k):lerp(12,-12,smooth(k))),
        lift:planted?0:gait*Math.sin(k*Math.PI)*8};
    });
    return {gait,wind,drive,recoil,legs,fallen:e.dead?smooth((e.deadT||0)/11):e.down?1:0};
  }
  function draw(ctx,e,x,y,h,t){
    if(!atlas.complete||!atlas.naturalWidth)return false;
    const {gait,wind,drive,recoil,legs,fallen}=pose(e,t), crouch=wind*(1-drive);
    const rootX=9*crouch-12*drive+6*recoil;
    const rootY=-38+10*crouch-3*drive+4*recoil-(1-Math.cos(t/17*Math.PI*4))*1.4*gait;
    const tilt=-.14*drive+.10*crouch-.26*recoil;
    const row=e.flash>0||e.dead&&e.deadT<6?CELL:0;
    ctx.save();
    try{
      const k=h/91;
      ctx.translate(x,y);ctx.scale(-(e.face||1)*k,k);
      ctx.translate(0,-1.5*fallen);ctx.scale(1,1-.52*fallen);ctx.rotate(-.34*fallen);
      function stamp(cell,p,x,y,angle,sx,sy=sx){
        ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sx,sy);
        ctx.drawImage(atlas,cell*CELL,row,CELL,CELL,-p.x,-p.y,CELL,CELL);
        ctx.restore();
      }
      function segment(cell,p,a,b,width){
        const dx=b[0]-a[0],dy=b[1]-a[1];
        stamp(cell,p,...a,Math.atan2(dy,dx)-Math.atan2(p.dy,p.dx),
          width,Math.hypot(dx,dy)/Math.hypot(p.dx,p.dy));
      }
      function leg(l){
        const s=l.front?-1:1, depth=l.far?7:0;
        const a=[rootX+s*23+depth,rootY+s*Math.sin(tilt)*18-(l.far?4:0)];
        const b=[s*(l.front?42:45)+depth+l.stride-drive*(l.front?11:4),
          -depth-5-l.lift-13*fallen];
        const knee=[lerp(a[0],b[0],.51)+s*(l.front?-2:7),lerp(a[1],b[1],.42)-5];
        segment(1,upper,a,knee,l.far?.38:.43);
        segment(2,lower,knee,b,l.far?.37:.42);
      }
      ctx.save();ctx.globalAlpha*=.67;legs.slice(0,2).forEach(leg);ctx.restore();
      legs.slice(2).forEach(leg);
      stamp(0,body,rootX-2,rootY,tilt,1.03,.88);
      return true;
    }finally{ctx.restore();}
  }
  window.ironLitanySkitter={draw,pose};
})();
