import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveModel, stepModel, modelURL, createSelection, modelStacks, preferredVariant, variantLabel } from '../navigation.mjs';
const models = [{id:'dot', version:'v1'}, {id:'white-mech', version:'v1'}, {id:'white-mech', version:'v2'}];
test('a deep link selects the exact revision, invalid version falls back explicitly', () => {
  assert.deepEqual(resolveModel(models, '?model=white-mech&v=v2'), {model:models[2], fallback:false});
  assert.deepEqual(resolveModel(models, '?model=white-mech&v=v99'), {model:models[0], fallback:true});
  assert.deepEqual(resolveModel(models, ''), {model:models[0], fallback:false});
  assert.equal(modelURL('https://example.org/models/?q=test#old', models[1]).href,
               'https://example.org/models/?model=white-mech&v=v1');
});
test('next and previous traverse and wrap in the catalog', () => {
  assert.equal(stepModel(models, models[0], -1), models[2]);
  assert.equal(stepModel(models, models[2], 1), models[0]);
});
test('last request wins and stale parsed models are disposed', async () => {
  const installed = [], discarded = [], pending = {};
  const select = createSelection({
    load: (entry, signal) => new Promise(resolve => { pending[entry.id] = { resolve, signal }; }),
    install: (entry, result) => installed.push([entry.id,result]),
    discard: result => discarded.push(result),
  });
  const first = select(models[0]);
  const second = select(models[1]);
  assert.equal(pending.dot.signal.aborted, true);
  pending['white-mech'].resolve('new');
  await second;
  pending.dot.resolve('old');
  await first;
  assert.deepEqual(installed, [['white-mech','new']]);
  assert.deepEqual(discarded, ['old']);
});
test('a failed current selection can be retried', async () => {
  let attempt=0;
  const installed=[], errors=[];
  const select=createSelection({
    load: async () => {if (!attempt++) throw Error('missing'); return 'success';},
    install: (...args) => installed.push(args),
    discard: () => {},
    fail: (entry,error) => errors.push([entry.id,error.message]),
  });
  await select(models[0]); await select(models[0]);
  assert.deepEqual(errors,[['dot','missing']]);
  assert.deepEqual(installed,[[models[0],'success']]);
});


test('designs group exact IDs, prefer explicit Game then newest, remember an exact version', async () => {
  const {modelStacks, preferredVariant, variantLabel} = await import('../navigation.mjs');
  const game={id:'wing',name:'Wing · Game',version:'v2',family:'Shared'};
  const detail={id:'wing',name:'Wing · Detailed',version:'v10',family:'Shared'};
  const other={id:'other',name:'Other Game',version:'v3',family:'Shared'};
  const old={id:'other',name:'Other Game',version:'v1',family:'Shared'};
  const stacks=modelStacks([detail,old,game,other]);
  assert.deepEqual(stacks.map(stack=>stack.id),['wing','other']);
  assert.equal(stacks[0].name,'Wing');
  assert.deepEqual(stacks[0].variants,[game,detail]);
  assert.equal(preferredVariant(stacks[0]),game);
  assert.equal(preferredVariant(stacks[0],'v10'),detail);
  assert.equal(preferredVariant(stacks[1],'missing'),other);
  assert.equal(variantLabel(detail),'Detailed · v10');
  assert.equal(variantLabel(other),'v3');
});

test('Velares keeps distinct static and animated labels, with animated preferred on first visit',()=>{
  const base={id:'power-dolls-velares'};
  const staticPose={...base,version:'v31',name:'Power Dolls · Velares · Static pose'};
  const animated={...base,version:'v31a',name:'Power Dolls · Velares · Animated'};
  const [stack]=modelStacks([staticPose,animated]);
  assert.equal(stack.name,'Power Dolls · Velares');
  assert.deepEqual(stack.variants.map(variantLabel),['Static pose · v31','Animated · v31a']);
  assert.equal(preferredVariant(stack),animated);
  assert.equal(preferredVariant(stack,'v31'),staticPose);
});
