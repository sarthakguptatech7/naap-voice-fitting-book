import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState, processCommand} from '../public/core.mjs';
import {
  keys, startCheck, checkTurn, compare, latest, summary, makeCheck, readCheck,
  seedPracticeBook, exampleCheck, observationText, inches, codeFor, verifyReturn
} from '../public/check.mjs';

const now='2026-12-13T03:00:00.000Z';
const newFit='new kurta for Aarav, length 40 chest 38 waist 36 shoulder 17 sleeve 22.5';
const order=(book,...texts)=>texts.reduce((s,t)=>processCommand(s,t,{source:'voice',now}),book);
const first=(basis='finished')=>order(createInitialState(),newFit,'basis '+basis,'note Purple buttons','due tomorrow','review','confirm');
function repeat(book=first(),...changes) {
  return order(book,'repeat order one',...changes,'review','confirm');
}
const send=(book,index=-1)=>makeCheck(book.orders.at(index),book.orders);
const demo=exampleCheck();
const open=()=>startCheck(demo);
// Simulate recognized transcript events. These tests never access a microphone.
const voice=(s,...texts)=>texts.reduce((a,t)=>checkTurn(a,t,'voice'),s);
const result=(s,...texts)=>voice(s,...texts,'confirm');
const decoded=token=>JSON.parse(Buffer.from(token.split('.')[0],'base64url').toString());
const payload=[1,1,['N003',1,160,152,144,68,89],['N001',1,0,0,0,0,90]];
const zeros=[0,0,0,0,0];

// Recompute checksums on malformed fixtures to exercise structural validation
// independently of the copy-error check. No receipt is an authenticated proof.
function fixture(text) {
  const data=Buffer.from(text).toString('base64url');
  let sum=0x811c9dc5;
  for (const b of Buffer.from(data)) sum=Math.imul(sum^b,0x01000193);
  return data+'.'+(sum>>>0).toString(36);
}
const tokenFor=data=>fixture(JSON.stringify(data));
const receiptFor=data=>'NP1-'+tokenFor(data);

test('the example is a real confirmed repeat of fictional N001 with a changed sleeve first',()=>{
  const book=repeat(seedPracticeBook(now),'sleeve 22.25');
  assert.equal(book.lastIntent,'confirm');
  assert.equal(book.orders[0].measurements.sleeve,22.5);
  assert.equal(book.orders[2].measurements.sleeve,22.25);
  assert.deepEqual(makeCheck(book.orders[2],book.orders,true),demo);
  assert.equal(makeCheck(book.orders[0],book.orders).practice,true);
  assert.equal(demo.practice,true);
  assert.deepEqual(demo.fields,['sleeve','length','chest','waist','shoulder']);
  assert.deepEqual(decoded(demo.token),payload);
  assert.equal(demo.token,tokenFor(payload));
  assert.deepEqual(readCheck(demo.token),demo);
});

test('a private fitting sends only the target numbers, identifiers and changed source numbers',()=>{
  const book=order(repeat(first(),'chest 38.5','sleeve 22.25'),
    'edit order two','note Golden buttons','due tomorrow','review','confirm');
  const before=structuredClone(book);
  const check=send(book);
  assert.equal(book.orders[1].notes,'Golden buttons');
  assert.ok(book.orders[1].dueDate);
  assert.equal(check.practice,false);
  assert.deepEqual(decoded(check.token),[1,0,['N002',2,160,154,144,68,89],null]);
  assert.doesNotMatch(JSON.stringify(check),/Aarav|Purple|Golden|2026-|buttons|N001/);
  assert.deepEqual(book,before);
});

test('an altered repeat checks each changed field before unaffected fields',()=>{
  const book=repeat(first(),'chest 38.5','sleeve 22.25');
  const check=send(book);
  assert.deepEqual(decoded(check.token),[1,0,['N002',1,160,154,144,68,89],['N001',1,0,152,0,0,90]]);
  assert.deepEqual(check.fields,['chest','sleeve','length','waist','shoulder']);
  const state=voice(startCheck(check),'सीना अड़तीस','पक्का','अगला नाप','22 1/4','confirm');
  assert.equal(latest(state,'chest').echo,true);
  assert.equal(latest(state,'sleeve').match,true);
  assert.deepEqual(summary(state).observations.map(r=>r.key),['chest','sleeve']);
  assert.equal(summary(state).differences,1);
  assert.equal(summary(state).missing,3);
});

