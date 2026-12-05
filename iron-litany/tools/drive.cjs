// Drive tools/bake.html in headless Chromium.
//   node drive.cjs preview '<items json>' out.png [face] [cols]
//   node drive.cjs bake outdir
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const URL=process.env.BAKE_URL||'http://127.0.0.1:8765/iron-litany/tools/bake.html';
(async()=>{const b=await chromium.launch();const p=await b.newPage();
  p.on('pageerror',e=>console.log('pageerror',e.message));p.on('console',m=>{if(m.type()==='error')console.log('console',m.text())});
  await p.goto(URL);await p.waitForFunction(()=>window.READY,null,{timeout:120000});
  const png=(d,f)=>fs.writeFileSync(f,Buffer.from(d.split(',')[1],'base64'));
  const [mode,a,bb,c,d]=process.argv.slice(2);
  if(mode==='preview'){png(await p.evaluate(([i,f,cols])=>preview(JSON.parse(i),f,cols),[a,+(c||1),+(d||6)]),bb)}
  else if(mode==='bake'){const r=await p.evaluate(()=>bakeAll());fs.mkdirSync(a,{recursive:true});
    png(r.sheets.r,path.join(a,'r.png'));png(r.sheets.l,path.join(a,'l.png'));
    fs.writeFileSync(path.join(a,'index.json'),JSON.stringify({index:r.index,cels:r.cels,cols:r.cols,cel:r.cel}));console.log(JSON.stringify(r.index),r.cels)}
  await b.close()})();
