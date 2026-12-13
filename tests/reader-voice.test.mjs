import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readerVoice } from '../public/reader-voice.mjs';

function setup({ mic = true, speech = true, sarvam = false } = {}) {
  const inputs = [], replies = [], calls = [], interim = [], errors = [], statuses = [];
  const timers = new Map();
  let now = 0, id = 0, language = 'en-IN';
  const runtime = {
    setTimeout(fn, ms) { timers.set(++id, { fn, due: now + ms }); return id; },
    clearTimeout(key) { timers.delete(key); }
  };
  if (mic) runtime.webkitSpeechRecognition = class {
    start() { inputs.push(this); this.onstart(); }
    stop() { this.sends = (this.sends || 0) + 1; this.onspeechend(); }
    abort() { this.aborted = true; this.onerror({ error: 'aborted' }); this.onend(); }
    send(text, isFinal = true) {
      this.onresult({ results: [Object.assign([{ transcript: text }], { isFinal })] });
    }
  };
  if (speech) {
    runtime.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    runtime.speechSynthesis = {
      speak(reply) { replies.push(reply); },
      cancel() { replies.at(-1)?.onerror(); }
    };
  }
  const audio = readerVoice({
    provider: sarvam ? {available:true, sarvam:true, create:()=>new runtime.webkitSpeechRecognition(), close:()=>runtime.closed=true} : undefined,
    lang: () => language,
    onTurn(text) { calls.push(text); return 'Read ' + text; },
    onStatus: key => statuses.push(key),
    onFailure: key => errors.push(key),
    onPartial: text => interim.push(text)
  }, runtime);
  function tick(ms) {
    const end = now + ms;
    while (timers.size) {
      const [key, job] = [...timers].sort((a, b) => a[1].due - b[1].due)[0];
      if (job.due > end) break;
      now = job.due;
      timers.delete(key);
      job.fn();
    }
    now = end;
  }
  return { audio, tick, runtime, inputs, calls, errors, statuses, interim, replies, hindi() { language = 'hi-IN'; } };
}

test('reader keeps the microphone closed during readback and requires a separate confirmation', () => {
  const h = setup();
  h.audio.start(); h.audio.start();
  assert.equal(h.inputs.length, 1);
  const first = h.inputs[0];
  first.send('twenty', false);
  assert.equal(h.interim.at(-1), 'twenty');
  first.send('twenty two and a quarter');
  h.tick(1200);
  assert.equal(first.aborted, true);
  assert.equal(h.statuses.at(-1), 'speaking');
  assert.equal(h.replies[0].text, 'Read twenty two and a quarter');
  assert.equal(h.replies[0].lang, 'en-IN');
  first.send('confirm');
  first.onerror({error: 'network'});
  h.tick(2000);
  assert.deepEqual(h.calls, ['twenty two and a quarter']);
  assert.equal(h.inputs.length, 1);
  h.hindi();
  h.replies[0].onend();
  h.tick(100);
  assert.equal(h.inputs.length, 1);
  h.tick(300);
  assert.equal(h.statuses.at(-1), 'listening');
  assert.equal(h.inputs[1].lang, 'hi-IN');
  h.inputs[1].send('पक्का');
  h.inputs[1].onend();
  h.tick(1500);
  assert.deepEqual(h.calls, ['twenty two and a quarter', 'पक्का']);
  assert.equal(h.replies[1].lang, 'hi-IN');
  assert.deepEqual(h.errors, []);
  h.audio.stop();
  h.replies[1].onend();
  h.tick(60000);
  assert.equal(h.inputs.length, 2);
  assert.equal(h.audio.active(), false);
  assert.equal(h.statuses.at(-1), 'idle');
});

test('an unfinished turn and a cancelled final result never reach the reader', () => {
  const h = setup();
  h.audio.start();
  h.inputs[0].send('confirm', false);
  h.inputs[0].onend();
  h.tick(400);
  assert.deepEqual(h.errors, ['incomplete']);
  h.inputs[1].send('22.5');
  h.audio.stop();
  h.tick(30000);
  assert.deepEqual(h.errors, ['incomplete', 'incomplete']);
  assert.deepEqual(h.calls, []);
  assert.equal(h.interim.at(-1), '');
});

test('a replay after recognition restarts is flagged and deliberate repetition is distinct', () => {
  const h = setup();
  h.audio.start();
  h.inputs[0].send('22.5');
  h.tick(1200);
  h.replies[0].onend();
  h.tick(400);
  h.inputs[1].send('22.5.');
  h.tick(1600);
  assert.deepEqual(h.errors, ['repeated']);
  assert.deepEqual(h.calls, ['22.5']);
  h.inputs[2].send('दोबारा 22.5');
  h.tick(1200);
  assert.deepEqual(h.calls, ['22.5', '22.5']);
});

