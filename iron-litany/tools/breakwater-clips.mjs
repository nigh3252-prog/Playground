// Breakwater's animation library for Iron Litany. Frame numbers are gameplay
// ticks (60/s). For attacks, `contact` is the move's startup (mv.s): the
// first tick its hitbox is live, and `len` covers startup + active + recovery.
// Pose fields are documented in rig.mjs. Rotations are degrees:
//   X negative raises a limb forward, trunk/pelvis X positive leans forward,
//   hR X positive tips the axe head forward, Y positive turns to its left,
//   Jaw X positive opens the mouth.
export const CEL={w:256,h:176,px:128,py:150,ppu:24,pitch:16,yaw:65,cols:14};

const FEET={ikL:[0,0,-0.22],ikR:[0,0,0.22]};
export const READY={...FEET,hip:[0,-0.12,0],uaR:[-20,0,-15],faR:[-10,0,0],hR:[50,0,0],uaL:[-12,0,12],faL:[-25,0,0],tr:[4,0,0]};
// Airborne: feet tucked under, axe cocked.
const AIR={hip:[0,0,0],ikL:[0,0.55,-0.35],ikR:[0,0.75,0.3],uaR:[-45,0,-20],faR:[-35,0,0],hR:[20,0,0],uaL:[-30,0,20],faL:[-40,0,0],tr:[-4,0,0]};
// Axe raised behind the head, ready to chop.
const OVERHEAD={uaR:[-150,0,-12],faR:[-25,0,0],hR:[125,0,0]};
// Axe extended forward and down at the end of a chop.
const CHOP={uaR:[-55,0,-10],faR:[-5,0,0],hR:[150,0,0]};
const GRAB={...FEET,hip:[0,-0.18,0],tr:[10,-15,0],uaL:[-80,0,0],faL:[-10,0,0],uaR:[-125,0,-20],faR:[-45,0,0],hR:[130,0,0]};

const k=(f,pose,e)=>({f,e,...pose});
function cycle(len,spin){const keys=[];for(let t=0;t<=len;t++){const a=t/len*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  keys.push({f:t,e:'lin',...READY,spin,
    ikR:[0,Math.max(0,s)*0.42,0.6*c],ikL:[0,Math.max(0,-s)*0.42,-0.6*c],
    hip:[0,-0.14+Math.abs(s)*0.08,0],pel:[6,8*c,-3*c],tr:[8,-10*c,2*c],
    uaL:[-12+18*c,0,12],faL:[-30,0,0],uaR:[-22-6*c,0,-15],hR:[50+5*s,0,0],sk:[0,6*c,0]})}
  return keys}

