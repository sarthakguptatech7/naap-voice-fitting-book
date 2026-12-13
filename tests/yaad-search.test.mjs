import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYaad, findYaad } from '../public/yaad-search.mjs';
import { seedDemoState } from '../public/core.mjs';
import { deskCommand } from '../public/workday.mjs';

const blue = Object.freeze({id:'N001', version:2, customer:'Ravi', garment:'kurta', mobile:'919876541234', label:'Blue festive', notes:'Diwali, cotton'});
const red = {...blue,id:'N002',label:'Red festive'};
const sari = {...blue,id:'N011',garment:'sari'};
const other = {...blue,id:'N003', customer:'Ravina',notes:'Diwali, similar to Ravi'};
const items = Object.freeze([blue,red,sari,other]);

test('remember and remove refer to this slip with optional customer constraint',()=>{
  for (const text of ['Remember this fit','यही फिट याद रखना।','यह फिट याद रखो','ye fitting yaad rakhna']) {
    assert.deepEqual(parseYaad(text),{action:'remember'},text);
  }
  assert.deepEqual(parseYaad('Remember this fit as blue Diwali.'),{action:'remember',label:'blue Diwali'});
  for (const text of ['Ravi ko ye fitting perfect hai, yaad rakhna','रवि को ये फिटिंग परफेक्ट है, याद रखना।']) {
    const intent=parseYaad(text);
    assert.equal(intent.action,'remember');
    assert.deepEqual(findYaad(items,intent),[blue,red,sari]);
  }
  for (const text of ['Forget this fit','इस फिट को भूल जाओ']) assert.deepEqual(parseYaad(text),{action:'forget'});
});

test('recall keeps every stated constraint and returns original objects in source order',()=>{
  assert.deepEqual(parseYaad('Show preferred fits'),{action:'find'});
  assert.deepEqual(findYaad(items,parseYaad('Show all preferred fits')),items);
  const intent=parseYaad('Show Ravi’s preferred kurta');
  assert.deepEqual(intent,{action:'find',customer:'ravi',garment:'kurta'});
  assert.deepEqual(findYaad(items,intent),[blue,red]);
  assert.deepEqual(findYaad(items,parseYaad('show preferred saree for Ravi')),[sari]);
  for (const text of ['Ravi wala Diwali ka blue kurta dikhao','रवि का दिवाली वाला नीला कुर्ता दिखाओ','Show Ravi’s blue Diwali kurta']) {
    const cmd=parseYaad(text);
    assert.equal(cmd.action,'find',text);
    const hits=findYaad(items,cmd);
    assert.equal(hits.length,1,text);
    assert.equal(hits[0],blue);
  }
  assert.deepEqual(findYaad(items,parseYaad('Show Ravi’s yellow Diwali kurta')),[]);
  assert.deepEqual(findYaad(items,parseYaad('Show Mira’s blue Diwali kurta')),[]);
  assert.deepEqual(findYaad(items,{query:'Diwali red Ravi kurta'}),[red]);
  assert.deepEqual(findYaad(items,{query:'av'}),[]);
});

test('named and context-only repeats remain distinct',()=>{
  for (const text of ['Repeat Ravi’s preferred kurta', 'रवि का एक और कुर्ता, पिछली पसंद वाली फिटिंग',
    'Ravi ka ek aur kurta, pichhli pasand wali fitting','रवि का पसंद वाला कुर्ता रिपीट करो']) {
    const cmd=parseYaad(text);
    assert.equal(cmd.action,'repeat',text);
    assert.deepEqual(findYaad(items,cmd),[blue,red],text);
  }
  assert.deepEqual(findYaad(items,parseYaad('Repeat Ravi’s blue Diwali kurta')),[blue]);
  for (const text of ['Repeat this fit','Repeat preferred fit','Same fitting rakho','इसी फिट में बनाओ']) {
    assert.deepEqual(parseYaad(text),{action:'repeat'},text);
  }
});

test('the normal desk engine handles spoken adjustments, separate from the colour note',()=>{
  const say=(s,text)=>deskCommand(s,text,null,{source:'voice'});
  const original=say(seedDemoState(),'repeat order one');
  for (const text of ['Same fitting rakho, length ek inch badha do, white colour mein',
    'same fitting rakho length ek inch badha do white colour mein',
    'वही फिटिंग रखो, लंबाई एक इंच बढ़ा दो, सफेद रंग में',
    'Repeat Ravi’s preferred kurta, length one inch longer, in white']) {
    const intent=parseYaad(text);
    assert.equal(intent.action,'repeat',text);
    assert.match(intent.notes,/^(?:white(?: colour)?|सफेद रंग)$/u);
    const draft=say(say(original,intent.edit),'note '+intent.notes).draft;
    assert.deepEqual(draft.measurements,{...original.draft.measurements,length:41});
    assert.equal(draft.notes,intent.notes);
  }
  assert.equal(original.draft.measurements.length,40);
});

test('numbers never collapse versions, select by position, or match phone suffixes',()=>{
  const versions=[...items,{...blue,version:3}];
  for (const query of ['N001','N1','एन १','#1']) {
    const hits=findYaad(versions,{query});
    assert.deepEqual(hits,[blue,versions.at(-1)]);
  }
  assert.deepEqual(parseYaad('Show preferred fit N011'),{action:'find',id:'N011'});
  for(const query of ['1','1234','N01 N02','N0011 red','N000']) {
    assert.deepEqual(findYaad(versions,{query}),[],query);
  }
  assert.deepEqual(findYaad(items,parseYaad('repeat preferred fit 1')),[]);
});

test('ordinary book commands stay in the existing command engine',()=>{
  for(const text of ['repeat order one','repeat Ravi','show Ravi','Ravi ka kurta dikhao','repeat this order',
    'Ravi ka ek aur kurta, same fit','same fit, new kurta','repeat Ravi’s kurta','show N001',
    'new kurta for Ravi','note Remember this fit','नोट यही फिट याद रखना','sleeve half an inch shorter',
    'length only','confirm','forget everything','mark ready','Ravi ka naap dikhao']) {
    assert.equal(parseYaad(text),null,text);
  }
});

test('no unknown request is quietly reduced to an unmodified repeat or an approval',()=>{
  for(const text of ['Repeat Ravi’s preferred kurta, make it tighter','Same fitting rakho, confirm',
    'Same fitting rakho, white collar and contrast cuffs','Same fitting rakho, sleeve 10 length 33',
    'Same fitting rakho, sleeve 20, note red buttons','Repeat Ravi’s preferred kurta and shirt',
    'Remember this fit as blue and shorten sleeve','Remember this fit, length 36','Remember this fit?']) {
    assert.equal(parseYaad(text)?.invalid,true,text);
  }
});
