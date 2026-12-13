import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState,changeMobile} from '../public/core.mjs';
import {fitAttempt,requestFit} from '../public/interpret.mjs';
import {fitApi} from '../interpret-api.mjs';
const context={source:'voice',now:new Date('2026-12-13T06:00:00Z')};
const attempt=(s,text)=>fitAttempt(s,text,null,context);
const start=attempt(createInitialState(),'New Kurta for Ravi, chest thirty eight, waist thirty six, shoulder seventeen, sleeve twenty three.').result;
const first={chest:38,waist:36,shoulder:17,sleeve:23};
const answer=(field='length',inches=10)=>({customer:'',fields:[{field,inches}]});
const mock=body=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(body)}}]});
const options={key:'unit-test-only',reserve:()=>true};
const origin='https://naap.test';
const post=input=>new Request(origin+'/api/interpret',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(input)});

test('three transcribed clips complete the draft, never saving or calling a model',()=>{
  assert.deepEqual(start.draft.measurements,first);
  const q=attempt(start,'Length only.');
  assert.equal(q.result.message,'What is the length in inches?');
  assert.equal(q.text,undefined);
  for(const s of [start,q.result]){
    const a=attempt(s,'Ten, ten only.');
    assert.equal(a.text,undefined);
    assert.deepEqual(a.result.draft.measurements,{...first,length:10});
    assert.equal(a.result.orders.length,0);
    assert.equal(a.result.pendingConfirmation,false);
  }
});

test('natural follow-ups send only a short reply and expected key to the interpreter',async()=>{
  const prior=changeMobile(attempt(start,'note blue linen').result,'12025550124');
  for(const text of ['Just keep this one at 10 inches please','I want it to be ten inches please','इसको दस इंच ही रखना']){
    const plan=attempt(prior,text);
    assert.equal(plan.expectedField,'length',text);
    let called=false;
    const result=await requestFit(plan,new AbortController().signal,async(url,init)=>{
      const input=JSON.parse(init.body);
      assert.deepEqual(input,{text:text.toLowerCase(),expectedField:'length'});
      return fitApi(post(input),{...options,send:async(_,opts)=>{
        const data=JSON.parse(opts.body);
        assert.deepEqual(JSON.parse(data.messages.at(-1).content),{dictation:input.text,expectedField:'length'});
        assert.deepEqual(data.response_format.json_schema.schema.properties.fields.items.properties.field.enum,['length']);
        assert.doesNotMatch(opts.body,/12025550124|blue linen/);
        called=true;
        return mock(answer());
      }});
    });
    assert.ok(called);
    assert.deepEqual(result.draft.measurements,{...first,length:10});
    assert.equal(result.draft.mobile,prior.draft.mobile);
    assert.equal(result.lastTranscript,text);
    assert.equal(result.pendingConfirmation,false);
  }
});

test('an explicit missing field narrows a complex reply even with several blanks',()=>{
  const blank=attempt(createInitialState(),'new kurta for Tara').result;
  const text='It should be exactly ten';
  assert.equal(attempt(blank,text).text,undefined);
  const plan=attempt(attempt(blank,'sleeve only').result,text);
  assert.equal(plan.expectedField,'sleeve');
  assert.deepEqual(plan.resolve(answer('sleeve')).draft.measurements,{sleeve:10});
  for(const bad of [answer('length'),answer('sleeve',11),{...answer('sleeve'),customer:'Tara'},null,{fields:[]}]) {
    const refused=plan.resolve(bad);
    assert.deepEqual(refused.draft.measurements,{});
    assert.equal(refused.pendingField,'sleeve');
  }
});
test('a model cannot assign bare numbers across ambiguous fields or unsupported units',async()=>{
  for(const text of ['It should be ten or twelve','It will be 40 centimeters','make it ten more','make it 8 to 10','it may be 10','it is -10','it should be 10?','give it to Ravi at 10','this is 10 rupees','it should be 12025550124','it is 10 but save now']) {
    const p=attempt(start,text);
    assert.equal(p.text,undefined,text);
    assert.deepEqual(p.result.draft.measurements,first,text);
  }
  const request={text:'It should be exactly ten',expectedField:'length'};
  const invalid=await fitApi(post({...request,expectedField:'mobile'}),{...options,send:async()=>mock(answer())});
  assert.equal(invalid.status,400);
  for(const invalid of [answer('chest'),{...answer(), customer:'exactly'}]){
    const response=await fitApi(post(request),{...options,send:async()=>mock(invalid)});
    assert.equal(response.status,422);
  }
  const plan=attempt(start,request.text);
  const retry=await requestFit(plan,new AbortController().signal,async()=>new Response(null,{status:503}));
  assert.equal(retry.pendingField,'length');
  assert.deepEqual(retry.draft.measurements,first);
  assert.equal(attempt(retry,'Ten only.').result.draft.measurements.length,10);
});
