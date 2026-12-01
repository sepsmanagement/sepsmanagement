/* Shared, object-first goods identification. Attributes and compatibility text do not replace the article. */
(()=>{
 const rules=[
  {family:'cushion-covers',test:/cushion covers?|(?:sofa|couch) slipcovers?/i,marks:'Cushion Covers',description:'Textile cushion covers',heading:'6304',chapter:'63',pack:true},
  {family:'chair-covers',test:/chair (?:covers?|slipcovers?)|parsons chair slipcovers?/i,marks:'Chair Covers',description:'Textile chair slipcovers',heading:'6304',chapter:'63',pack:true},
  {family:'table-linen',test:/tablecloth|table cloth|table linen/i,marks:'Tablecloth',description:'Textile tablecloth',heading:'6302',chapter:'63'},
  {family:'curtains',test:/\bcurtains?\b|drapes?/i,marks:'Curtains',description:'Textile curtain panels',heading:'6303',chapter:'63'},
  {family:'quilt-bedding-set',test:/bedding set/i,when:t=>/\bquilt\b|comforter/i.test(t),marks:'Quilt Bedding Set',description:'Bedding set containing a quilt, sheets and pillowcase',heading:'9404',chapter:'94',bestFit:true,assumption:'Composite bedding set classified by the quilt/bedding character; individual sheets alone belong to chapter 63.'},
  {family:'play-rug',test:/play rug|area rug|\brug\b/i,marks:'Play Rug',description:'Textile floor rug',heading:'5705',chapter:'57'},
  {family:'vanity-desk',test:/vanity desk|vanity table|dressing table/i,marks:'Vanity Desk',description:'Vanity desk',heading:'9403',chapter:'94'},
  {family:'table-set',test:/table set|coffee table|tv stand|entertainment center/i,marks:'Table Furniture Set',description:'Living-room table and TV-stand furniture set',heading:'9403',chapter:'94',when:t=>/table set/i.test(t)&&/coffee table|tv stand/i.test(t)},
  {family:'seating',test:/\bstool\b|\barmchair\b|\bchair\b|\bsofa\b/i,marks:'Stool',description:'Seating furniture',heading:'9401',chapter:'94',when:t=>!/(?:covers?|slipcovers?|protector|cushion)\b/i.test(t)},
  {family:'cabinet-furniture',test:/nightstand|bedside table|end table|side table|coffee table|tv stand|entertainment center|dresser|bookshelf|wardrobe|cupboard|storage chest|wooden toy box/i,marks:'Storage Furniture',description:'Household storage or table furniture',heading:'9403',chapter:'94',when:t=>!/\blamp\b|covers?|slipcovers?/i.test(t)},
  {family:'mounted-door-stop',test:/door stopp?er|floor door stop/i,when:t=>/mechanical|screw|mount|brushed|metal|steel/i.test(t),marks:'Door Stopper',description:'Mechanical door stopper with mounting fittings',heading:'8302',chapter:'83',bestFit:true,assumption:'Mounted mechanical door hardware treated as base metal; decorative gold colour alone does not establish material.'}
 ];
 function identify(value){const title=String(value||'').replace(/\s+/g,' ').trim(),rule=rules.find(r=>r.test.test(title)&&(!r.when||r.when(title)));if(!rule)return null;let description=rule.description,marks=rule.marks;
  if(rule.family==='vanity-desk'){if(/mirror/i.test(title))description+=' with mirror';if(/\blights?\b/i.test(title))description+=' and lights';}
  if(rule.family==='seating'){if(/\bstool\b/i.test(title)){marks=/vanity|makeup/i.test(title)?'Vanity Stool':'Stool';description=/padded/i.test(title)?'Padded stool':'Stool';}else if(/\bchair\b|armchair/i.test(title)){marks='Chair';description='Seating chair';}else{marks='Sofa';description='Sofa seating';}}
  if(rule.family==='cabinet-furniture'){if(/storage chest|wooden toy box/i.test(title)){marks=/wooden|wood/i.test(title)?'Wooden Storage Chest':'Storage Chest';description='Storage chest';}else if(/nightstand|bedside table/i.test(title)){marks='Nightstand';description='Bedside storage table';}else if(/tv stand|entertainment center/i.test(title)){marks='TV Stand';description='TV stand furniture';}else if(/table/i.test(title)){marks='Table';description='Household table';}}
  if(rule.family==='curtains'&&/french door|door curtains?/i.test(title)){marks='Door Curtains';description='French-door curtain panels';}
  if(rule.family==='play-rug'){marks=/play rug|traffic map/i.test(title)?'Play Rug':'Area Rug';description=/traffic map|play rug/i.test(title)?'Textile play rug with printed road design':'Textile floor rug';}
  if(rule.pack){const m=title.match(/(?:set of|pack of)\s*(\d+)\b/i)||title.match(/\b(\d+)\s*(?:pcs|pieces?|[- ]piece)\b/i);if(m)description+='; '+m[1]+'-piece purchased pack';}
  return {family:rule.family,marks,description,heading:rule.heading,chapter:rule.chapter,bestFit:!!rule.bestFit,assumption:rule.assumption||null};
 }
 globalThis.SepsGoods={identify};
})();
