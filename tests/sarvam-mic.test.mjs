import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SarvamRecognition, supportsSarvam } from '../public/sarvam-mic.mjs';
import { speechTurns } from '../public/speech.mjs';

const settle = () => new Promise(resolve => setImmediate(resolve));
const result = (transcript = 'सवा बाईस', status = 200) => ({ status, json: async () => ({ transcript }) });

function setup({ rate = 48000, worklet = true, permission, reply = () => result() } = {}) {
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
      audioWorklet = worklet && { async addModule() {} };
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
  function feed(ms, volume = .06, noise = false) {
    const data = new Float32Array(rate * ms / 1000);
    for (let i = 0; i < data.length; i++) {
      data[i] = volume * (noise ? (i % 2 ? -1 : 1) : Math.sin(i * 400 * Math.PI / rate));
    }
    for (let i = 0; i < data.length && !track.stopped; i += 1024) {
      const block = data.subarray(i, i + 1024);
      if (worklet) node.port.onmessage({data: block});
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
    h.feed(600, 0);
    h.feed(400);
    h.feed(840, 0);
    assert.equal(h.calls.length, 0);
    h.feed(20, 0);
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
    assert.equal(wav.length, 44 + (300 + 300 + 600 + 400 + 860) * 32);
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
  silent.expire();
  assert.deepEqual(silent.events, ['start', 'no-speech', 'end']);
  assert.equal(silent.track.stopped, true);
});

test('continuous sound, static and tiny clicks never upload a partial command', async () => {
  for (const [ms, noise] of [[12500, false], [1000, true], [80, false]]) {
    const h = setup();
    await h.start();
    h.feed(ms, .05, noise);
    h.feed(1000, 0);
    assert.deepEqual(h.events, ['start', 'no-speech', 'end']);
    assert.equal(h.track.stopped, true);
    assert.equal(h.calls.length, 0);
  }
});

test('quota, bad payloads and network failures never turn into commands', async () => {
  for (const reply of [() => result('confirm', 429), () => result('confirm', 503), () => result(22),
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
    h.feed(900, 0);
    if (abort) h.mic.abort();
    else h.expire();
    assert.equal(h.calls[0].signal.aborted, true);
    finish(result('confirm'));
    await settle();
    assert.deepEqual(h.events, abort ? ['start', 'upload'] : ['start', 'upload', 'sarvam-failed', 'end']);
    assert.equal(h.timers.size, 0);
  }
});
