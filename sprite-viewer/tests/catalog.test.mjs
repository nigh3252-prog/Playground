import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {matchEntries,shiftIndex,entryFromHash,clipFrame,distinctGroups} from '../model.mjs';
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
const catalog=JSON.parse(read('../catalog.json')).entries;
test('all original animation editions and texture dependencies exist locally',()=>{
 assert.ok(catalog.length>=20);
 assert.equal(new Set(catalog.map(x=>x.id)).size,catalog.length);
 for(const entry of catalog){
   assert.ok(entry.group&&entry.description);
   if(entry.kind==='archive'){
     const html=read('../'+entry.path);
     assert.match(html,/Content-Security-Policy/);
     assert.ok(/connect-src (?:&#x27;|')none(?:&#x27;|')/.test(html),entry.id);
     assert.match(html,/data:image\//);
     assert.doesNotMatch(html,/\bdrive\.google\.com|\bchatgpt\.com\/library\b|\boaiusercontent\.com/);
   }
 }
 for(const x of ['yellow-drone','drone','skitter','gunner','brute']){
   const b=fs.readFileSync(new URL('../rigs/'+x+'-parts.webp',import.meta.url));
   assert.equal(b.subarray(8,12).toString(),'WEBP');
 }
});
test('next and previous wrap by design, while deep links select an exact edition',()=>{
 const groups=distinctGroups(catalog);
 assert.ok(groups.length<catalog.length);
 assert.equal(groups.find(x=>x.group==='bell-guardian').id,'guardian');
 assert.equal(entryFromHash(catalog,'#c1v3').variant,'V3');
 assert.equal(entryFromHash(catalog,'#%bad').id,catalog[0].id);
 assert.equal(shiftIndex(0,-1,groups.length),groups.length-1);
 assert.equal(shiftIndex(groups.length-1,1,groups.length),0);
 assert.equal(shiftIndex(7,1,0),-1);
});
test('search includes editions and family without confusing the two characters numbered 2',()=>{
 assert.equal(matchEntries(catalog,'teapot locked').at(0)?.id,'c2v6');
 assert.equal(matchEntries(catalog,'sentinel teapot').length,0);
 assert.notEqual(entryFromHash(catalog,'#c2').group,entryFromHash(catalog,'#teapot').group);
 assert.ok(matchEntries(catalog,'Iron Litany').length>=5);
 assert.equal(clipFrame(80,100,1.5),20);
});
test('the old iframe is discarded, and an original never shares the parent origin',()=>{
 const s=read('../viewer.mjs');
 assert.match(s,/embedded\.replaceChildren\(\)/);
 assert.match(s,/setAttribute\('sandbox','allow-scripts'\)/);
 assert.doesNotMatch(s,/allow-same-origin/);
});