test('source values stay pinned when a different order changes, and revisions use the immediately preceding version',()=>{
  const copied=repeat(first(),'sleeve 22.25');
  const other=order(copied,'edit order one','sleeve 23','review','confirm');
  assert.equal(send(other).token,send(copied).token);
  const changed=order(other,'edit order two','sleeve 22','review','confirm');
  const check=send(changed);
  assert.equal(check.target.version,2);
  assert.deepEqual(check.source,{id:'N002',version:1,values:[0,0,0,0,89]});
  assert.equal(compare(check,'sleeve',89).echo,true);
  assert.equal(compare(check,'sleeve',90).echo,false);
});

test('a body-only, unspecified or unsaved target cannot be sent as a finished garment',()=>{
  const body=first('body');
  assert.throws(()=>send(body),/basis/);
  assert.throws(()=>send(repeat(body,'sleeve 22.25')),/basis/);
  const unspecified=order(createInitialState(),newFit,'review','confirm');
  assert.throws(()=>send(unspecified),/basis/);
  const draft=order(first(),'repeat order one','sleeve 22.25','review');
  assert.throws(()=>makeCheck(draft.draft,draft.orders));
  const book=first(), saved=book.orders[0];
  assert.throws(()=>makeCheck({...saved,versions:[]},book.orders),/unsaved/);
  assert.throws(()=>makeCheck({...saved,garment:'shirt'},book.orders),/unsaved/);
});

test('switching a real repeat from body to garment omits the non-comparable source',()=>{
  const book=repeat(first('body'),'basis finished','sleeve 22.25');
  const check=send(book);
  assert.equal(check.source,null);
  assert.deepEqual(check.fields,keys);
  assert.equal(compare(check,'sleeve',90).echo,false);
  assert.equal(send(repeat(first())).source,null);
});

test('missing and inconsistent source records cannot generate an apparent old-number hit',()=>{
  const book=repeat(first(),'sleeve 22.25');
  assert.equal(makeCheck(book.orders[1],book.orders.slice(1)).source,null);
  book.orders[1].copiedFrom.measurements.sleeve=25;
  assert.equal(send(book).source,null);
});

test('a replaced version, modified measurement or inconsistent final snapshot cannot be shared',()=>{
  const original=first();
  const changed=order(original,'edit order one','sleeve 23','review','confirm');
  assert.throws(()=>makeCheck(original.orders[0],changed.orders),/stale/);
  assert.throws(()=>makeCheck(original.orders[0],[]),/stale/);
  for (const mutate of [
    o=>{o.measurements.length=42;},
    o=>{o.versions[0].measurements.chest=39;},
    o=>{o.versions[0].basis='body';}
  ]) {
    const book=first();
    mutate(book.orders[0]);
    assert.throws(()=>send(book),/stale/);
  }
});

test('quarter inches compare exactly and report the correct sign, language and source match',()=>{
  const previous=compare(demo,'sleeve',90);
  assert.deepEqual(previous,{key:'sleeve',q:90,goal:89,difference:1,old:90,echo:true,match:false});
  assert.match(observationText(previous),/Sleeve.*22½″.*22¼″.*\+¼″/);
  assert.match(observationText(compare(demo,'sleeve',88),true),/आस्तीन.*22″.*22¼″.*−¼″/u);
  assert.match(observationText(compare(demo,'sleeve',89),true),/बराबर/u);
  assert.equal(compare(demo,'length',160).echo,false);
  assert.equal(compare(demo,'sleeve',91).echo,false);
  assert.equal(inches(3),'¾″');
  assert.throws(()=>compare(demo,'collar',91));
  for (const q of [-1,0,3,4.5,'89',NaN,Infinity,401]) assert.throws(()=>compare(demo,'sleeve',q));
  for (const q of [4,400]) assert.equal(compare(demo,'sleeve',q).q,q);
});

