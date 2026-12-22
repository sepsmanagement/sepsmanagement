import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueResearch,meaningfulTariffTerms,supportedHeadingEvidence} from '../supabase/functions/customs-api/catalogue-search.mjs';
import {catalogue} from '../supabase/functions/customs-api/tariff-catalogue.mjs';

test('the exact human-hair screenshot wording matches manufactured hair articles rather than leather or hand tools',()=>{
 const screenshot='Curly Human Hair Bundles 3 Bundles 16 18 20Inch 12A Pixie';
 for(const description of [screenshot,screenshot+' Full Hair Extensions After Styling','Hair Extensions','Human Hair Clip-In Extensions']){
  const result=catalogueResearch(description);
  assert.equal(result.localCode,'67999900',description);
  assert.equal(result.matchedHeading,'6704',description);
  assert.match(result.officialDescription,/articles of human hair/);
  assert.match(result.reason,/Chapter 67/);
 }
});

test('processing evidence distinguishes raw and prepared hair without inferring processing from wig-making use',()=>{
 assert.equal(catalogueResearch('Raw unworked human hair material').localCode,'05999900');
 assert.equal(catalogueResearch('Bleached prepared human hair for making wigs').matchedHeading,'6703');
 assert.equal(catalogueResearch('Unprocessed Brazilian Human Hair Bundles').localCode,'67999900');
 for(const description of ['Human Hair for wig making','Human Hair for making wigs']){
  const result=catalogueResearch(description);
  assert.equal(result.localCode,undefined);
  assert.equal(result.requiresProductContext,true);
  assert(result.candidates.some(c=>c.chapter==='05'));
  assert(result.candidates.some(c=>c.chapter==='67'));
 }
 for(const description of ['Human Hair Wig Caps','Human Hair Extension Glue','Human Hair Wig Shampoo','Human Hair Brush'])assert.notEqual(catalogueResearch(description).matchedHeading,'6704',description);
});

test('negated product words and marketing fragments cannot supply positive tariff evidence',()=>{
 const leather=catalogue.find(r=>r[0]==='4107')[1];
 const noHair=supportedHeadingEvidence('Hair Extensions',leather,{heading:'4107',terms:['hair','full','after','extension']});
 assert.equal(noHair.supported,false);
 assert(noHair.excludedMatches.includes('hair'));
 assert.equal(supportedHeadingEvidence('Calibration fixture',leather,{heading:'4107'}).supported,false);
 assert.equal(supportedHeadingEvidence('Proximity sensor','Measuring apparatus, excluding sensors',{heading:'9031'}).supported,false);
 assert.equal(supportedHeadingEvidence('Calibration fixture','Calibration fixtures for measuring and checking',{heading:'9031'}).supported,true);
 assert.deepEqual(meaningfulTariffTerms('Full After'),[]);
 assert.deepEqual(meaningfulTariffTerms('not whether than'),[]);
 assert.equal(supportedHeadingEvidence('sensors','Optical devices, not including sensors',{heading:'9001'}).supported,false);
 assert.equal(supportedHeadingEvidence('sensors','Optical devices not containing sensors',{heading:'9001'}).supported,false);
 for(const description of ['Full After','without hair','Replacement Extensions']){
  const result=catalogueResearch(description);
  assert.equal(result.localCode,undefined,description);
  assert.equal(result.requiresProductContext,true,description);
 }
});

test('computer keyboard function takes precedence over the shared musical-instrument word',()=>{
 for(const description of ['USB Keyboard','Wireless computer keyboard','Gaming keyboard'])assert.equal(catalogueResearch(description).localCode,'84999900',description);
 assert.equal(catalogueResearch('Electronic musical keyboard instrument').localCode,'92999900');
 assert.equal(catalogueResearch('Musical keyboard instrument').localCode,'92999900');
 for(const description of ['keyboard','keyboard cover','keyboard stand']){
  const result=catalogueResearch(description);
  assert.equal(result.localCode,undefined,description);
  assert.equal(result.requiresProductContext,true,description);
 }
 const piano=catalogue.find(r=>r[0]==='9201')[1];
 assert.equal(supportedHeadingEvidence('USB Keyboard',piano,{heading:'9201'}).supported,false);
});

test('an accessory is classified as the purchased article rather than its compatible computer',()=>{
 assert.equal(catalogueResearch('Laptop charger').localCode,'85999900');
 assert.equal(catalogueResearch('Laptop charger').matchedHeading,'8504');
 const cartridge=catalogueResearch('Ink cartridge for printer');
 assert.equal(cartridge.localCode,undefined);
 assert.equal(cartridge.requiresProductContext,true);
 assert.equal(catalogueResearch('Ink cartridge with integrated printhead for printer').matchedHeading,'8443');
 assert.equal(catalogueResearch('USB printer').localCode,'84999900');
 assert.equal(catalogueResearch('Electrical terminal block').localCode,'85999900');
});
