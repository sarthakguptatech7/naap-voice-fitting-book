import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SarvamRecognition, supportsSarvam, createSarvamSession } from '../public/sarvam-mic.mjs';
import { speechTurns } from '../public/speech.mjs';

const settle = () => new Promise(resolve => setImmediate(resolve));
const result = (transcript = 'सवा बाईस', status = 200) => ({ status, json: async () => ({ transcript }) });

function setup({ rate = 48000, worklet = true, permission, reply = () => result(), addModule = async () => {} } = {}) {
  const calls = [], events = [], timers = new Map();
  const track = { stop() { this.stopped = true; } };
  const stream = { getTracks: () => [track] };
  let node, id = 0;
  class Node {
    connect() {}
    disconnect() {}
  }
  const env = {
    navigator: { mediaDevices: { getUserMedia: () => permission ? permission(stream) : Promise.resolve(stream) } },
    AudioContext: class {
      audioWorklet = worklet && { addModule };
      sampleRate = rate;
      async resume() {}
      async close() {}
      createMediaStreamSource() { return new Node(); }
      createScriptProcessor() { return node = new Node(); }
    },
    AudioWorkletNode: class extends Node {
      constructor() { super(); node = this; }
      port = { close() {} };
    },
    AbortController,
    setTimeout(fn, ms) { timers.set(++id, { fn, ms }); return id; },
    clearTimeout(key) { timers.delete(key); },
    async fetch(url, options) {
      calls.push({ url, ...options, released: track.stopped });
      return reply();
    }
  };
  const mic = new SarvamRecognition(env);
  mic.onstart = () => events.push('start');
  mic.onspeechend = () => events.push('upload');
  mic.onresult = event => events.push(event);
  mic.onend = () => events.push('end');
  mic.onerror = event => events.push(event.error);
  function feed(ms, volume = .06, noise = false, hum = 0) {
    const data = new Float32Array(rate * ms / 1000);
    for (let i = 0; i < data.length; i++) {
      // A varying envelope for speech and a constant 150 Hz baseline for a fan.
      const t = i * 2 * Math.PI / rate;
      const voice = (.78 + .22 * Math.cos(10 * t)) * Math.sin(200 * t);
      data[i] = volume * (noise ? (i % 2 ? -1 : 1) : voice) + hum * Math.SQRT2 * Math.sin(150 * t);
    }
    for (let i = 0; i < data.length && !track.stopped; i += 1024) {
      const block = data.subarray(i, i + 1024);
      if (node.port) node.port.onmessage({data: block});
      else node.onaudioprocess({inputBuffer: {getChannelData: () => block}});
    }
  }
  return { mic, env, events, timers, calls, track, feed,
    async start() { mic.start(); await settle(); },
    expire() { assert.equal(timers.size, 1); [...timers.values()][0].fn(); }
  };
}

for (const [rate, worklet] of [[48000, true], [44100, false]]) {
  test('one Hindi final after quiet, mono 16 kHz PCM from ' + rate + ' Hz', async () => {
    const h = setup({ rate, worklet });
    assert.equal(supportsSarvam(h.env), true);
    assert.equal(supportsSarvam({ ...h.env, isSecureContext: false }), false);
    h.mic.lang = 'hi-IN';
    await h.start();
    h.feed(1000, .001);
    h.feed(300);
    h.feed(1100, 0);
    h.feed(400);
    h.feed(1280, 0);
    assert.equal(h.calls.length, 0);
    h.feed(20, 0);
    assert.equal(h.calls.length, 1);
    h.mic.stop();
    await settle();
    assert.equal(h.calls.length, 1);
    const [call] = h.calls;
    assert.equal(call.url, '/api/speech?lang=hi-IN');
    assert.equal(call.method, 'POST');
    assert.equal(call.headers['Content-Type'], 'audio/wav');
    assert.equal(call.released, true);
    assert.equal(call.redirect, 'error');
    const wav = Buffer.from(call.body);
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.equal(wav.readUInt32LE(4), wav.length - 8);
    assert.equal(wav.readUInt16LE(20), 1);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 16000);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.readUInt32LE(40), wav.length - 44);
    assert.equal(wav.length, 44 + (300 + 300 + 1100 + 400 + 240) * 32);
    assert.ok(wav.readInt16LE(44 + 300 * 32 + 40) > 1800);
    const final = Object.assign([{ transcript: 'सवा बाईस' }], { isFinal: true });
    assert.deepEqual(h.events, ['start', 'upload', { resultIndex: 0, results: [final] }, 'end']);
    assert.equal(h.timers.size, 0);
  });
}