export const CLIPS={
  ready:{len:1,keys:[k(0,READY)]},
  walk:{len:16,loop:1,keys:cycle(16,0)},
  away:{len:16,loop:1,keys:cycle(16,55)},
  toward:{len:16,loop:1,keys:cycle(16,-40)},
  // 18 cels spread over ~36 airborne ticks (the game samples every other tick).
  jump:{len:18,base:AIR,keys:[
    k(0,{hip:[0,0.1,0],ikL:[0,0.15,-0.25],ikR:[0,0.2,0.2],uaR:[-30,0,-20],faR:[-20,0,0],hR:[40,0,0],tr:[-8,0,0]}),
    k(5,AIR,'out'),k(11,{...AIR,ikL:[0,0.65,-0.3],ikR:[0,0.85,0.35]}),
    k(17,{...AIR,ikL:[0,0.12,-0.25],ikR:[0,0.15,0.25],uaR:[-35,0,-20],tr:[2,0,0]},'io')]},
  land:{len:8,keys:[k(0,{...READY,hip:[0,-0.62,0],pel:[14,0,0],tr:[18,0,0],uaR:[-30,0,-20],hR:[50,0,0],jaw:[10,0,0]}),k(7,READY,'out')]},

  // Light 1: forehand chop (s6 a4 r9)
  light1:{len:20,contact:6,smear:[5,8],base:READY,keys:[k(0,READY),
    k(4,{...READY,...OVERHEAD,uaR:[-115,0,-15],tr:[-6,18,0],hip:[0,-0.16,-0.1]},'out'),
    k(6,{...READY,...CHOP,tr:[18,-15,0],hip:[0,-0.3,0.22],ikR:[0,0,0.65],ikL:[0,0,-0.32]},'snap'),
    k(10,{...READY,...CHOP,uaR:[-45,0,-10],hR:[150,0,0],tr:[20,-18,0],hip:[0,-0.3,0.22],ikR:[0,0,0.65],ikL:[0,0,-0.32]}),
    k(19,READY,'io')]},
  // Light 2: rising backhand cut (s6 a4 r10)
  light2:{len:21,contact:6,smear:[5,9],base:READY,keys:[k(0,READY),
    k(4,{...READY,uaR:[30,0,-25],faR:[-10,0,0],hR:[-146,0,0],tr:[16,22,0],hip:[0,-0.2,0]},'out'),
    k(6,{...READY,uaR:[-125,0,-15],faR:[-20,0,0],hR:[-195,0,0],tr:[-12,-15,0],hip:[0,-0.05,0.2],ikR:[0,0,0.55],ikL:[0,0,-0.3]},'snap'),
    k(11,{...READY,uaR:[-140,0,-15],faR:[-25,0,0],hR:[-190,0,0],tr:[-14,-18,0],hip:[0,-0.05,0.2],ikR:[0,0,0.55],ikL:[0,0,-0.3]}),
    k(20,{...READY,hR:[-310,0,0]},'io')]},
  // Light 3: heavy front kick, axe hoisted for balance (s10 a5 r18)
  kick:{len:34,contact:10,rate:2,base:READY,keys:[k(0,READY),
    k(7,{...READY,...OVERHEAD,uaR:[-140,0,-25],ikR:[0,1.15,0.55],fR:[25,0,0],tr:[-12,0,0],hip:[0,-0.25,-0.2],ikL:[0,0,-0.2],jaw:[8,0,0]},'io'),
    k(10,{...READY,...OVERHEAD,uaR:[-120,0,-25],ikR:[0,1.5,2.3],fR:[-45,0,0],tr:[-22,0,0],pel:[-18,0,0],hip:[0,-0.3,0.05],ikL:[0,0,-0.2],jaw:[22,0,0]},'snap'),
    k(16,{...READY,...OVERHEAD,uaR:[-118,0,-25],ikR:[0,1.45,2.2],fR:[-45,0,0],tr:[-20,0,0],pel:[-16,0,0],hip:[0,-0.3,0.05],ikL:[0,0,-0.2],jaw:[18,0,0]}),
    k(23,{...READY,uaR:[-90,0,-20],faR:[-30,0,0],hR:[120,0,0],ikR:[0,0.7,0.7],tr:[-5,0,0],ikL:[0,0,-0.2]},'io'),
    k(33,READY,'io')]},
  // Heavy: crouching rising uppercut that launches (s15 a5 r20, charge holds tick 14)
  launcher:{len:41,contact:15,rate:2,smear:[14,19],base:READY,keys:[k(0,READY),
    k(5,{...READY,uaR:[-10,0,-20],faR:[-30,0,0],hR:[-50,0,0],tr:[10,15,0],hip:[0,-0.3,0]},'io'),
    k(12,{hip:[0,-0.62,-0.1],pel:[15,0,0],tr:[25,28,0],uaR:[35,0,-28],faR:[-15,0,0],hR:[-160,0,0],uaL:[-30,0,20],faL:[-50,0,0],ikR:[0,0,0.5],ikL:[0,0,-0.42]},'io'),
    k(14,{hip:[0,-0.66,-0.1],pel:[16,0,0],tr:[27,30,0],uaR:[38,0,-28],faR:[-15,0,0],hR:[-162,0,0],uaL:[-30,0,20],faL:[-50,0,0],ikR:[0,0,0.5],ikL:[0,0,-0.42]}),
    k(15,{hip:[0,0.3,0.2],pel:[-10,0,0],tr:[-15,-20,0],uaR:[-150,0,-15],faR:[-20,0,0],hR:[-200,0,0],uaL:[-40,0,30],faL:[-30,0,0],ikR:[0,0.18,0.5],ikL:[0,0.28,-0.3],jaw:[20,0,0]},'snap'),
    k(21,{hip:[0,0.25,0.2],pel:[-10,0,0],tr:[-18,-24,0],uaR:[-168,0,-15],faR:[-25,0,0],hR:[-207,0,0],uaL:[-40,0,30],faL:[-30,0,0],ikR:[0,0.14,0.5],ikL:[0,0.22,-0.3],jaw:[12,0,0]}),
    k(40,{...READY,hR:[-310,0,0]},'io')]},
  // Forward heavy: the blender. Lunge with the axe levelled and spin it like a drill (s9 a14 r16)
  thrust:{len:40,contact:9,rate:2,smear:[9,23],base:READY,keys:[k(0,READY),
    k(7,{...READY,uaR:[5,0,-20],faR:[-85,0,0],hR:[170,0,0],tr:[0,28,0],hip:[0,-0.32,-0.2]},'io'),
    k(9,{...READY,uaR:[-78,0,-10],faR:[-5,0,0],hR:[88,0,0],tr:[22,-15,0],pel:[8,0,0],hip:[0,-0.42,0.4],ikR:[0,0,0.9],ikL:[0,0,-0.5],jaw:[18,0,0]},'snap'),
    k(23,{...READY,uaR:[-78,0,-10],faR:[-5,0,0],hR:[88,0,0],axe:[0,1440,0],tr:[22,-15,0],pel:[8,0,0],hip:[0,-0.42,0.4],ikR:[0,0,0.9],ikL:[0,0,-0.5],jaw:[18,0,0]},'lin'),
    k(39,{...READY,axe:[0,1440,0]},'io')]},
  // Air light: downward chop (s4 a10 r6)
  airLight:{len:21,contact:4,smear:[3,7],base:AIR,keys:[k(0,AIR),
    k(2,{...AIR,...OVERHEAD,tr:[-12,10,0]},'out'),
    k(5,{...AIR,...CHOP,hR:[160,0,0],tr:[25,-10,0]},'snap'),
    k(13,{...AIR,...CHOP,hR:[165,0,0],tr:[22,-10,0]}),
    k(20,AIR,'io')]},
  // Air heavy: plunging dive, axe first (s8 a40 r14); landing chains into landQuake
  dive:{len:63,contact:8,rate:2,smear:[7,10],base:AIR,keys:[k(0,AIR),
    k(6,{...AIR,...OVERHEAD,uaR:[-172,0,-10],tr:[-15,0,0],ikR:[0,0.95,0.2]},'io'),
    k(8,{...AIR,uaR:[-40,0,-10],faR:[0,0,0],hR:[110,0,0],tr:[35,0,0],pel:[20,0,0],ikR:[0,0.65,-0.6],ikL:[0,0.45,-0.85],jaw:[22,0,0]},'snap'),
    k(48,{...AIR,uaR:[-42,0,-10],faR:[0,0,0],hR:[112,0,0],tr:[36,0,0],pel:[20,0,0],ikR:[0,0.65,-0.6],ikL:[0,0.45,-0.85],jaw:[22,0,0]}),
    k(62,AIR,'io')]},
  // Dive landing: axe buried, shockwave (s0 a4 r14)
  landQuake:{len:19,contact:1,base:READY,keys:[
    k(0,{hip:[0,-0.72,0.1],pel:[20,0,0],tr:[36,0,0],uaR:[-40,0,-10],faR:[0,0,0],hR:[89,0,0],ikR:[0,0,0.5],ikL:[0,0,-0.5],jaw:[25,0,0]}),
    k(6,{hip:[0,-0.68,0.1],pel:[18,0,0],tr:[34,0,0],uaR:[-42,0,-10],faR:[0,0,0],hR:[91,0,0],ikR:[0,0,0.5],ikL:[0,0,-0.5],jaw:[15,0,0]}),
    k(18,READY,'io')]},
  // Special "Quake": two-handed hop and ground slam (s12 a6 r22)
  quake:{len:41,contact:12,rate:2,smear:[9,13],base:READY,keys:[k(0,READY),
    k(8,{...READY,hip:[0,0.45,0],ikR:[0,0.55,0.1],ikL:[0,0.55,-0.15],uaR:[-175,0,-5],faR:[-25,0,0],hR:[140,0,0],uaL:[-170,0,5],faL:[-25,0,0],tr:[-22,0,0],jaw:[10,0,0]},'io'),
    k(12,{...READY,hip:[0,-0.78,0.15],pel:[20,0,0],tr:[42,0,0],uaR:[-50,0,-5],faR:[0,0,0],hR:[93,0,0],uaL:[-55,0,5],faL:[0,0,0],ikR:[0,0,0.5],ikL:[0,0,-0.5],jaw:[28,0,0]},'snap'),
    k(22,{...READY,hip:[0,-0.74,0.15],pel:[18,0,0],tr:[40,0,0],uaR:[-52,0,-5],faR:[0,0,0],hR:[95,0,0],uaL:[-57,0,5],faL:[0,0,0],ikR:[0,0,0.5],ikL:[0,0,-0.5],jaw:[18,0,0]}),
    k(40,READY,'io')]},
  // Dash attack out of a run: low sweeping cut (s3 a8 r14)
  dash:{len:26,contact:3,rate:2,smear:[2,9],base:READY,keys:[
    k(0,{...READY,tr:[22,20,0],pel:[10,0,0],hip:[0,-0.3,-0.1],uaR:[10,0,-20],faR:[-85,0,0],hR:[160,0,0],ikR:[0,0.3,-0.3],ikL:[0,0,0.3]}),
    k(3,{...READY,tr:[26,-10,0],pel:[12,0,0],hip:[0,-0.4,0.35],uaR:[-85,0,-10],faR:[0,0,0],hR:[95,0,0],ikR:[0,0,0.85],ikL:[0,0.15,-0.65],jaw:[22,0,0]},'snap'),
    k(10,{...READY,tr:[26,-12,0],pel:[12,0,0],hip:[0,-0.4,0.35],uaR:[-88,0,-10],faR:[0,0,0],hR:[92,0,0],ikR:[0,0,0.85],ikL:[0,0.1,-0.65],jaw:[15,0,0]}),
    k(25,READY,'io')]},
  // Dodge-tech ram: shoulder-shield charge (s2 a16 r10)
  ram:{len:29,contact:2,rate:2,base:READY,keys:[k(0,READY),
    k(2,{...READY,tr:[30,-38,0],pel:[15,0,0],shL:[-20,0,0],uaL:[-30,0,12],faL:[-65,0,0],hip:[0,-0.36,0.2],uaR:[25,0,-30],faR:[-40,0,0],hR:[-60,0,0],ikR:[0,0,0.25],ikL:[0,0,-0.6],jaw:[20,0,0]},'snap'),
    k(17,{...READY,tr:[32,-40,0],pel:[15,0,0],shL:[-20,0,0],uaL:[-30,0,12],faL:[-65,0,0],hip:[0,-0.4,0.2],uaR:[25,0,-30],faR:[-40,0,0],hR:[-60,0,0],ikR:[0,0,0.25],ikL:[0,0,-0.6],jaw:[20,0,0]}),
    k(28,READY,'io')]},
  // Desperation: axe-out cyclone, two full turns (s6 a8 r16)
  nova:{len:31,contact:6,rate:2,smear:[6,14],base:READY,keys:[k(0,READY),
    k(5,{...READY,tr:[0,40,0],uaR:[-70,0,-25],faR:[-10,0,0],hR:[0,0,70],hip:[0,-0.3,0],jaw:[15,0,0]},'io'),
    k(6,{...READY,spin:0,uaR:[-85,0,-25],faR:[0,0,0],hR:[0,0,90],hip:[0,-0.25,0],jaw:[25,0,0]},'snap'),
    k(14,{...READY,spin:720,uaR:[-85,0,-25],faR:[0,0,0],hR:[0,0,90],hip:[0,-0.25,0],jaw:[25,0,0]},'lin'),
    k(20,{...READY,spin:750,uaR:[-70,0,-25],faR:[-5,0,0],hR:[20,0,60],hip:[0,-0.25,0],jaw:[10,0,0]},'out'),
    k(30,{...READY,spin:720},'io')]},
  // Piston combo finisher 3: heavier two-step chop (s8 a5 r12)
  slam:{len:26,contact:8,rate:2,smear:[7,10],base:READY,keys:[k(0,READY),
    k(6,{...READY,...OVERHEAD,uaR:[-160,0,-12],tr:[-10,20,0],hip:[0,-0.05,-0.15],jaw:[10,0,0]},'io'),
    k(8,{...READY,...CHOP,hR:[118,0,0],tr:[26,-15,0],pel:[10,0,0],hip:[0,-0.45,0.3],ikR:[0,0,0.75],ikL:[0,0,-0.4],jaw:[25,0,0]},'snap'),
    k(13,{...READY,...CHOP,hR:[120,0,0],tr:[26,-15,0],pel:[10,0,0],hip:[0,-0.45,0.3],ikR:[0,0,0.75],ikL:[0,0,-0.4],jaw:[15,0,0]}),
    k(25,READY,'io')]},
  // Piston combo finisher 4: quick rising uppercut that launches (s8 a5 r16)
  upper:{len:30,contact:8,rate:2,smear:[7,12],base:READY,keys:[k(0,READY),
    k(4,{...READY,uaR:[-10,0,-20],faR:[-30,0,0],hR:[-50,0,0],tr:[10,15,0],hip:[0,-0.3,0]},'io'),
    k(7,{hip:[0,-0.55,-0.1],pel:[14,0,0],tr:[24,26,0],uaR:[38,0,-28],faR:[-15,0,0],hR:[-160,0,0],uaL:[-30,0,20],faL:[-50,0,0],ikR:[0,0,0.5],ikL:[0,0,-0.42]},'io'),
    k(8,{hip:[0,0.25,0.2],pel:[-10,0,0],tr:[-15,-20,0],uaR:[-150,0,-15],faR:[-20,0,0],hR:[-200,0,0],uaL:[-40,0,30],faL:[-30,0,0],ikR:[0,0.15,0.5],ikL:[0,0.25,-0.3],jaw:[20,0,0]},'snap'),
    k(13,{hip:[0,0.2,0.2],pel:[-10,0,0],tr:[-18,-24,0],uaR:[-165,0,-15],faR:[-25,0,0],hR:[-205,0,0],uaL:[-40,0,30],faL:[-30,0,0],ikR:[0,0.12,0.5],ikL:[0,0.2,-0.3],jaw:[12,0,0]}),
    k(29,{...READY,hR:[-310,0,0]},'io')]},
  // Grab hold, knee strike while holding, and the heave throw
  grab:{len:1,keys:[k(0,GRAB)]},
  knee:{len:15,base:GRAB,keys:[k(0,GRAB),
    k(3,{...GRAB,ikR:[0,1.45,1.15],fR:[25,0,0],tr:[26,-10,0],pel:[8,0,0],hip:[0,-0.15,0],ikL:[0,0,-0.3],jaw:[18,0,0]},'snap'),
    k(7,{...GRAB,ikR:[0,1.35,1.1],fR:[25,0,0],tr:[24,-10,0],pel:[8,0,0],hip:[0,-0.15,0],ikL:[0,0,-0.3]}),
    k(14,GRAB,'io')]},
  throw:{len:17,base:READY,keys:[
    k(0,{...GRAB,tr:[5,35,0],uaL:[-60,0,25],faL:[-40,0,0]}),
    k(4,{...READY,tr:[24,-45,0],pel:[10,0,0],hip:[0,-0.32,0.15],uaL:[-150,0,25],faL:[-10,0,0],uaR:[-130,0,-20],faR:[-45,0,0],hR:[135,0,0],ikR:[0,0,0.55],ikL:[0,0,-0.4],jaw:[28,0,0]},'snap'),
    k(16,READY,'io')]},
};
