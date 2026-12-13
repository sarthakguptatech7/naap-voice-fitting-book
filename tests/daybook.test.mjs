import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, processCommand, seedDemoState } from '../public/core.mjs';
import { dailyCommand } from '../public/daybook.mjs';
import { parseStoredBook } from '../public/backup.mjs';

const now='2026-12-12T18:31:00Z'; // Sunday 13th in the shop, Saturday 12th UTC.
const ask=(raw,state=sample(),language='en',source='voice')=>dailyCommand(state,raw,now,{language,source});
const sample=()=>{
  const s=seedDemoState(now);
  const extra=(n,customer,dueDate,status='open')=>({...s.orders[0],id:'N00'+n,customer,dueDate,status});
  return {...s,orders:[...s.orders,extra(3,'Jaya','2026-12-11'),extra(4,'Aditi','2026-12-13','ready'),
    extra(5,'Mohan','2026-12-14'),extra(6,'Aman','2026-12-19'),extra(7,'Usha','2026-12-20'),
    extra(8,'Kaushal',''),extra(9,'Kiran','2026-12-11','delivered')]};
};

test('shop-day briefing distinguishes due slips from unfinished backlog, pickups and handed-over slips',()=>{
  for(const request of ['What’s due today?', 'Show today’s orders', 'Aaj kya kaam hai?', 'Aaj kya kya kaam hai', 'आज का काम','आज क्या-क्या काम है?']){
    const s=sample(),snapshot=structuredClone(s);
    const a=ask(request,s);
    assert.deepEqual(a.daily.ids,['N003','N001','N004'],request);
    assert.match(a.daily.detail,/Today.*1 to finish.*1 ready.*1 overdue/);
    assert.equal(a.lastTranscript,request);
    assert.equal(a.orders,s.orders);
    assert.deepEqual(s,snapshot);
  }
  assert.match(ask('आज क्या काम है?',sample(),'hi').message,/आज.*सिलाई बाकी.*तैयार/);
  for(const q of ['Kal kitne kapde dene hain?', 'How many orders for tomorrow?', 'कल कितने कपड़े देने हैं?']){
    assert.deepEqual(ask(q).daily.ids,['N005','N002']);
  }
});

test('first work, pickup and overdue filters are local and use existing statuses',()=>{
  for(const q of ["What's first?", 'What should I do first?', 'Sabse pehle kya karna chahiye?', 'सबसे पहले क्या करूँ?']){
    assert.deepEqual(ask(q).daily.ids,['N003'],q);
  }
  for(const q of ['Kaun kaun apne kapde lene nahi aaya?', 'Ready orders ki list batao.', 'कौन-कौन अपने कपड़े लेने नहीं आया?', 'Show ready orders', 'Ready for pickup','Who hasn’t picked up yet?']){
    assert.deepEqual(ask(q).daily.ids,['N004','N002'],q);
  }
  for(const q of ['What is overdue?', 'Show late orders','कौन से ऑर्डर लेट हैं?']){
    assert.deepEqual(ask(q).daily.ids,['N003']);
  }
  assert.deepEqual(ask('Which orders are not ready today?').daily.ids,['N001']);
  assert.deepEqual(ask('Aaj kitna kaam pending hai?').daily.ids,['N001']);
  assert.deepEqual(ask('Which orders are ready today?').daily.ids,['N004']);
  assert.deepEqual(ask('Show pending orders').daily.ids,['N003','N001','N005','N006','N007','N008']);
  assert.deepEqual(ask('Show pending orders',createInitialState()).daily.ids,[]);
  assert.match(ask('What is first?',createInitialState()).message,/No work pending/);
});

test('weekday cutoffs are inclusive, roll forward once, and exclude undated work',()=>{
  for(const q of ['Saturday tak kitna kaam pending hai?', 'How much work is pending through Saturday?', 'शनिवार तक कितना काम पेंडिंग है?']){
    assert.deepEqual(ask(q).daily.ids,['N003','N001','N005','N006'],q);
  }
  assert.deepEqual(ask('What is due by Sunday?').daily.ids,['N003','N001']);
  assert.deepEqual(ask('What is due on Saturday?').daily.ids,['N006']);
  assert.deepEqual(ask('What is due by tomorrow?').daily.ids,['N003','N001','N005']);
});

test('queries never consume an active fitting, confirm a new slip or erase an unresolved measurement check',()=>{
  const s=processCommand(seedDemoState(now),'repeat order N001');
  const reviewed=processCommand(s,'read back');
  assert.equal(reviewed.pendingConfirmation,true);
  const a=ask('What’s due today?',reviewed);
  assert.equal(a.pendingConfirmation,false);
  assert.deepEqual(a.draft,s.draft);
  assert.deepEqual(processCommand(a,'confirm').orders,s.orders);
  const guard=processCommand(s,'chest 48');
  assert.ok(guard.pendingCheck);
  const queried=ask('List ready orders',guard);
  assert.equal(queried.pendingCheck,guard.pendingCheck);
  assert.equal(queried.draft,guard.draft);
  assert.equal(ask('mark N001 ready',reviewed).dailyPending,null);
  assert.equal(ask('mark N001 ready',guard).dailyPending,null);
});