test('denial, network loss and silence retire the microphone even with a queued turn', () => {
  for (const [error, expected] of [['not-allowed', 'denied'], ['service-not-allowed', 'denied'],
    ['network', 'network'], ['no-speech', 'silent'], ['audio-capture', 'other']]) {
    const h = setup();
    h.audio.start();
    if (expected !== 'silent') h.inputs[0].send('confirm');
    h.inputs[0].onerror({error});
    h.tick(60000);
    assert.deepEqual(h.errors, [expected]);
    assert.equal(h.audio.active(), false);
    assert.equal(h.inputs.length, 1);
    assert.deepEqual(h.calls, []);
  }
});

test('unsupported recognition still allows a manual readout without starting a session', () => {
  const h = setup({mic: false});
  assert.equal(h.audio.available, false);
  h.audio.start();
  assert.equal(h.statuses.at(-1), 'unsupported');
  h.audio.say('Read this slip');
  assert.equal(h.replies[0].text, 'Read this slip');
  h.replies[0].onend();
  assert.equal(h.audio.active(), false);
  assert.equal(h.statuses.at(-1), 'unsupported');
});

test('speech output failure preserves the reading and resumes only the active voice session', () => {
  for (const speech of [true, false]) {
    const h = setup({speech});
    h.audio.start();
    h.inputs[0].send('22.25');
    h.tick(1200);
    if (speech) h.replies[0].onerror();
    h.tick(400);
    assert.deepEqual(h.errors, ['tts']);
    assert.deepEqual(h.calls, ['22.25']);
    assert.equal(h.inputs.length, 2);
    h.audio.stop();
    h.audio.say('Manual readout');
    h.tick(65000);
    assert.equal(h.inputs.length, 2);
    assert.equal(h.audio.active(), false);
  }
});

test('a Sarvam result after endpoint detection is not delayed a second time',()=>{
  const h=setup({sarvam:true});
  h.audio.start();
  h.tick(23000);
  h.inputs[0].onspeechend();
  assert.equal(h.statuses.at(-1),'transcribing');
  h.tick(10000);
  h.inputs[0].send('आस्तीन साढ़े बाईस');
  h.inputs[0].onend();
  h.tick(1);
  assert.deepEqual(h.calls,['आस्तीन साढ़े बाईस']);
  assert.equal(h.replies.length,1);
  h.audio.stop();
});

test('a cancelled Sarvam upload cannot confirm a stale measurement',()=>{
  const h=setup({sarvam:true});
  h.audio.start();
  h.inputs[0].onspeechend();
  h.audio.stop();
  h.inputs[0].send('confirm');
  h.tick(35000);
  assert.deepEqual(h.errors,['incomplete']);
  assert.deepEqual(h.calls,[]);
});

test('send now completes one turn, ignores double taps and keeps the next mic available', () => {
  const h = setup({sarvam:true});
  h.audio.start();
  const first = h.inputs[0];
  h.tick(24000);
  h.audio.send();
  h.audio.send();
  assert.equal(first.sends, 1);
  assert.equal(h.statuses.at(-1), 'transcribing');
  h.tick(21000);
  first.send('आस्तीन सवा बाईस');
  first.onend();
  h.tick(1);
  h.audio.send();
  assert.deepEqual(h.calls, ['आस्तीन सवा बाईस']);
  assert.equal(h.runtime.closed, undefined);
  h.replies[0].onend();
  h.tick(350);
  assert.equal(h.statuses.at(-1), 'listening');
  assert.equal(h.inputs.length, 2);
  h.audio.stop();
  assert.equal(h.runtime.closed, true);
  assert.equal(h.inputs[1].aborted, true);
  assert.deepEqual(h.errors, []);
});

test('native browser activity at the old timeout gets time for the final words', () => {
  const h = setup();
  h.audio.start();
  h.tick(24700);
  h.inputs[0].send('twenty two', false);
  h.tick(600);
  h.inputs[0].send('twenty two and a quarter');
  h.tick(1500);
  assert.deepEqual(h.calls, ['twenty two and a quarter']);
  assert.deepEqual(h.errors, []);
});

test('a stalled or oversized recording terminates cleanly without applying late speech', () => {
  for (const reason of ['too-long','limit','sarvam-failed']) {
    const h = setup({sarvam:true});
    h.audio.start();
    if (reason === 'sarvam-failed') {
      h.audio.send();
      h.tick(25000);
    } else h.inputs[0].onerror({error:reason});
    h.inputs[0].send('Confirm');
    h.tick(50000);
    assert.equal(h.audio.active(), false);
    assert.equal(h.runtime.closed, true);
    assert.deepEqual(h.calls, []);
    assert.deepEqual(h.errors, [reason]);
  }
});