test('manual stop delivers exactly one debounced final, even after eight seconds of speech', async () => {
  const h = setup({ reply: () => result('  twenty two  ') });
  const delivered = [];
  const turns = speechTurns({
    onTurn: turn => delivered.push(turn.text), onPreview() {}, onIncomplete: assert.fail,
    schedule: h.env.setTimeout, cancel: h.env.clearTimeout
  });
  turns.begin();
  h.mic.onspeechstart = turns.speaking;
  h.mic.onresult = turns.accept;
  h.mic.onend = turns.end;
  await h.start();
  h.feed(9000);
  assert.equal(turns.pending, false);
  h.mic.stop();
  h.mic.stop();
  await settle();
  assert.equal(h.calls[0].url, '/api/speech?lang=en-IN');
  assert.deepEqual(delivered, []);
  h.expire();
  assert.deepEqual(delivered, ['twenty two']);
});

test('permission denied, missing microphone, interrupted recording and silence retire the mic', async () => {
  for (const [name, code] of [['NotAllowedError', 'not-allowed'], ['NotFoundError', 'audio-capture'], ['NetworkError', 'network']]) {
    const h = setup({permission: async () => { throw new DOMException('test', name); }});
    await h.start();
    assert.deepEqual(h.events, [code, 'end']);
    assert.equal(h.timers.size, 0);
  }
  const h = setup();
  await h.start();
  h.feed(500);
  h.track.onended();
  assert.deepEqual(h.events, ['start', 'audio-capture', 'end']);
  assert.equal(h.calls.length, 0);
  const silent = setup();
  await silent.start();
  silent.feed(160, 0);
  assert.equal([...silent.timers.values()][0].ms, 25000);
  silent.expire();
  assert.deepEqual(silent.events, ['start', 'no-speech', 'end']);
  assert.equal(silent.track.stopped, true);
});

test('continuous sound, static and tiny clicks never upload a partial command', async () => {
  for (const [ms, noise] of [[12500, false], [1000, true], [80, false]]) {
    const h = setup();
    await h.start();
    h.feed(ms, .05, noise);
    h.feed(1400, 0);
    if (h.timers.size) h.expire();
    assert.deepEqual(h.events, ['start', ms > 12000 ? 'too-long' : 'no-speech', 'end']);
    assert.equal(h.track.stopped, true);
    assert.equal(h.calls.length, 0);
  }
});

test('quota exhaustion is distinct from other server failures', async () => {
  const h = setup({reply: () => result('confirm', 429)});
  await h.start();
  h.feed(500);
  h.mic.stop();
  await settle();
  assert.deepEqual(h.events, ['start', 'upload', 'limit', 'end']);
});

test('bad payloads and network failures never turn into commands', async () => {
  for (const reply of [() => result('confirm', 503), () => result(22),
    () => ({status: 200, json: () => ({error: 'invalid', transcript: 'confirm'})}),
    () => { throw new TypeError('offline'); }]) {
    const h = setup({reply});
    await h.start();
    h.feed(500);
    h.mic.stop();
    await settle();
    assert.deepEqual(h.events, ['start', 'upload', 'sarvam-failed', 'end']);
  }
});

test('a steady fan never starts a command, and quiet and noisy voices both reach a natural end', async () => {
  for (const [hum, volume] of [[.012, .07], [0, .007]]) {
    const h = setup({rate: 16000}), voice = [], levels = [];
    h.mic.onvoicechange = active => voice.push(active);
    h.mic.onlevel = value => levels.push(value);
    await h.start();
    h.feed(14000, 0, false, hum);
    assert.deepEqual(voice, []);
    assert.equal(h.calls.length, 0);
    assert.equal([...h.timers.values()][0].ms, 25000);
    h.feed(500, volume, false, hum);
    assert.deepEqual(voice, [true]);
    assert.ok(levels.length > 50 && levels.length <= 145);
    assert.ok(levels.every(level => level >= 0 && level <= 1));
    assert.ok(levels.at(-1) > levels[0]);
    h.feed(1500, 0, false, hum);
    await settle();
    assert.deepEqual(voice, [true, false]);
    assert.equal(levels.at(-1), 0);
    assert.equal(h.calls.length, 1);
    assert.ok(h.calls[0].body.byteLength < 44 + 2 * 32000);
  }
});

test('manual mode keeps long pauses and sends once on stop, while abort discards', async () => {
  for (const submit of [true, false]) {
    const h = setup(), voice = [];
    h.mic.manual = true;
    h.mic.onvoicechange = active => voice.push(active);
    await h.start();
    h.feed(400);
    h.feed(3600, 0);
    h.feed(500);
    assert.deepEqual(voice, [true]);
    assert.equal(h.calls.length, 0);
    if (submit) { h.mic.stop(); h.mic.stop(); }
    else h.mic.abort();
    await settle();
    assert.deepEqual(voice, [true, false]);
    assert.equal(h.calls.length, Number(submit));
    if (submit) assert.equal(h.calls[0].body.byteLength, 44 + 4500 * 32);
    assert.equal(h.track.stopped, true);
    assert.equal(h.timers.size, 0);
  }
});

