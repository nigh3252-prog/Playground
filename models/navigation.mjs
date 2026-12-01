const versionOf = entry => String(entry.version);
export function resolveModel(models, search) {
  if (!models.length) throw Error('Empty model catalog');
  const params = new URLSearchParams(search);
  if (!params.has('model') && !params.has('v')) return {model:models[0], fallback:false};
  const model = models.find(entry => entry.id === params.get('model') && versionOf(entry) === params.get('v'));
  return {model:model ?? models[0], fallback:!model};
}
export function modelURL(location, entry) {
  const url = new URL(location);
  url.search = new URLSearchParams({model:entry.id, v:versionOf(entry)});
  url.hash = '';
  return url;
}
export function stepModel(models, current, delta) {
  const index = models.findIndex(entry => entry.id === current.id && versionOf(entry) === versionOf(current));
  return models[(Math.max(index, 0) + delta + models.length) % models.length];
}
export function createSelection({load, install, discard, fail = () => {}}) {
  let latest;
  return async entry => {
    latest?.abort();
    const controller = new AbortController();
    latest = controller;
    try {
      const result = await load(entry, controller.signal);
      if (latest !== controller) discard(result);
      else install(entry, result);
    } catch (error) {
      if (latest === controller) fail(entry, error);
    }
  };
}


// Catalog IDs name designs; collection/family labels can encompass many designs.
const revisionOrder = new Intl.Collator('en',{numeric:true,sensitivity:'base'});
export function variantKind(entry) {
  const label = entry.name.match(/ · (Game(?:[- ]Ready)?|Detailed|Display|Static pose|Animated)(?=\s*$)/i)?.[1];
  return !label ? '' : /^game/i.test(label) ? 'Game' : /^(?:detailed|display)$/i.test(label) ? 'Detailed' : label;
}
export function variantLabel(entry) {
  return [variantKind(entry),versionOf(entry)].filter(Boolean).join(' · ');
}
export function modelStacks(models) {
  const groups = new Map();
  for (const entry of models) {
    if (!groups.has(entry.id)) groups.set(entry.id,[]);
    groups.get(entry.id).push(entry);
  }
  return Array.from(groups,([id,variants]) => {
    variants.sort((a,b)=>revisionOrder.compare(versionOf(a),versionOf(b)));
    const name = variants.at(-1).name;
    return {id,variants,name:variantKind(variants.at(-1)) ? name.replace(/ · [^·]+$/,'') : name};
  });
}
export function preferredVariant(stack, remembered) {
  if (!stack) return undefined;
  return stack.variants.find(entry=>versionOf(entry)===remembered)
    ?? stack.variants.findLast(entry=>variantKind(entry)==='Game')
    ?? stack.variants.at(-1);
}
