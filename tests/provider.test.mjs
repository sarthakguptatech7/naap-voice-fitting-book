import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechProvider } from '../public/provider.mjs';

function fixture(t) {
  const nodes = new Map();
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, {
      options:[{},{},{}], querySelector:key=>element(id+' '+key),
      before() {}, focus() {}
    });
    return nodes.get(id);
  };
  const values = new Map();
  function set(key, value) {
    const old = Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(() => old ? Object.defineProperty(globalThis,key,old) : delete globalThis[key]);
  }
  set('document',{getElementById:element,createElement:element});
  set('window',{webkitSpeechRecognition:class {}});
  set('sessionStorage',{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)});
  set('navigator',{mediaDevices:{getUserMedia(){}}});
  set('AudioContext',class {});
  set('fetch',async()=>({status:200,json:async()=>({sarvam:true,elevenlabs:true})}));
  const view = {button:{},label:{},hint:{},message:{}};
  const p = speechProvider({
    words:en=>en, onReady:()=>p.render(false), onChange:()=>p.close(), onEnd:()=>p.close()
  });
  t.after(()=>p.close());
  const paint=status=>p.paint({active:status!=='idle',status,...view});
  return {p,view,paint,element};
}

test('tap mode only enables send for a live utterance and survives an automatic restart', async t => {
  const {p,view,paint,element}=fixture(t);
  await p.probe();
  assert.equal(p.cloud,true);
  const mode=element('provider-controls #send-options select');
  mode.value='tap';
  mode.onchange();
  paint('idle');
  assert.match(view.hint.textContent, /tap Send now/);
  paint('starting');
  const a=p.create();
  assert.equal(a.manual,true);
  paint('listening');
  assert.equal(view.button.disabled,true);
  a.onlevel(.6);
  assert.equal(element('div progress').value,.6);
  a.onvoicechange(true);
  assert.equal(p.canSend,true);
  assert.equal(view.label.textContent,'Send now');
  assert.equal(view.button.disabled,false);
  paint('transcribing');
  assert.match(view.label.textContent,/Transcribing/);
  assert.equal(p.canSend,false);
  assert.equal(view.button.disabled,true);
  paint('speaking');
  assert.equal(view.label.textContent,'Skip readback');
  paint('starting');
  const b=p.create();
  paint('listening');
  a.onvoicechange(true);
  assert.equal(p.canSend,false);
  b.onvoicechange(true);
  assert.equal(p.canSend,true);
  element('div button').onclick();
  paint('idle');
  assert.equal(p.canSend,false);
  assert.equal(element('div').hidden,true);
  assert.equal(mode.disabled,false);
});

test('a delayed capability check never replaces an active browser microphone', async t => {
  const {p,element}=fixture(t);
  const loading=p.probe();
  p.create();
  await loading;
  assert.equal(p.checking,false);
  assert.equal(p.id,'browser');
  assert.equal(element('provider-controls #send-options').hidden,true);
});

test('every engine is selectable and both cloud engines share the recorder and tap mode',async t=>{
  const {p,element,paint,view}=fixture(t);
  await p.probe();
  const menu=element('provider-controls select');
  assert.equal(p.id,'sarvam');
  assert.deepEqual(menu.options.map(o=>o.textContent),['Browser','Sarvam','ElevenLabs']);
  menu.value='elevenlabs';menu.onchange();
  p.render(false);
  assert.equal(p.canCompare,true);
  assert.equal(p.id,'elevenlabs');
  assert.match(element('provider-controls p').textContent,/ElevenLabs/);
  const mode=element('provider-controls #send-options select');
  mode.value='tap';mode.onchange();
  const a=p.create();
  assert.equal(a.manual,true);assert.equal(a.provider,'elevenlabs');
  paint('listening');a.onvoicechange(true);
  assert.equal(view.label.textContent,'Send now');
  menu.value='browser';menu.onchange();p.render(false);
  assert.equal(p.cloud,false);assert.equal(p.canCompare,false);
  assert.equal(element('provider-controls #send-options').hidden,true);
  assert.equal(p.canSend,false);
});
