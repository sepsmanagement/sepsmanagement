import test from 'node:test';
import assert from 'node:assert/strict';
import {researchItem} from '../supabase/functions/customs-api/service.mjs';
import {catalogueResearch} from '../supabase/functions/customs-api/catalogue-search.mjs';

const signals='Linkstyle 2PCS LED Motorcycle Turn Signals, 12V Handlebar End Lights | Amber turn signal and white running light, 12 LED Indicator aluminum housing for motorcycle scooter dirt bike ebike cruiser';
const grips='7/8" Handlebar Grips 22mm/24mm for CRF KLX Dirt Bike E-Bike - Purple A | Premium Rubber, Left 22mm/Right 24mm, Anti-Slip, 120mm Length, Fits Dirt Bike & E-Bike, Wrist Assist';
const offline=async()=>{throw Error('provider offline');};

test('the complete purchased signal lights use electrical lighting rather than the compatible motorcycle chapter',async()=>{
 const r=await researchItem(signals,offline);
 assert.equal(r.localCode,'85999900');assert.equal(r.matchedHeading,'8512');assert.equal(r.marks,'Turn Signal Lights');
 assert.match(r.chapterTitle,/Electrical machinery/);assert.match(r.fitExplanation,/lighting|signalling/i);
 assert.equal(catalogueResearch(signals).localCode,'85999900');
});

test('rubber material printed after compatibility text determines the grip chapter with an explicit construction assumption',async()=>{
 const r=await researchItem(grips,offline);
 assert.equal(r.localCode,'40999900');assert.equal(r.matchedHeading,'4016');assert.equal(r.marks,'Rubber Handlebar Grips');
 assert.match(r.chapterTitle,/Rubber/);assert(r.assumptions.some(a=>/vulcanized.*hard rubber/i.test(a)));
 assert(catalogueResearch(grips).assumptions.some(a=>/vulcanized/i.test(a)));
});

test('parts retain their purchased function and known material distinctions are not overwritten',async()=>{
 const relay=await researchItem('Motorcycle Turn Signal Relay',offline);assert.equal(relay.matchedHeading,'8536');assert.equal(relay.marks,'Turn Signal Relay');
 const hard=await researchItem('Hard Rubber Handlebar Grips for Motorcycle',offline);assert.equal(hard.matchedHeading,'4017');
 for(const title of ['Handlebar Grips for Motorcycle','Thermoplastic Rubber Handlebar Grips','Motorcycle Turn Signal Lens']){
  const r=await researchItem(title,offline);assert.equal(r.localCode,undefined,title);assert.equal(r.status,'needs-review');assert(r.issues.length);
 }
});