test('Hindi, Hinglish and English transcript variants preserve the exact quarter inch',()=>{
  for (const phrase of [
    'the actual sleeve measures twenty-two and a quarter inches.',
    'sleeve 22 1/4 inches','22¼','22 and 1/4 inches','22 point 2 5',
    'twenty two point two five','आस्तीन सवा बाईस इंच','आस्तीन २२.२५ इंच',
    'आस्तीन की लंबाई सवा बाईस इंच है।','बाईस और एक चौथाई इंच','aasteen sawa baais inch'
  ]) {
    const review=voice(open(),phrase);
    assert.equal(review.event,'review',phrase);
    assert.deepEqual(review.pending,{q:89,mode:'voice'});
    assert.equal(review.seen.length,0);
    assert.equal(voice(review,'पुष्टि करें।').seen[0].match,true);
  }
});

test('unclear, relative, wrong-field, unsupported and compound readings cancel confirmation',()=>{
  const waiting=voice(open(),'22½');
  for (const phrase of [
    '', ' ', 'x'.repeat(251), 'got it','yes','save','no','repeat order one',
    '22 or 23','बाईस या तेईस','22 and two','22,25','22 25','22 1/3',
    'half shorter','आधा इंच कम','add one','22 and confirm','22 1/4 save',
    'minus 22','-22','+22','0','100.25','22.2','21 cm','22 mm','1/4',
    'chest 38','कमर छत्तीस','chest 38 sleeve 22','sleeve 22 sleeve 22.25',
    'left sleeve 22','sleeve 20 no 22','due tomorrow','पक्का २२'
  ]) {
    const rejected=voice(waiting,phrase);
    assert.equal(rejected.event,'invalid',phrase);
    assert.equal(rejected.pending,null,phrase);
    assert.equal(voice(rejected,'confirm').event,'need');
    assert.equal(voice(rejected,'confirm').seen.length,0);
  }
  assert.equal(waiting.pending.q,90);
});

test('reading, review, cancellation and repeated confirmation do not accidentally save a value',()=>{
  const base=open();
  assert.equal(voice(base,'confirm').event,'need');
  const waiting=voice(base,'22½');
  for (const cmd of ['again','redo','cancel','दोबारा नापो','फिर से']) {
    const redo=voice(waiting,cmd);
    assert.equal(redo.event,'again');
    assert.equal(redo.pending,null);
    assert.equal(voice(redo,'confirm').seen.length,0);
  }
  const revised=voice(waiting,'आस्तीन सवा बाईस इंच','पक्का करो','पक्का करो');
  assert.equal(revised.event,'need');
  assert.deepEqual(revised.seen.map(r=>r.q),[89]);
  assert.equal(base.seen.length,0);
  assert.equal(base.pending,null);
});

test('changing fields requires resolving a pending reading, and a different confirmation path does not relabel its input',()=>{
  const state=voice(open(),'साढ़े बाईस');
  for (const cmd of ['next','measure length','जाँचें सीना','shoulder']) {
    const blocked=voice(state,cmd);
    assert.equal(blocked.event,'pending');
    assert.equal(blocked.key,'sleeve');
    assert.deepEqual(blocked.pending,state.pending);
  }
  const saved=checkTurn(state,'confirm','button');
  assert.equal(saved.seen[0].mode,'voice');
  const next=checkTurn(saved,'next','button');
  const accepted=voice(checkTurn(next,'40'),'confirm reading');
  assert.deepEqual(accepted.counts,{voice:2,text:1,button:2});
  assert.equal(latest(accepted,'length').mode,'text');
});

test('navigation offers remaining fields and each bilingual field name selects the right tape position',()=>{
  for (const [name,key] of [
    ['measure length','length'],['check chest','chest'],['कमर','waist'],
    ['जांचें कंधा','shoulder'],['जाँचें बाजू','sleeve'],['kandha','shoulder'],
    ['सीना','chest'],['लम्बाई','length'],['आस्तीन','sleeve']
  ]) assert.equal(voice(open(),name).key,key);
  assert.equal(voice(open(),'next').key,'length');
  const skipped=voice(open(),'next','40','confirm','अगला');
  assert.equal(skipped.key,'sleeve');
});

