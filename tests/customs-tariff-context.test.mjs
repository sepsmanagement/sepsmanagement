import test from 'node:test';
import assert from 'node:assert/strict';
import {researchItem} from '../supabase/functions/customs-api/service.mjs';
import {catalogueResearch} from '../supabase/functions/customs-api/catalogue-search.mjs';

test('computer input keyboards cannot be classified as musical instruments by a shared word',async()=>{
 for(const description of ['USB Keyboard','Wireless Gaming Keyboard','Mechanical Computer Keyboard for Desktop PC']){
  let calls=0;const r=await researchItem(description,async()=>{calls++;throw Error('offline');});
  assert.equal(r.localCode,'84999900',description);assert.equal(r.matchedHeading,'8471');assert.equal(calls,0);
  assert.match(r.fitExplanation,/computer|input device/i);assert.equal(catalogueResearch(description).chapter,'84');
 }
 const musical=await researchItem('Electronic MIDI Piano Keyboard',async()=>{throw Error('offline');});
 assert.equal(musical.localCode,'92999900');assert.equal(musical.matchedHeading,'9207');
});

test('a word without its function or an accessory without its own construction stays under review',async()=>{
 for(const description of ['Keyboard','Keyboard Cover for USB Computer','Keyboard Stand for Piano','Ink Cartridge for Printer']){
  const r=await researchItem(description,async()=>{throw Error('offline');});assert.equal(r.localCode,undefined,description);
  assert.equal(r.status,'needs-review');assert(r.issues.length>0);
 }
});

test('a charger and a printhead cartridge use their purchased function, not the compatible device',async()=>{
 const charger=await researchItem('Laptop Charger AC Power Adapter',async()=>{throw Error('offline');});
 assert.equal(charger.localCode,'85999900');assert.equal(charger.matchedHeading,'8504');
 const cartridge=await researchItem('Printer Ink Cartridge with Integrated Printhead',async()=>{throw Error('offline');});
 assert.equal(cartridge.localCode,'84999900');assert.equal(cartridge.matchedHeading,'8443');
});
