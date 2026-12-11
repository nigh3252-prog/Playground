/* Visual-only rig for Iron Litany's ordinary Drone. No hitboxes or AI live here. */
(function () {
  'use strict';
  const sheet = new Image();
  const flashSheet = document.createElement('canvas');
  sheet.onload = () => {
    flashSheet.width = sheet.width;
    flashSheet.height = sheet.height;
    const f = flashSheet.getContext('2d');
    f.drawImage(sheet,0,0);
    f.globalCompositeOperation = 'source-in';
    f.fillStyle = '#ffd3b5';
    f.fillRect(0,0,sheet.width,sheet.height);
  };
  sheet.src = new URL('drone-parts.webp',document.currentScript.src).href;
  const P = (i,x,y,ex=x,ey=y+100) => [i%4*157,(i/4|0)*157,x/2,y/2,(ex-x)/2,(ey-y)/2];
  const chest=P(0,178,249), hips=P(1,160,143);
  const upper=P(2,144,91,137,250), fore=P(3,146,79,183,234), claw=P(4,152,120);
  const thigh=P(5,157,65,151,254), shin=P(6,169,66,150,256), boot=P(7,112,115);
  const mix=(a,b,t)=>a+(b-a)*t;
  const sat=t=>Math.max(0,Math.min(1,t));
  const ease=t=>{t=sat(t);return t*t*(3-2*t)};
  const TAU=Math.PI*2;
  function rig(e,t) {
    const speed=Math.hypot(e.vx||0,(e.vy||0)*.7);
    const walking=!e.act&&!e.dead&&!e.down&&!e.air&&!e.z&&!e.stun&&!e.frozen&&!e.grabbedBy;
    const stride=walking?sat((speed-.06)/1.0):0;
    let wind=0,punch=0;
    if(e.act?.mv&&!e.dead&&!e.down&&!e.stun&&!e.grabbedBy){
      const {s,a,r}=e.act.mv, k=e.act.t;
      if(k<s){wind=ease(k/Math.max(1,s-5));punch=ease((k-(s-5))/5);}
      else{punch=1-ease((k-s-Math.max(0,a-1))/Math.max(1,r*.72));wind=(1-punch)*.09;}
    }
    const recoil=e.stun>0?Math.min(1,e.stun/8):0;
    const cut=e.down>0||e.dead;
    const roll=cut?1.47*ease((e.dead?e.deadT:Math.max(0,Math.min(6,24-e.down)))/6):0;
    const bob=(Math.cos(t*.11)-1)*.45-(1-Math.cos(t/24*TAU*2))*.65*stride;
    return {stride,wind,punch,recoil,cut,roll,bob};
  }
  function draw(ctx,e,x,ground,h,t) {
    if(!sheet.complete||!sheet.naturalWidth) return false;
    const {stride,wind,punch,recoil,cut,roll,bob}=rig(e,t);
    const art=(e.flash>0&&flashSheet.width===sheet.width)?flashSheet:sheet;
    const size=h/107;
    ctx.save();
    try{
      ctx.translate(x,ground);
      ctx.scale(e.face*size,size);
      if(cut){ctx.translate(-7,-8);ctx.rotate(-roll);}
      const rootX=punch*7-wind*3-recoil*5;
      const rootY=-46+bob+(cut?19:0);
      const tilt=punch*.29-wind*.23-recoil*.31;
      const mount=(dx,dy)=>[rootX+dx*Math.cos(tilt)-dy*Math.sin(tilt),rootY+dx*Math.sin(tilt)+dy*Math.cos(tilt)];
      function item(p,x,y,angle=0,sx=.43,sy=sx){
        ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(sx,sy);
        ctx.drawImage(art,p[0],p[1],157,157,-p[2],-p[3],157,157);ctx.restore();
      }
      function bone(p,a,b,width=.42){
        const dx=b[0]-a[0],dy=b[1]-a[1];
        const from=Math.atan2(p[5],p[4]),to=Math.atan2(dy,dx);
        const s=Math.hypot(dx,dy)/Math.hypot(p[4],p[5]);
        item(p,...a,to-from,width,s);
      }
      function leg(side){
        const far=side===1,u=((t/24+(far?.5:0))%1+1)%1;
        const planted=u<.6, q=planted?u/.6:(u-.6)/.4;
        const travel=(planted?mix(14,-14,q):mix(-14,14,ease(q)))*stride;
        const lift=planted?0:Math.sin(q*Math.PI)*11*stride;
        const hip=mount(far?11:-11,3),foot=[(far?13:-10)+travel+(far?punch*7:-punch*2),-15-lift+(far?-2:0)-(cut?12:0)];
        const mx=(hip[0]+foot[0])*.5,my=(hip[1]+foot[1])*.5;
        const dx=foot[0]-hip[0],dy=foot[1]-hip[1],d=Math.hypot(dx,dy)||1;
        const bend=Math.sqrt(Math.max(7,21*21-d*d*.25));
        const knee=[mx+dy/d*bend,my-dx/d*bend];
        bone(thigh,hip,knee,.40);bone(shin,knee,foot,.40);
        item(boot,...foot,planted?0:-Math.sin(q*Math.PI)*.34*stride,.38);
      }
      function arm(far){
        const cycle=Math.cos(t/24*TAU+(far?Math.PI:0))*stride;
        const shoulder=mount(far?15:-23,far?-14:-16);
        const u=far?cycle*.43+punch*.4-wind*.63:cycle*.44-punch*1.54+wind*.84+recoil*.49;
        const f=far?u-.56-wind*.60:u-.42-punch*.10-wind*1.18-recoil*.31;
        const elbow=[shoulder[0]-Math.sin(u)*17,shoulder[1]+Math.cos(u)*17];
        const wrist=[elbow[0]-Math.sin(f)*17,elbow[1]+Math.cos(f)*17];
        bone(upper,shoulder,elbow,.40);bone(fore,elbow,wrist,.41);item(claw,...wrist,f,.38);
      }
      const alpha=ctx.globalAlpha;
      ctx.globalAlpha=alpha*.72;leg(1);arm(true);ctx.globalAlpha=alpha;
      leg(0);item(hips,rootX,rootY-10,tilt,.38);item(chest,rootX,rootY+1,tilt,.43);arm(false);
      return true;
    } finally {ctx.restore();}
  }
  window.ironLitanyDroneArt={draw,rig};
})();