test('all five latest confirmed values are necessary to match, with a separate count of differences and missing fields',()=>{
  const partial=voice(open(),'22.5','confirm','next','40','confirm','next','सीना अड़तीस','पक्का',
    'अगला नाप','कमर छत्तीस','पुष्टि','आगे');
  assert.equal(partial.key,'shoulder');
  assert.equal(summary(partial).missing,1);
  assert.equal(summary(partial).differences,1);
  assert.equal(summary(partial).all,false);
  const five=voice(partial,'कंधा सत्रह','पक्का');
  assert.equal(summary(five).missing,0);
  assert.equal(summary(five).all,false);
  assert.equal(voice(five,'next').event,'end');
  const fixed=voice(five,'sleeve','22.25','confirm');
  assert.equal(summary(fixed).all,true);
  assert.equal(summary(fixed).differences,0);
  assert.equal(summary(fixed).observations.length,5);
  assert.equal(fixed.seen.length,6);
  assert.equal(fixed.seen[0].echo,true);
  assert.equal(latest(fixed,'sleeve').match,true);
  const pending=voice(fixed,'22.5');
  assert.equal(summary(pending).all,false);
  assert.equal(summary(voice(pending,'confirm')).all,false);
  assert.equal(summary(verifyReturn(demo,codeFor(fixed))).all,true);
});

test('return code excludes transcript, customer and notes, and cannot be created mid-review or before the first result',()=>{
  const check=send(repeat(first(),'sleeve 22.25'));
  const start=startCheck(check);
  assert.throws(()=>codeFor(start));
  assert.throws(()=>codeFor(voice(start,'22.25')));
  const saved=result(start,'the actual sleeve is 22.25');
  assert.throws(()=>codeFor(voice(saved,'22.5')));
  const code=codeFor(saved);
  assert.ok(code.startsWith('NP1-'));
  assert.deepEqual(decoded(code.slice(4)),['N002',1,check.stamp,[0,0,0,0,89],zeros]);
  const verified=verifyReturn(check,'  '+code+'\n');
  assert.equal(verified.event,'returned');
  assert.equal(verified.last,'');
  assert.equal(summary(verified).missing,4);
  assert.equal(summary(verified).all,false);
  assert.equal(codeFor(verified),code);
});

test('receipts preserve first and latest values per field while excluding intermediate readings',()=>{
  const state=voice(open(),'22.5','confirm','22.75','confirm','22.25','confirm',
    'chest','38.5','confirm','38','confirm','waist','36','confirm');
  const code=codeFor(state);
  assert.deepEqual(decoded(code.slice(4)),['N003',1,demo.stamp,[0,152,144,0,89],[0,154,0,0,90]]);
  const receipt=verifyReturn(demo,code);
  assert.equal(receipt.seen.length,5);
  assert.equal(receipt.seen.find(r=>r.key==='sleeve').echo,true);
  assert.equal(latest(receipt,'sleeve').q,89);
  assert.equal(latest(receipt,'chest').q,152);
  assert.equal(summary(receipt).differences,0);
  assert.equal(summary(receipt).missing,2);
  assert.equal(summary(receipt).all,false);
  assert.equal(codeFor(receipt),code);
});

test('identical first and latest readings collapse to a single value and preserve a mismatch',()=>{
  const state=voice(open(),'22.5','confirm','22.25','confirm','22.5','confirm');
  const receipt=verifyReturn(demo,codeFor(state));
  assert.equal(receipt.seen.length,1);
  assert.equal(summary(receipt).differences,1);
  assert.equal(latest(receipt,'sleeve').echo,true);
});

test('verification distinguishes the wrong job, outdated version and inconsistent snapshot, including practice mode',()=>{
  const book=repeat(first(),'sleeve 22.25');
  const check=send(book);
  const code=codeFor(result(startCheck(check),'22.25'));
  assert.throws(()=>verifyReturn(send(book,0),code),/wrong/);
  const edited=order(book,'edit order two','sleeve 22','review','confirm');
  assert.throws(()=>verifyReturn(send(edited),code),/stale/);
  const other=repeat(first(),'sleeve 22');
  assert.throws(()=>verifyReturn(send(other),code),/different/);
  assert.throws(()=>verifyReturn(makeCheck(book.orders[1],book.orders,true),code),/different/);
  assert.equal(summary(verifyReturn(check,code)).missing,4);
});

