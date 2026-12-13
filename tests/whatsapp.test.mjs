import test from 'node:test';
import assert from 'node:assert/strict';
import { changeMobile, createInitialState, processCommand } from '../public/core.mjs';
import { shareText } from '../public/slip.mjs';
import {sender, newRecipient, slipMessage, manualLink, bridgeRequest, pairTab, forgetTab} from '../public/whatsapp.mjs';

const token = 'a'.repeat(43);
const recipient = '12025550124';
const run = (state, input) => processCommand(state, input, {source:'controls'});
const draft = changeMobile(run(createInitialState(), 'new kurta for Ravi length 40 chest 38 waist 36 shoulder 17 sleeve 23'),recipient);
const reviewed = run(run(run(draft, 'note Blue & white'), 'due tomorrow'),'confirm');
const saved = run(reviewed, 'confirm');
const order = saved.orders[0];

test('send only when a real first version is written from a reviewed draft with the same number', () => {
  assert.equal(newRecipient(reviewed, saved, true, false),order);
  for (const args of [
    [draft,reviewed,true,false],[reviewed,saved,false,false],[reviewed,saved,true,true],
    [saved,saved,true,false],[draft,saved,true,false],[{...reviewed,draft:{...reviewed.draft,mobile:''}},saved,true,false],
    [reviewed,{...saved,orders:[{...order,demo:true}]},true,false],
    [reviewed,{...saved,orders:[{...order,version:2}]},true,false],
    [reviewed,{...saved,orders:[{...order,mobile:'12025550125'}]},true,false],
    [{...reviewed,draft:{...reviewed.draft,orderId:order.id}},saved,true,false]
  ]) assert.equal(newRecipient(...args),null);
});

test('WhatsApp and manual share use the same confirmed Hindi or English slip with a bold header', () => {
  for(const lang of ['hi','en']) {
    const formatted = slipMessage(order,lang);
    assert.equal(formatted.replace(/^\*(.+?)\*\n/,'$1\n'),shareText(order,lang));
    assert.ok(formatted.includes('Blue & white'));
    assert.ok(!formatted.includes(recipient));
    const link=new URL(manualLink(order,lang));
    assert.equal(link.origin,'https://wa.me');
    assert.equal(link.pathname,'/'+recipient);
    assert.equal(link.searchParams.get('text'),formatted);
  }
  assert.throws(()=>manualLink({...order,demo:true},'en'));
  assert.throws(()=>manualLink({...order,mobile:'not valid'},'en'));
});

function storage() {
  const m = new Map();
  return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),m};
}

test('pairing fragment is scrubbed, only retained in this tab and can be revoked', () => {
  const location = {hash:'#wa-link='+token,pathname:'/',search:''};
  const page = {location,history:{replaceState(a,b,url){assert.equal(url,'/');location.hash='';}},sessionStorage:storage()};
  assert.equal(pairTab(page),token);
  assert.equal(location.hash,'');
  assert.equal(pairTab(page),token);
  forgetTab(page);
  assert.equal(pairTab(page),'');
  page.location.hash='#wa-link=invalid';
  assert.equal(pairTab(page),'');
  assert.equal(page.location.hash,'');
});

test('one request per order, including concurrent clicks, reloads and missing responses', async () => {
  for (const outcome of ['sent','unknown','failed']) {
    const db=storage();
    let count=0;
    const request=async(url,opts)=>{
      count++;
      assert.equal(url,'http://127.0.0.1:39741/send');
      assert.equal(opts.headers['X-Naap-Token'],token);
      assert.equal(opts.redirect,'error');
      const body=JSON.parse(opts.body);
      assert.match(body.id,/^[a-f0-9]{64}$/);
      assert.equal(body.mobile,recipient);
      assert.equal(body.text,slipMessage(order,'en'));
      if (outcome==='unknown') throw Error('link closed');
      return Response.json({status:outcome},{status:outcome==='failed'?422:200});
    };
    const client=sender(db,request);
    const sending=client.send(token,order,'en');
    assert.equal(await client.send(token,order,'en'),'sending');
    assert.equal(await sending,outcome);
    assert.equal(await sender(db,request).send(token,order,'en'),outcome);
    assert.equal(count,1);
    assert.ok(!JSON.stringify([...db.m]).includes(recipient));
  }
});
test('unpaired tabs, failed storage and practice do not post', async () => {
  let count=0;
  const request=()=>{count++;throw Error('unexpected network');};
  assert.equal(await bridgeRequest('','status',{},request),'offline');
  assert.equal(await sender(storage(),request).send('',order,'en'),'failed');
  assert.equal(await sender(storage(),request).send(token,{...order,demo:true},'en'),'failed');
  assert.equal(await sender(null,request).send(token,order,'en'),'failed');
  assert.equal(count,0);
});
