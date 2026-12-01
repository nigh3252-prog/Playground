import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('the model viewer links directly to the fresh Builder on the same deployment',async()=>{
 const bench=await readFile(new URL('../../models/index.html',import.meta.url),'utf8');
 assert.match(bench,/<a[^>]+href="\.\.\/mech-builder\/"[^>]*>Mech Builder<\/a>/);
});
