// One bounded turn at a time. The app owns restarts, readback and confirmation.
const RATE = 16000;
const FRAME_MS = 20;
const MAX_FRAMES = 12000 / FRAME_MS;

export function supportsSarvam(runtime = globalThis) {
  return runtime.isSecureContext !== false &&
    typeof runtime.navigator?.mediaDevices?.getUserMedia === 'function' &&
    typeof (runtime.AudioContext || runtime.webkitAudioContext) === 'function' &&
    typeof runtime.fetch === 'function' && typeof runtime.AbortController === 'function';
}

// Load this same file on the audio thread. Send mono samples in batches to
// avoid one main-thread event for every 128 samples. Output stays silent.
if (typeof AudioWorkletProcessor === 'function') {
  registerProcessor('naap-capture', class extends AudioWorkletProcessor {
    buffer = new Float32Array(1024);
    index = 0;
    process(inputs) {
      const channel = inputs[0]?.[0];
      if (channel) for (const sample of channel) {
        this.buffer[this.index++] = sample;
        if (this.index === this.buffer.length) {
          this.port.postMessage(this.buffer, [this.buffer.buffer]);
          this.buffer = new Float32Array(1024);
          this.index = 0;
        }
      }
      return true;
    }
  });
}

function wav(frames, rate) {
  const input = new Float32Array(frames.length * frames[0].length);
  frames.forEach((frame, i) => input.set(frame, frame.length * i));
  const ratio = rate / RATE;
  const count = Math.floor(input.length / ratio);
  const bytes = new ArrayBuffer(44 + count * 2);
  const view = new DataView(bytes);
  function label(offset, text) {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  }
  label(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  label(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  label(36, 'data');
  view.setUint32(40, count * 2, true);
  // Average samples over each output interval, including fractional edges
  // for common non-integer ratios such as 44100 Hz to 16000 Hz.
  for (let i = 0; i < count; i++) {
    const left = i * ratio, right = (i + 1) * ratio;
    let sum = 0;
    for (let j = Math.floor(left); j < right; j++) {
      sum += input[j] * (Math.min(j + 1, right) - Math.max(j, left));
    }
    const value = Math.max(-1, Math.min(1, sum / ratio));
    view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}

class Utterance {
  frames = [];
  floor = 0.003;
  voiced = 0;
  noisy = 0;
  quiet = 0;
  started = false;
  position = 0;
  constructor(rate) {
    this.rate = rate;
    this.frame = new Float32Array(Math.floor(rate * FRAME_MS / 1000));
  }
  push(samples) {
    for (const value of samples) {
      if (!Number.isFinite(value)) return 'audio-capture';
      this.frame[this.position++] = value;
      if (this.position < this.frame.length) continue;
      this.position = 0;
      const result = this.inspect(this.frame);
      if (result) return result;
      this.frame = new Float32Array(this.frame.length);
    }
  }
  inspect(frame) {
    let power = 0, sum = 0, crossings = 0, clipped = 0;
    for (let i = 0; i < frame.length; i++) {
      const value = frame[i];
      power += value * value;
      sum += value;
      if (value * frame[i - 1] < 0) crossings++;
      if (Math.abs(value) >= .995) clipped++;
    }
    const mean = sum / frame.length;
    const rms = Math.sqrt(Math.max(0, power / frame.length - mean * mean));
    const threshold = this.started ? Math.max(.006, 1.8 * this.floor) : Math.max(.01, 3 * this.floor);
    this.frames.push(frame);
    if (!this.started && this.frames.length > 18) this.frames.shift(); // 360 ms pre-roll
    if (rms >= threshold) {
      this.voiced++;
      this.quiet = 0;
      if (crossings > .32 * frame.length || clipped > .15 * frame.length) this.noisy++;
      if (this.voiced >= 3) this.started = true;
    } else if (!this.started) {
      this.floor = .94 * this.floor + .06 * rms;
      this.voiced = this.noisy = 0;
    } else if (++this.quiet * FRAME_MS >= 850) {
      return 'done';
    }
    // A continuous sound with no endpoint may be machinery or an incomplete
    // command. Never submit a prefix just because a size limit was reached.
    if (this.frames.length >= MAX_FRAMES) return 'no-speech';
  }
  get valid() {
    return this.voiced >= 6 && this.noisy < this.voiced * .6;
  }
}

function stopTracks(stream) {
  for (const track of stream?.getTracks() || []) {
    track.onended = null;
    track.stop();
  }
}

function releaseMic(turn) {
  const { node, source, stream, context } = turn;
  if (node?.port) node.port.close();
  if (node) {
    node.onaudioprocess = node.onprocessorerror = null;
    node.disconnect();
  }
  source?.disconnect();
  stopTracks(stream);
  if (context) context.close().catch(() => {});
  turn.node = turn.source = turn.stream = turn.context = null;
}

export class SarvamRecognition {
  lang = 'en-IN';
  constructor(runtime = globalThis) {
    this.runtime = runtime;
  }

  start() {
    if (this.turn) throw new DOMException('Recognition already started', 'InvalidStateError');
    const turn = this.turn = { lang: this.lang };
    this.listen(turn);
  }

  watch(turn, ms, error) {
    this.runtime.clearTimeout(turn.timer);
    turn.timer = this.runtime.setTimeout(() => this.finish(turn, error), ms);
  }

  async listen(turn) {
    const env = this.runtime;
    if (!supportsSarvam(env)) return this.finish(turn, 'sarvam-failed');
    if (!['hi-IN', 'en-IN'].includes(turn.lang)) return this.finish(turn, 'language-not-supported');
    this.watch(turn, 14000, 'audio-capture');
    try {
      const context = turn.context = new (env.AudioContext || env.webkitAudioContext)();
      // Resume inside the tap gesture. A permission prompt can outlive abort().
      const ready = context.resume();
      const permission = env.navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      }).then(stream => {
        if (this.turn !== turn) return stopTracks(stream);
        turn.stream = stream;
        for (const track of stream.getTracks()) {
          track.onended = () => this.finish(turn, 'audio-capture');
        }
      });
      await Promise.all([ready, permission]);
      if (this.turn !== turn) return;
      turn.input = new Utterance(context.sampleRate);
      turn.source = context.createMediaStreamSource(turn.stream);
      if (context.audioWorklet && env.AudioWorkletNode) {
        await context.audioWorklet.addModule(import.meta.url);
        if (this.turn !== turn) return;
        turn.node = new env.AudioWorkletNode(context, 'naap-capture', {
          channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1]
        });
        turn.node.port.onmessage = event => this.samples(turn, event.data);
        turn.node.onprocessorerror = () => this.finish(turn, 'audio-capture');
      } else {
        // Older WebKit has no worklets. Only read the input buffer.
        turn.node = context.createScriptProcessor(1024, 1, 1);
        turn.node.onaudioprocess = event => this.samples(turn, event.inputBuffer.getChannelData(0));
      }
      turn.source.connect(turn.node);
      turn.node.connect(context.destination);
      this.watch(turn, 15000, 'no-speech');
      this.onstart?.();
    } catch (error) {
      const denied = ['NotAllowedError', 'SecurityError'].includes(error?.name);
      this.finish(turn, denied ? 'not-allowed' : error?.name === 'NetworkError' ? 'network' : 'audio-capture');
    }
  }

  samples(turn, samples) {
    if (this.turn !== turn || turn.upload) return;
    const started = turn.input.started;
    const outcome = turn.input.push(samples);
    if (outcome === 'done') return this.stop();
    if (outcome) return this.finish(turn, outcome);
    if (!started && turn.input.started) this.watch(turn, 12000, 'no-speech');
  }

  stop() {
    const turn = this.turn;
    if (!turn || turn.upload) return;
    if (!turn.input?.valid) return this.finish(turn, 'no-speech');
    turn.upload = new this.runtime.AbortController();
    releaseMic(turn);
    this.watch(turn, 15000, 'sarvam-failed');
    this.onspeechend?.();
    if (this.turn === turn) this.transcribe(turn);
  }

  async transcribe(turn) {
    let transcript;
    try {
      const body = wav(turn.input.frames, turn.input.rate);
      turn.input = null;
      const response = await this.runtime.fetch('/api/speech?lang=' + turn.lang, {
        method: 'POST', mode: 'same-origin', redirect: 'error', cache: 'no-store',
        headers: { 'Content-Type': 'audio/wav' }, body, signal: turn.upload.signal
      });
      if (response.status === 422) return this.finish(turn, 'no-speech');
      if (response.status !== 200) return this.finish(turn, 'sarvam-failed');
      const data = await response.json();
      if (!data || 'error' in data || typeof data.transcript !== 'string') {
        return this.finish(turn, 'sarvam-failed');
      }
      transcript = data.transcript.trim();
    } catch {
      return this.finish(turn, 'sarvam-failed');
    }
    if (this.turn !== turn) return;
    if (!transcript) return this.finish(turn, 'no-speech');
    // The existing turn collector starts an 8s incomplete-speech timer on
    // onspeechstart. Batch recognition only yields an immutable final.
    const final = Object.assign([{ transcript }], { isFinal: true });
    try { this.onresult?.({ resultIndex: 0, results: [final] }); }
    finally { this.finish(turn); }
  }

  abort() {
    if (this.turn) this.finish(this.turn, 'aborted');
  }

  finish(turn, error) {
    if (this.turn !== turn) return;
    this.turn = null;
    this.runtime.clearTimeout(turn.timer);
    if (error) turn.upload?.abort();
    releaseMic(turn);
    turn.input = null;
    if (error === 'aborted') return;
    try { if (error) this.onerror?.({ error }); }
    finally { this.onend?.(); }
  }
}
