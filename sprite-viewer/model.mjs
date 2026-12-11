export function matchEntries(entries,q){
  const tokens=q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return entries.filter(e=>tokens.every(t=>([e.name,e.family,e.sourceLabel,e.description,e.variant].filter(Boolean).join(' ').toLowerCase()).includes(t)));
}
export function shiftIndex(i,delta,n){
  return n?((i+delta)%n+n)%n:-1;
}
export function entryFromHash(entries,hash){
  let key='';
  try{key=decodeURIComponent(hash.replace(/^#/,''));}catch{}
  return entries.find(e=>e.id===key)??entries[0];
}
export function clipFrame(t,duration,speed){
  const x=t*speed;
  return ((x%duration)+duration)%duration;
}

export function distinctGroups(entries){
  const seen=new Set();
  return entries.filter(e=>{
    if(seen.has(e.group))return false;
    seen.add(e.group);return true;
  });
}
