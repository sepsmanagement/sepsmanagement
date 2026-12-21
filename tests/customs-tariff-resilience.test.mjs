import test from 'node:test';
import assert from 'node:assert/strict';
import {researchItem} from '../supabase/functions/customs-api/service.mjs';
import {catalogueResearch,catalogueHeading,chapterExplanation} from '../supabase/functions/customs-api/catalogue-search.mjs';
import {chapterTitles} from '../supabase/functions/customs-api/tariff-catalogue.mjs';

test('supported classifications explain the actual chapter and supporting product heading',async()=>{
 const result=await researchItem('Stainless steel kitchen knife',async()=>Response.json([{htsno:'8211',description:'Knives with cutting blades'}]));
 assert.equal(result.localCode,'82999900');
 assert.match(result.chapterTitle,/Tools, implements, cutlery/);
 assert.match(result.fitExplanation,/8211.*Knives with cutting blades/);
 assert.match(result.reason,/Chapter 82/);
 assert(!/snapshot|matching \d+ product terms/i.test(result.reason));
 assert.equal(result.sourceMode,'catalogue-snapshot');
 const guitar=catalogueResearch('guitar');
 assert.equal(guitar.localCode,'92999900');
 assert.match(guitar.chapterTitle,/Musical instruments/);
 assert.match(guitar.fitExplanation,/9202/);
 assert.equal(Object.keys(chapterTitles).length,96);
 assert.equal(chapterTitles['77'],undefined);
 assert.equal(catalogueHeading('7711'),null);
});

test('saved exact official headings remain available without making a live lookup',async()=>{
 let calls=0;
 const result=await researchItem('Stainless steel kitchen knife',async()=>{calls++;throw Error('Network unavailable');});
 assert.equal(calls,0);
 assert.equal(result.localCode,'82999900');
 assert.equal(result.matchedHeading,'8211');
 assert.equal(result.sourceMode,'catalogue-snapshot');
 assert.equal(result.status,'best-fit-chapter');
 assert.match(result.officialDescription,/Knives with cutting blades/);
 assert.match(result.sourceNote,/2026-12-06/);
 assert.equal(result.catalogueCoverage.headings,1228);
 assert.deepEqual(result.sources,['https://hts.usitc.gov/search?query=8211']);
});

test('empty live results are not cached as a day-long classification failure',async()=>{
 const previous=globalThis.fetch;let calls=0,available=false;
 globalThis.fetch=async()=>{calls++;return Response.json(available?[{htsno:'9025',description:'Thermometers and pyrometers, not combined with other instruments'}]:[]);};
 try{
  const first=await researchItem('NEWBRAND PX500 Waterproof Digital Food Thermometer, for cooking');
  assert.equal(first.localCode,undefined);
  const before=calls;available=true;
  const second=await researchItem('NEWBRAND PX500 Waterproof Digital Food Thermometer, for cooking');
  assert.equal(second.localCode,'90999900');
  assert.equal(second.sourceMode,'live');
  assert(calls>before);
 }finally{globalThis.fetch=previous;}
});

test('a generic live child response cannot replace the informative saved heading name',async()=>{
 const result=await researchItem('Stainless steel kitchen knife',async()=>Response.json([{htsno:'8211.92.00',description:'Other'}]));
 assert.equal(result.localCode,'82999900');
 assert.match(result.officialDescription,/Knives with cutting blades/);
 assert.match(result.reason,/Chapter 82/);
 assert.equal(result.sourceMode,'catalogue-snapshot');
});

test('material-dependent ambiguity and financial text do not receive fabricated commodity codes',async()=>{
 const ambiguous=catalogueResearch('garden hose');
 assert.equal(ambiguous.localCode,undefined);
 assert.equal(ambiguous.status,'needs-review');
 assert(ambiguous.candidates.some(c=>c.chapter==='39'&&c.chapterTitle==='Plastics and articles thereof'));
 assert(ambiguous.candidates.some(c=>c.chapter==='40'&&c.chapterTitle==='Rubber and articles thereof'));
 const financial=await researchItem('Invoice or shipment value $100',async()=>{throw Error('Should not be called');});
 assert.equal(financial.localCode,undefined);
 assert(financial.issues.some(issue=>/financial heading/.test(issue)));
 assert.match(chapterExplanation('69','6912','Ceramic mug','Ceramic tableware').reason,/Chapter 69 — Ceramic products/);
});


test('unmatched live searches use a bounded provider retry and can recover after an outage',async()=>{
 const previousFetch=globalThis.fetch,previousNow=Date.now;let calls=0,available=false,now=previousNow();
 globalThis.fetch=async()=>{calls++;if(!available)throw Error('Provider is down');return Response.json([{htsno:'9031',description:'Calibration fixtures for measuring and checking'}]);};
 Date.now=()=>now;
 try{
  const first=await researchItem('unlisted widget calibration fixture');
  assert.equal(first.localCode,undefined);assert(['needs-review','lookup-unavailable'].includes(first.status));assert.equal(calls,2);
  const next=await researchItem('special product flumplifier');
  assert.equal(next.localCode,undefined);assert(['needs-review','lookup-unavailable'].includes(next.status));assert.equal(calls,2);
  available=true;now+=60001;
  const recovered=await researchItem('unlisted widget calibration fixture');
  assert.equal(recovered.localCode,'90999900');assert.equal(recovered.sourceMode,'live');assert(calls>2);
 }finally{globalThis.fetch=previousFetch;Date.now=previousNow;}
});