test('manual mode discards unsubmitted audio after 12 seconds, including quiet', async () => {
  const h = setup({rate: 16000});
  h.mic.manual = true;
  await h.start();
  h.feed(500);
  assert.equal([...h.timers.values()][0].ms, 12000);
  h.feed(11500, 0);
  assert.deepEqual(h.events, ['start', 'too-long', 'end']);
  assert.equal(h.calls.length, 0);
  assert.equal(h.track.stopped, true);
});

test('an automatic turn close to 12 seconds can finish without uploading more than the WAV limit', async () => {
  const h = setup({rate: 16000});
  await h.start();
  h.feed(1000, .001);
  h.feed(11900);
  h.feed(1300, 0);
  await settle();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].body.byteLength, 44 + 12000 * 32);
});

test('worklet module rejection uses the older audio path in the same turn', async () => {
  const h = setup({addModule: async () => { throw new DOMException('unsupported', 'AbortError'); }});
  await h.start();
  h.feed(400);
  h.mic.stop();
  await settle();
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].released, true);
  assert.equal(h.events.at(-1), 'end');
});

test('a session reuses its unlocked audio context, releasing each track between turns', async () => {
  let contexts = 0, modules = 0, closed = 0;
  const h = setup({addModule: async () => { modules++; }});
  h.env.AudioContext = class extends h.env.AudioContext {
    constructor() { super(); contexts++; }
    async resume() {
      if (contexts > 1) throw new DOMException('Requires a tap', 'NotAllowedError');
      this.state = 'running';
    }
    async close() { closed++; }
  };
  const session = createSarvamSession(h.env);
  for (let i = 1; i <= 2; i++) {
    h.track.stopped = false;
    const mic = session.create();
    mic.start();
    await settle();
    h.feed(400);
    mic.stop();
    await settle();
    assert.equal(h.calls.length, i);
    assert.equal(h.track.stopped, true);
    assert.equal(closed, 0);
  }
  assert.equal(contexts, 1);
  assert.equal(modules, 1);
  session.close();
  session.close();
  assert.equal(closed, 1);
  assert.equal(h.timers.size, 0);
});

test('a suspended audio context times out and releases the granted mic', async () => {
  const h = setup();
  h.env.AudioContext.prototype.resume = () => new Promise(() => {});
  await h.start();
  assert.equal([...h.timers.values()][0].ms, 14000);
  h.expire();
  assert.deepEqual(h.events, ['audio-capture', 'end']);
  assert.equal(h.track.stopped, true);
  assert.equal(h.calls.length, 0);
});

test('abort while permission is pending closes a late stream without a result', async () => {
  let grant;
  const h = setup({permission: stream => new Promise(resolve => { grant = () => resolve(stream); })});
  h.mic.start();
  h.mic.abort();
  grant();
  await settle();
  assert.equal(h.track.stopped, true);
  assert.deepEqual(h.events, []);
  assert.equal(h.timers.size, 0);
});

test('late transcripts are discarded on cancellation or upload timeout', async () => {
  for (const abort of [true, false]) {
    let finish;
    const h = setup({reply: () => new Promise(resolve => { finish = resolve; })});
    await h.start();
    h.feed(300);
    h.feed(1300, 0);
    assert.equal([...h.timers.values()][0].ms, 22000);
    if (abort) h.mic.abort();
    else h.expire();
    assert.equal(h.calls[0].signal.aborted, true);
    finish(result('confirm'));
    await settle();
    assert.deepEqual(h.events, abort ? ['start', 'upload'] : ['start', 'upload', 'sarvam-failed', 'end']);
    assert.equal(h.timers.size, 0);
  }
});

test('a connected worklet without audio falls back before prompting the user to speak', async () => {
  const h = setup();
  await h.start();
  assert.deepEqual(h.events, []);
  assert.equal([...h.timers.values()][0].ms, 2400);
  h.expire();
  assert.deepEqual(h.events, []);
  h.feed(150, 0);
  assert.deepEqual(h.events, ['start']);
  h.feed(450);
  h.feed(1400, 0);
  await settle();
  assert.equal(h.calls.length, 1);
  assert.equal(h.events.at(-1), 'end');
  assert.equal(h.timers.size, 0);
});

test('a mic that delivers no frames on either path closes without prompting or sending', async () => {
  const h = setup();
  await h.start();
  h.expire();
  assert.equal([...h.timers.values()][0].ms, 3000);
  h.expire();
  assert.deepEqual(h.events, ['audio-capture', 'end']);
  assert.equal(h.track.stopped, true);
  assert.equal(h.calls.length, 0);
  assert.equal(h.timers.size, 0);
});

test('a session remembers a failed worklet so later turns do not wait again', async () => {
  const h = setup();
  const session = createSarvamSession(h.env);
  const first = session.create();
  first.start();
  await settle();
  h.expire();
  first.abort();
  h.track.stopped = false;
  const next = session.create();
  next.start();
  await settle();
  assert.equal([...h.timers.values()][0].ms, 3000);
  h.feed(320);
  next.stop();
  await settle();
  assert.equal(h.calls.length, 1);
  session.close();
  assert.equal(h.timers.size, 0);
});