test('daily grammar avoids order operations, new measurements, memory, dates, notes and questions with multiple days',()=>{
  for(const q of ['due today','due tomorrow','due kal','तारीख आज','डिलीवरी कल','due 2026-12-14',
    'note ready today', 'repeat order one','new kurta for Ravi due today','show order N001','review',
    'orders','show orders','chest 38','read back','10, 10 only','remember this fit','show today and tomorrow',
    'show Ravi’s last order','show Ravi’s first preferred kurta','show my next fitting','confirm','list jobs','set delivery date today','रवि का कुर्ता दिखाओ']){
    assert.equal(ask(q),null,q);
  }
});

test('a ready request needs a separate explicit confirmation; it changes only status and preserves the selected slip',()=>{
  for(const q of ['Ravi ka kurta ready mark karo.', 'mark N001 ready', 'mark order one as ready', 'मार्क एन ००१ रेडी','एन ००१ तैयार करो', 'Mark Ravi’s kurta ready.']){
    const s={...seedDemoState(now),selectedOrderId:'N002'};
    const a=ask(q,s);
    assert.equal(a.dailyPending?.id,'N001',q);
    assert.deepEqual(a.daily.ids,['N001']);
    assert.deepEqual(a.orders,s.orders);
    assert.match(a.message,/Ravi.*N001.*confirm.*cancel/);
    const b=ask('confirm',a);
    assert.equal(b.orders[0].status,'ready');
    assert.equal(b.audit.at(-1).action,'ready');
    assert.equal(b.audit.at(-1).detail.orderId,'N001');
    assert.equal(b.selectedOrderId,s.selectedOrderId);
    assert.deepEqual(b.orders[1],s.orders[1]);
    assert.deepEqual(b.orders[0].versions,s.orders[0].versions);
    assert.equal(ask('confirm',b),null);
    assert.equal(ask('cancel',a).orders,s.orders);
    assert.equal(ask('yes',a),null);
    assert.equal(ask('confirm?',a),null);
    assert.equal(s.orders[0].status,'open');
  }
});

test('Hindi pickup, explicit selected slip and status shortcuts use the same guarded path',()=>{
  const s=seedDemoState(now);
  s.orders[0].customer='रवि';
  const a=ask('रवि का कुर्ता तैयार कर दो',s,'hi');
  assert.match(a.message,/रवि.*कुर्ता.*पक्का/);
  assert.equal(ask('पक्का',a,'hi').orders[0].status,'ready');
  assert.equal(ask('mark ready',{...s,selectedOrderId:'N001'}).dailyPending.id,'N001');
  assert.equal(ask('mark ready',{...s,selectedOrderId:'N001'},'en','controls'),null);
  assert.equal(ask('confirm',a,'en','controls').orders[0].status,'ready');
  assert.equal(ask('cancel',a,'en','controls').orders[0].status,'open');
});

test('ambiguous, missing, delivered and already-ready targets stay unchanged',()=>{
  const s=sample();
  s.orders[2].customer='Ravi';
  const q=ask('mark Ravi ready',s);
  assert.deepEqual(q.daily.ids,['N001','N003']);
  for(const input of ['mark Ravi ready','mark N009 ready','mark N002 ready','mark N999 ready','mark N001 ready?','mark ready']){
    const a=ask(input,s);
    assert.equal(a.dailyPending,null,input);
    assert.equal(a.orders,s.orders);
    assert.equal(ask('confirm',a),null);
  }
  assert.equal(ask('mark N001 ready',q).dailyPending.id,'N001');
});

test('a pending ready action expires, disappears on reload, and cannot apply after a job or selection changes',()=>{
  const s=seedDemoState(now);
  const a=ask('mark Ravi ready',s);
  assert.equal(dailyCommand(a,'confirm','2026-12-12T18:35:00Z').orders[0].status,'open');
  for(const change of [{version:2},{updatedAt:'2026-12-13'},{customer:'Maya'},{garment:'shirt'}]){
    const revised={...a,orders:[{...a.orders[0],...change},a.orders[1]]};
    assert.equal(ask('confirm',revised).orders,revised.orders);
  }
  assert.equal(ask('confirm',{...a,selectedOrderId:'N002'}).orders,s.orders);
  assert.equal(ask('What’s due today?',a).dailyPending,null);
  assert.equal(parseStoredBook(JSON.stringify({state:a})).state.dailyPending,undefined);
});

test('question shortcuts and day summary work with controls and never silently alter status',()=>{
  assert.deepEqual(ask('What’s due today?',sample(),'en','controls').daily.ids,['N003','N001','N004']);
  assert.deepEqual(ask('आज का काम',sample(),'hi','controls').daily.ids,['N003','N001','N004']);
  assert.equal(ask('mark N001 ready',sample(),'en','controls'),null);
  assert.equal(ask('mark N001 ready and save'),null);
  assert.equal(ask('mark N001 and N002 ready').dailyPending,null);
});