test('malformed tokens, copy errors and noncanonical JSON fail before a comparison',()=>{
  for (const token of [null,'','a'.repeat(246),demo.token+'0',demo.token.slice(1),demo.token+'.',
    demo.token.replace('.','='),demo.token+' ',fixture('not JSON'),fixture('{}'),
    fixture(' '+JSON.stringify(payload)),fixture(JSON.stringify(payload).replace('160','160.0'))
  ]) assert.throws(()=>readCheck(token),String(token));
});

test('a correct checksum cannot excuse invalid IDs, versions, quarter counts or unsupported schemas',()=>{
  const [format,practice,target,source]=payload;
  const bad=[
    [],[2,practice,target,source],[format,true,target,source],[format,2,target,source],
    [...payload,1],[format,practice,null,source],[format,practice,target.slice(1),source],
    [format,practice,target,{}]
  ];
  for (const [index,values] of [[0,['N000','N01','N0001','N1000000000','n003',3,null]],
    [1,[0,-1,0.5,100000000,'1']],[2,[0,3,4.5,401,null,'160']]]) {
    for (const v of values) {
      const item=[...target];
      item[index]=v;
      bad.push([format,practice,item,source]);
    }
  }
  for (const data of bad) assert.throws(()=>readCheck(tokenFor(data)),JSON.stringify(data));
});

test('the source must be a changed subset of a repeat or the preceding version of this job',()=>{
  const [format,practice,target,source]=payload;
  const old=source.slice(2);
  for (const [goal,base] of [
    [target,['N001',1,...zeros]], [target,['N001',1,0,0,0,0,89]],
    [target,['N001',1,160,0,0,0,90]], [target,['N003',1,...old]],
    [target,['N001',1,0,0,0,0,3]], [['N003',2,...target.slice(2)],source],
    [['N003',3,...target.slice(2)],['N003',1,...old]]
  ]) assert.throws(()=>readCheck(tokenFor([format,practice,goal,base])));
});

test('invalid return fields and inconsistent revision history fail even with a fresh checksum',()=>{
  const code=codeFor(result(open(),'22.5'));
  const a=decoded(code.slice(4));
  assert.equal(receiptFor(a),code);
  for (const invalid of [demo.token,'NP2-'+code.slice(4),code+'.',code.slice(0,-1),'NP1-']) {
    assert.throws(()=>verifyReturn(demo,invalid));
  }
  for (const [vals,prior] of [
    [zeros,zeros], [a[3],a[3]], [a[3],[160,0,0,0,0]], [null,zeros],
    [a[3],zeros.slice(1)], [a[3],[0,0,0,0,'89']], [[0,0,0,0,90.5],zeros],
    [[0,0,0,0,401],zeros], [[0,0,0,0,3],zeros], [a[3],[0,0,0,0,401]]
  ]) {
    const invalid=receiptFor([...a.slice(0,3),vals,prior]);
    assert.throws(()=>verifyReturn(demo,invalid));
  }
});

// Deterministic arithmetic coverage. These are synthetic comparisons, never
// counts of successful microphone events, unique people or measured garments.
test('every pair of valid tape and target values is compared exactly on every field',()=>{
  let pairs=0;
  for(const [i,k] of keys.entries()){
    const check={target:{values:[160,152,144,68,90]},source:{values:[0,0,0,0,0]}};
    for(let target=4;target<=400;target++){
      check.target.values[i]=target;
      const prior=target===400?399:target+1;
      check.source.values[i]=prior;
      for(let reading=4;reading<=400;reading++){
        const r=compare(check,k,reading);
        assert.equal(r.match,reading/4===target/4);
        assert.equal(r.difference/4,reading/4-target/4);
        assert.equal(r.echo,reading/4===prior/4);
        pairs++;
      }
    }
  }
  assert.equal(pairs,788045);
});

test('all 1,985 decimal field readings survive the English measurement parser',async()=>{
  const {parseInspection}=await import('../public/core.mjs');
  for(const k of keys)for(let q=4;q<=400;q++){
    assert.equal(parseInspection(k+' '+(q/4),k).value,q/4);
  }
});
