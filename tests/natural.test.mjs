import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState, seedDemoState, normalize, measurementMentions, parseInspection, measurementKey} from '../public/core.mjs';
import {deskCommand} from '../public/workday.mjs';

const say = (s,input) => deskCommand(s,input,null,{source:'voice'});
const fresh = input => say(createInitialState(),input);
const sizes = {length:40, chest:38, waist:36, shoulder:17, sleeve:22.5};

test('conversational names and sizes stay separate across scripts and out-of-order fields',()=>{
  for (const [name,phrase] of [
    ['रवि','रवि के लिए एक नया कुर्ता बनाना है। इसकी लंबाई चालीस इंच, सीना अड़तीस इंच है, कमर छत्तीस, कंधा सत्रह और आस्तीन की लंबाई साढ़े बाईस इंच रखनी है।'],
    ['मीरा','कस्टमर का नाम है मीरा। कमर36लंबाई४० चेस्ट38 शोल्डर17 स्लीव की लेंथ 22.5'],
    ['नरेश','ग्राहक का नाम नरेश है, कुर्ते की लंबाई 40, छाती 38, कमर 36, कंधे की चौड़ाई 17 और बाजू 22.5'],
    ['Ravi','New kurta for Ravi. The chest is thirty eight, his sleeve length is twenty two and a half and the shoulder width is seventeen. His length should be 40, and the waist should be 36.'],
    ['Asha','New kurta for Asha. Sleeve twenty two and a half chest 38 shoulders are 17 waist 36 length 40'],
    ['अनुराग','नया कुर्ता अनुराग, चेस्ट थर्टी एट, लेंथ फॉर्टी, स्लीव लेंथ ट्वेंटी टू पॉइंट फाइव, शोल्डर सेवेंटीन कमर थर्टी सिक्स'],
    ['Meera','customer ka naam Meera hai, uski chest 38 hai, waist 36 hai, kandha 17 hai, lambai 40 hai aur sleeve 22.5 hai'],
  ]) {
    const s=fresh(phrase);
    assert.equal(s.draft?.customer,name,phrase);
    assert.deepEqual(s.draft.measurements,sizes);
    assert.equal(s.lastTranscript,phrase);
    assert.equal(s.orders.length,0);
  }
});

test('compound field mentions retain exact normalized spans in both reading modes',()=>{
  const phrase='  चेस्ट38\t  स्लीव की LENGTH २२.२५, कमर ३६ due tomorrow ';
  const mentions=measurementMentions(phrase);
  assert.deepEqual(mentions.map(m=>m.key),['chest','sleeve','waist','dueDate']);
  for(const m of mentions) assert.equal(normalize(phrase).slice(m.index,m.end),m.label);
  assert.equal(measurementKey('sleeve की लंबाई'),'sleeve');
  assert.equal(parseInspection('स्लीव की length 22.25','sleeve').value,22.25);
  assert.ok(parseInspection('स्लीव की length 22.25','length').error);
});

test('all value-first lists map by label without guessing a column order',()=>{
  for(const p of ['40 लंबाई 38 सीना 36 कमर 17 कंधा साढ़े बाईस बाजू',
    '22.5 sleeve length, 17 shoulder, 40 length, 36 waist and 38 chest']) {
    assert.deepEqual(fresh(p).draft?.measurements,sizes,p);
  }
  for (const p of ['40 38 36 17 22.5','40 length 38 chest 36','40 length 38 waist chest','length 40 38 chest','40 length 38 length','40 cm length','40 or 41 length']) {
    assert.equal(fresh(p).draft,null,p);
  }
});

test('the same label after a correction cue replaces an earlier value only once',()=>{
  const repeat=say(seedDemoState(),'repeat order one');
  for(const p of ['Sleeve half an inch shorter, sorry, sleeve quarter inch shorter',
    'आस्तीन 22, नहीं स्लीव सवा बाईस', 'Sleeve 22, actually sleeve 22.25']) {
    const s=say(repeat,p);
    assert.deepEqual(s.draft.measurements,{...sizes,sleeve:22.25},p);
    assert.deepEqual(say(s,'undo').draft,repeat.draft);
  }
  for(const p of ['chest 39 or chest 40','chest 39 chest 40','waist 37, no, chest 39','sleeve 22, sorry, sleeve','sleeve 22 actually sleeve 22.25 or 23']) {
    assert.deepEqual(say(repeat,p).draft,repeat.draft,p);
  }
});

test('an unsupported field must never leak into a customer name or into kurta length',()=>{
  for(const p of ['new kurta for Ravi cuff length 22','new kurta for Ravi collar length 18',
    'नाम रवि है हाथ की लंबाई 22, सीना 38','नया कुर्ता मीरा पैंट की लंबाई 39',
    'new kurta for Ravi arm length 22','new kurta for Ravi half chest 18','new kurta for Ravi neck sixteen',
    'new kurta for Ravi chest 38, collar 15','new kurta for Ravi shoulders 17, sleeves are 22.5 cm']) {
    assert.equal(fresh(p).draft,null,p);
  }
  const saved=say(seedDemoState(),'show Ravi');
  assert.equal(say(saved,'ग्राहक का नाम मीरा है, लंबाई 40').draft,null);
});

