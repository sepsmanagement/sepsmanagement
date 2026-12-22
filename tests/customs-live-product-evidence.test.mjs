import test from 'node:test';
import assert from 'node:assert/strict';
import {researchItem} from '../supabase/functions/customs-api/service.mjs';

const leather='Leather further prepared after tanning or crusting, without hair on, whether or not split, other than leather of heading 4114';
test('uniform live search results cannot assign unrelated leather to an unlisted product',async()=>{
 for(const description of ['unlisted widget calibration fixture','unlisted widget full after']){
  let calls=0;const result=await researchItem(description,async()=>{calls++;return Response.json([{htsno:'4107',description:leather}]);});
  assert(calls>0);assert.equal(result.localCode,undefined,description);assert.notEqual(result.matchedHeading,'4107');
 }
});
test('generic Other live rows do not establish a product merely because search returns one chapter',async()=>{
 const result=await researchItem('unlisted widget calibration fixture',async()=>Response.json([{htsno:'9031.80.80',description:'Other'}]));
 assert.equal(result.localCode,undefined);
});
test('a remote heading excluding the named product cannot supply its positive evidence',async()=>{
 const result=await researchItem('unlisted zaxen sensor',async()=>Response.json([{htsno:'9031',description:'Measuring instruments, excluding sensors'}]));
 assert.equal(result.localCode,undefined);
});
test('supported live article descriptions remain available for unfamiliar products',async()=>{
 const result=await researchItem('unlisted widget calibration fixture',async()=>Response.json([{htsno:'9031',description:'Calibration fixtures for measuring and checking'}]));
 assert.equal(result.localCode,'90999900');assert.equal(result.sourceMode,'live');assert.match(result.fitExplanation,/calibration|fixture/i);
});
