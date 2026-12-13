import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GARMENTS, fieldsFor, maxInches } from '../public/garments.mjs';
import { makeCheck, readCheck, startCheck, checkTurn, summary, observationText, codeFor, verifyReturn, compare } from '../public/check.mjs';
import { qrPath } from '../public/qr.mjs';

const url='https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?check=1&lang=hi#';
const turn=(s,...texts)=>texts.reduce((next,t)=>checkTurn(next,t,'voice'),s);
const ticket=o=>makeCheck(o,[o]);
function saved(garment, values={}, v=1) {
  const measurements=Object.fromEntries(fieldsFor(garment).map(({key},i)=>[key,values[key]??(30+i/4)]));
  const latest={garment,measurements,customer:'Fictional customer',notes:'Hidden note',version:v,basis:'finished'};
  return {id:'N001',...latest,versions:[structuredClone(latest)]};
}
function repack(token,change) {
  const data=JSON.parse(Buffer.from(token.split('.')[0],'base64url').toString());
  change(data);
  const str=Buffer.from(JSON.stringify(data)).toString('base64url');
  let hash=2166136261;
  for(const b of Buffer.from(str))hash=Math.imul(hash^b,16777619);
  return str+'.'+(hash>>>0).toString(36);
}

test('every garment hands off only its own dimensions, with a guided check and a verified return',()=>{
  for(const {key:garment} of GARMENTS){
    const fields=fieldsFor(garment);
    const order=saved(garment);
    const check=ticket(order);
    assert.equal(check.garment,garment);
    assert.deepEqual(readCheck(check.token),check);
    assert.deepEqual(check.fields,fields.map(f=>f.key));
    assert.doesNotMatch(JSON.stringify(check),/Fictional|Hidden/);
    let state=startCheck(check);
    for(const [i,field] of fields.entries()){
      assert.equal(state.key,field.key);
      assert.equal(summary(state).missing,fields.length-i);
      assert.equal(summary(state).all,false);
      const reading=String(order.measurements[field.key]);
      state=turn(state,reading,'confirm');
      assert.equal(state.event,'compared',garment+' '+field.key);
      const result=state.seen.at(-1);
      assert.equal(result.match,true);
      for(const hi of [false,true]) assert.ok(observationText(result,hi,garment).includes(hi?field.hi:field.label));
      state=turn(state,'next');
    }
    assert.equal(state.event,'end');
    assert.equal(summary(state).all,true);
    const receipt=verifyReturn(check,codeFor(state));
    assert.equal(summary(receipt).all,true);
    assert.deepEqual(summary(receipt).observations.map(r=>r.key),check.fields);
  }
});

test('long fabric readings survive Hindi navigation, partial handoff and a recheck in quarter inches',()=>{
  const check=ticket(saved('sari',{length:216.5}));
  let state=turn(startCheck(check),'लंबाई','216.25','पक्का');
  assert.equal(state.key,'length');
  assert.equal(state.seen[0].difference,-1);
  assert.equal(summary(state).missing,check.fields.length-1);
  state=turn(state,'216.5','confirm');
  const receipt=verifyReturn(check,codeFor(state));
  assert.equal(receipt.seen.length,2);
  assert.equal(summary(receipt).differences,0);
  assert.equal(summary(receipt).all,false);
  assert.throws(()=>compare(check,'length',1601));
  assert.throws(()=>compare(check,'sleeve',88));
  assert.equal(turn(startCheck(check),'sleeve').event,'invalid');
  assert.equal(turn(startCheck(check),'sleeve 22').event,'invalid');
});

test('a changed field goes first even when its position is last in the return code',()=>{
  const keys=fieldsFor('jeans').map(f=>f.key);
  const last=keys.at(-1);
  const old=saved('jeans',{[last]:16});
  const order=saved('jeans',{[last]:16.5},2);
  order.versions.unshift(old.versions[0]);
  const check=ticket(order);
  assert.equal(check.fields[0],last);
  const state=turn(startCheck(check),'16','confirm','16.5','confirm');
  const receipt=verifyReturn(check,codeFor(state));
  assert.equal(receipt.seen[0].key,last);
  assert.equal(receipt.seen[0].echo,true);
  assert.equal(receipt.seen[1].match,true);
  assert.equal(summary(receipt).missing,keys.length-1);
});

test('wrong garment, unsupported template, altered layout and malformed values fail closed',()=>{
  const check=ticket(saved('jeans'));
  const state=turn(startCheck(check),'30','confirm');
  const code=codeFor(state);
  assert.throws(()=>verifyReturn(ticket(saved('pants')),code),/different/);
  for(const change of [
    data=>{data[4]='kurta';},data=>{data[4]='unknown';},data=>{data[4]=['jeans'];},
    data=>{data[4]='constructor';},data=>{data[5]='not-the-schema';},
    data=>{data[2].pop();},data=>{data[2][2]=401;},data=>{data.push(0);}
  ]) assert.throws(()=>readCheck(repack(check.token,change)));
  for(const change of [data=>{data[3].pop();},data=>{data[4].push(0);},data=>{data[3][0]=401;}])
    assert.throws(()=>verifyReturn(check,'NP1-'+repack(code.slice(4),change)));
  const order=saved('jeans');
  order.versions[0].garment='pants';
  assert.throws(()=>ticket(order));
});

test('even the largest permitted handoffs support local QR encoding at the published domain',()=>{
  for(const {key} of GARMENTS){
    const values=delta=>Object.fromEntries(fieldsFor(key).map(f=>[f.key,maxInches(key,f.key)-delta]));
    const order=saved(key,values(0),99999999);
    order.id='N999999999';
    order.versions.unshift(saved(key,values(.25),99999998).versions[0]);
    const check=ticket(order);
    assert.doesNotThrow(()=>qrPath(url+check.token),key);
  }
});

test('every displayed field in either language can move the tape guide and accept a named reading',()=>{
  for(const {key} of GARMENTS){
    const check=ticket(saved(key));
    for(const {key:field,label,hi} of fieldsFor(key)){
      for(const name of [label,hi]){
        const selected=turn(startCheck(check),name);
        assert.equal(selected.key,field,key+' '+name);
        assert.equal(selected.event,'start',key+' '+name);
        assert.equal(turn(selected,name+' 22').pending?.q,88,key+' '+name);
      }
      assert.equal(checkTurn(startCheck(check),field,'button').key,field,key+' '+field);
    }
  }
});
