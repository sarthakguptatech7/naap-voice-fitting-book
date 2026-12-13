// One bounded turn at a time. The app owns restarts, readback and confirmation.
const RATE = 16000;
const FRAME_MS = 20;
// Leave headroom under the service's 30s synchronous limit.
export const MAX_CLIP_SECONDS = 28;
const MAX_FRAMES = MAX_CLIP_SECONDS * 1000 / FRAME_MS;
const PAUSE_MS = 1300;
const TAIL_FRAMES = 240 / FRAME_MS;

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
    buffer = new Float32Array(512);
    index = 0;
    constructor() {
      super();
      this.port.onmessage = () => { this.stopped = true; };
    }
    process(inputs) {
      if (this.stopped) return false;
      const channel = inputs[0]?.[0];
      if (channel) for (const sample of channel) {
        this.buffer[this.index++] = sample;
        if (this.index === this.buffer.length) {
          this.port.postMessage(this.buffer, [this.buffer.buffer]);
          this.buffer = new Float32Array(512);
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
  // Lift distant speech only after the original samples have passed the
  // speech/noise checks. A fixed gain per clip avoids pumping between words.
  let peak = 0;
  for (let i=0; i<input.length; i++) peak = Math.max(peak, Math.abs(input[i]));
  const gain = peak > 0 && peak < .14 ? Math.min(8, .14 / peak) : 1;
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
    const value = Math.max(-1, Math.min(1, gain * sum / ratio));
    view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
  }
  return bytes;
}

class Utterance {
  frames = [];
  floor = 0.001;
  recent = [];
  calibrated = false;
  steady = 0;
  peak = 0;
  preRoll = 0;
  meterPeak = 0;
  meterFrames = 0;
  onsetLow = Infinity;
  onsetHigh = 0;
  voiced = 0;
  noisy = 0;
  quiet = 0;
  started = false;
  position = 0;
  constructor(rate, manual) {
    this.rate = rate;
    this.manual = manual;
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
    this.meterFrames++;
    this.meterPeak = Math.max(this.meterPeak, rms);
    // A fan may already be running when the mic opens, or switch on as the
    // user speaks. Learn a steady background below a louder voice. Never
    // raise the floor just because a command is sustained.
    // Skip digital silence while hardware wakes up. Keep the first 100 ms
    // in the pre-roll so a speaker who starts immediately loses no words.
    if (this.calibrated || this.recent.length || rms > .0001) this.recent.push(rms);
    if (this.recent.length > 8) this.recent.shift();
    if (!this.calibrated && this.recent.length === 5) {
      this.calibrated = true;
      const low = Math.min(...this.recent), high = Math.max(...this.recent);
      if (high < low * 1.22) {
        this.floor = (high + low) / 2;
        this.voiced = this.noisy = 0;
      }
    }
    if (this.recent.length === 8) {
      const low = Math.min(...this.recent), high = Math.max(...this.recent);
      // A loud but steady fan can be close to speech level. Require another
      // 400 ms of stable levels before treating that louder sound as room noise.
      this.steady = high < low * 1.14 ? this.steady + 1 : 0;
      if ((high < low * 1.4 && high < this.peak * .6) ||
          (this.steady >= 20 && high < this.peak * .88)) this.floor = (high + low) / 2;
    }
    this.peak = Math.max(this.peak, rms);
    // A quiet syllable after a loud one can still carry the entire number.
    // Lower the onset gate only when the envelope varies like speech. Learn
    // rising noise from steady windows above, not the leading edge of a word.
    const varying = this.recent.length >= 5 && Math.max(...this.recent) > 1.3 * Math.min(...this.recent);
    const threshold = this.started ? Math.max(.0013, 1.36 * this.floor) :
      Math.max(varying ? .0019 : .003, (varying ? 1.5 : 2.6) * this.floor);
    this.frames.push(frame);
    if (!this.started && this.frames.length > 18) this.frames.shift(); // 360 ms pre-roll
    if (rms >= threshold) {
      this.voiced++;
      this.quiet = 0;
      if (this.voiced === 1) this.onsetLow = this.onsetHigh = rms;
      if (this.voiced <= 6) {
        this.onsetLow = Math.min(this.onsetLow, rms);
        this.onsetHigh = Math.max(this.onsetHigh, rms);
        // A fan that switches on after calibration is an abrupt step, but a
        // near-flat first 120 ms. Keep it in pre-roll in case speech follows.
        if (this.voiced === 6 && this.onsetHigh < 1.1 * this.onsetLow) {
          this.floor = (this.onsetLow + this.onsetHigh) / 2;
          this.started = false;
          this.voiced = this.noisy = this.preRoll = 0;
          return;
        }
      }
      if (crossings > .32 * frame.length || clipped > .15 * frame.length) this.noisy++;
      if (!this.started && this.calibrated && this.voiced >= 3) {
        this.started = true;
        this.preRoll = this.frames.length - this.voiced;
      }
    } else if (!this.started) {
      if (rms < this.floor) this.floor = .94 * this.floor + .06 * rms;
      this.voiced = this.noisy = 0;
    } else if (++this.quiet * FRAME_MS >= PAUSE_MS && !this.manual) {
      return 'done';
    }
    // Allow a natural pause to finish after the last possible spoken frame.
    // If speech continues beyond it, the text must be checked before use.
    const duration = this.frames.length - this.preRoll;
    if (this.manual ? duration >= MAX_FRAMES : duration - this.quiet > MAX_FRAMES) {
      return this.valid ? 'too-long' : 'no-speech';
    }
  }
  get valid() {
    return this.voiced >= 6 && this.noisy < this.voiced * .6;
  }
  get clip() {
    // Keep pauses inside a thought but trim trailing silence in either mode.
    // At the limit trim pre-roll first, never the first spoken frame.
    const end = this.frames.length - this.quiet;
    const start = Math.max(0, Math.min(this.preRoll, end - MAX_FRAMES));
    const clip = this.frames.slice(start, Math.min(end + TAIL_FRAMES, start + MAX_FRAMES));
    // A tap can fall between 20 ms windows. Include the last partial frame
    // with zero padding, without extending trimmed silence or exceeding 28 s.
    if (this.position && this.quiet < TAIL_FRAMES && clip.length < MAX_FRAMES) clip.push(this.frame);
    return clip;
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
  if (node?.port) {
    node.port.postMessage?.('stop');
    node.port.onmessage = null;
    node.port.close();
  }
  if (node) {
    node.onaudioprocess = node.onprocessorerror = null;
    node.disconnect();
  }
  source?.disconnect();
  stopTracks(stream);
  if (context && !turn.shared) context.close().catch(() => {});
  turn.node = turn.source = turn.stream = turn.context = null;
}

// Some phones only unlock an AudioContext on a direct user gesture. Keep
// that context across automatic restarts, but stop every mic track before
// uploading or speaking. A new session must start from another tap.
export function createSarvamSession(runtime = globalThis) {
  let context, active;
  function acquire(mic) {
    if (active !== mic) active?.abort();
    active = mic;
    if (!context || context.state === 'closed') {
      context = new (runtime.AudioContext || runtime.webkitAudioContext)();
    }
    return context;
  }
  return {
    create: () => new SarvamRecognition(runtime, acquire),
    close() {
      active?.abort();
      active = null;
      context?.close().catch(() => {});
      context = null;
    }
  };
}

const loadedWorklets = new WeakMap();
const useFallback = new WeakSet();

// Load while the OS is opening the microphone, rather than making the first
// syllable wait for another network round trip after permission is granted.
function prepareWorklet(context, env) {
  if (!context.audioWorklet || !env.AudioWorkletNode || useFallback.has(context)) return false;
  if (!loadedWorklets.has(context)) {
    const load = Promise.resolve().then(() => context.audioWorklet.addModule(import.meta.url))
      .then(() => true, () => false);
    loadedWorklets.set(context, load);
  }
  return loadedWorklets.get(context);
}

async function sendClip(runtime, provider, lang, body, signal) {
  const began=performance.now();
  const result=(payload)=>({provider,elapsed:Math.round(performance.now()-began),...payload});
  const bad=()=>result({error:'speech-failed'});
  const path='/api/speech?lang='+lang+(provider==='elevenlabs'?'&provider=elevenlabs':'');
  if(!['sarvam','elevenlabs'].includes(provider)) return bad();
  try {
    const response=await runtime.fetch(path, {
      method:'POST', mode:'same-origin', redirect:'error', cache:'no-store',
      referrerPolicy:'no-referrer',headers:{'Content-Type':'audio/wav'}, body, signal
    });
    if(response.status===422) return result({error:'no-speech'});
    if(response.status===429) return result({error:'limit'});
    if(response.status!==200) return bad();
    const data=await response.json();
    if(!data || 'error' in data || typeof data.transcript!=='string') return bad();
    const transcript=data.transcript.trim();
    return result(transcript ? {transcript} : {error:'no-speech'});
  } catch { return bad(); }
}

export class SarvamRecognition {
  provider = 'sarvam';
  lang = 'en-IN';
  manual = false;
  constructor(runtime = globalThis, acquire) {
    this.runtime = runtime;
    this.acquire = acquire;
  }

  start() {
    if (this.turn) throw new DOMException('Recognition already started', 'InvalidStateError');
    const turn = this.turn = { provider:this.provider, lang: this.lang, manual: this.manual, shared: Boolean(this.acquire), voice: false };
    this.listen(turn);
  }

  watch(turn, ms, error) {
    this.runtime.clearTimeout(turn.timer);
    turn.timer = this.runtime.setTimeout(() => this.finish(turn, error), ms);
  }

  async listen(turn) {
    const env = this.runtime;
    if (!supportsSarvam(env)) return this.finish(turn, 'speech-failed');
    if (!['hi-IN', 'en-IN'].includes(turn.lang)) return this.finish(turn, 'language-not-supported');
    this.watch(turn, 14000, 'audio-capture');
    try {
      const context = turn.context = this.acquire
        ? this.acquire(this) : new (env.AudioContext || env.webkitAudioContext)();
      // Resume inside the tap gesture. A permission prompt can outlive abort().
      const ready = context.state === 'running' ? undefined : context.resume();
      const permission = env.navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      }).then(stream => {
        if (this.turn !== turn) return stopTracks(stream);
        turn.stream = stream;
        for (const track of stream.getTracks()) {
          track.onended = () => this.finish(turn, 'audio-capture');
        }
      });
      const preparation = prepareWorklet(context, env);
      await Promise.all([ready, permission]);
      if (this.turn !== turn) return;
      turn.input = new Utterance(context.sampleRate, turn.manual);
      turn.source = context.createMediaStreamSource(turn.stream);
      // A slow module fetch must not consume the whole mic startup timeout.
      if (preparation && context.createScriptProcessor) {
        env.clearTimeout(turn.timer);
        turn.timer = env.setTimeout(() => this.fallback(turn), 550);
      }
      const prepared = await preparation;
      if (this.turn !== turn || turn.node || turn.upload || turn.held) return;
      if (prepared) {
        try {
          turn.node = new env.AudioWorkletNode(context, 'naap-capture', {
            channelCount: 1, channelCountMode: 'explicit', outputChannelCount: [1]
          });
          const node = turn.node;
          node.port.onmessage = event => {
            if (node === turn.node) this.samples(turn, event.data);
          };
          node.onprocessorerror = () => {
            if (node !== turn.node) return;
            if (!turn.received) this.fallback(turn);
            else this.finish(turn, 'audio-capture');
          };
        } catch (error) {
          if (this.turn !== turn) return;
          if (!context.createScriptProcessor || turn.node) throw error;
        }
      }
      if (!turn.node) return this.fallback(turn);
      turn.source.connect(turn.node);
      turn.node.connect(context.destination);
      // A connected worklet can still deliver no frames. Do not invite
      // speech until a buffer arrives, even if that first buffer is quiet.
      env.clearTimeout(turn.timer);
      turn.timer = env.setTimeout(() => this.fallback(turn), 2400);
    } catch (error) {
      const denied = ['NotAllowedError', 'SecurityError'].includes(error?.name);
      this.finish(turn, denied ? 'not-allowed' : error?.name === 'NetworkError' ? 'network' : 'audio-capture');
    }
  }

  fallback(turn) {
    if (this.turn !== turn || turn.received || turn.upload) return;
    try {
      const {context, source, node} = turn;
      // Avoid repeating a failed worklet startup on each hands-free turn.
      useFallback.add(context);
      if (node) {
        node.onprocessorerror = null;
        node.port.close();
        node.disconnect();
        source.disconnect();
        turn.node = null;
      }
      turn.node = context.createScriptProcessor(1024, 1, 1);
      turn.node.onaudioprocess = event => this.samples(turn, event.inputBuffer.getChannelData(0));
      source.connect(turn.node);
      turn.node.connect(context.destination);
      this.watch(turn, 3000, 'audio-capture');
    } catch { this.finish(turn, 'audio-capture'); }
  }

  samples(turn, samples) {
    if (this.turn !== turn || turn.upload || turn.held || !samples?.length) return;
    if (!turn.received) {
      turn.received = true;
      this.watch(turn, 25000, 'no-speech');
      this.onstart?.();
      if (this.turn !== turn || turn.upload) return;
    }
    const started = turn.input.started;
    const outcome = turn.input.push(samples);
    if (outcome === 'done') return this.stop();
    if (outcome === 'too-long') return this.limit(turn);
    if (outcome) return this.finish(turn, outcome);
    const input = turn.input;
    if (!started && input.started) {
      // Frame counting is authoritative. If audio callbacks stall, rescue the
      // recorded part for review and release the hardware as a fallback.
      this.runtime.clearTimeout(turn.timer);
      turn.timer = this.runtime.setTimeout(() => this.limit(turn),
        MAX_CLIP_SECONDS * 1000 + (turn.manual ? 0 : PAUSE_MS) + 500);
    }
    if (input.meterFrames * FRAME_MS >= 100) {
      // Display the recent peak on a dB scale from -60 to -12 dBFS.
      const level = Math.min(1, Math.max(0, (20 * Math.log10(input.meterPeak) + 60) / 48));
      input.meterFrames = input.meterPeak = 0;
      this.onlevel?.(level);
    }
    if (this.turn !== turn || turn.upload) return;
    if (!turn.voice && input.valid) {
      turn.voice = true;
      this.onvoicechange?.(true);
    }
  }

  release(turn) {
    if (!turn.context) return;
    releaseMic(turn);
    this.onlevel?.(0);
    if (turn.voice) this.onvoicechange?.(false);
  }

  get held() { return Boolean(this.turn?.held); }

  limit(turn) {
    if (this.turn !== turn || turn.upload || turn.held) return;
    if (!turn.input?.valid) return this.finish(turn, 'no-speech');
    turn.reviewOnly = true;
    if (!turn.manual) return this.stop();
    // Tap-to-send is an explicit choice. Freeze the clip in memory, turn
    // the mic off and wait for Send now or End session, without uploading.
    turn.held = true;
    this.runtime.clearTimeout(turn.timer);
    this.release(turn);
    if (this.turn === turn && turn.held) this.onlimit?.();
  }

  stop() {
    const turn = this.turn;
    if (!turn || turn.upload) return;
    if (!turn.input?.valid) return this.finish(turn, 'no-speech');
    turn.held = false;
    turn.upload = new this.runtime.AbortController();
    this.release(turn);
    if (this.turn !== turn) return;
    this.watch(turn, 22000, 'speech-failed');
    this.onspeechend?.();
    if (this.turn === turn) this.transcribe(turn);
  }

  async transcribe(turn) {
    const audio=wav(turn.input.clip, turn.input.rate);
    turn.input=null;
    const compare=Boolean(this.compareNext?.());
    const peers=[turn.provider];
    if(compare) peers.push(turn.provider==='sarvam'?'elevenlabs':'sarvam');
    const reports=await Promise.all(peers.map(provider=>
      sendClip(this.runtime,provider,turn.lang,audio,turn.upload.signal)));
    if(this.turn!==turn || turn.upload.signal.aborted) return;
    if(compare) this.onComparison?.(reports);
    // Only the explicitly selected service can return a command. Never
    // promote the other transcript, even if the selected service failed.
    const {transcript,error,elapsed}=reports[0];
    this.elapsed=elapsed;
    if(error) return this.finish(turn,error);
    // Even if the captured prefix looks like a complete command or a
    // confirmation, never send it to the ordinary automatic result path.
    if (turn.reviewOnly) return this.finish(turn, 'too-long', transcript);
    // The existing turn collector starts an 8s incomplete-speech timer on
    // onspeechstart. Batch recognition only yields an immutable final.
    const final = Object.assign([{ transcript }], { isFinal: true });
    try { this.onresult?.({ resultIndex: 0, results: [final] }); }
    finally { this.finish(turn); }
  }

  abort() {
    if (this.turn) this.finish(this.turn, 'aborted');
  }

  finish(turn, error, transcript) {
    if (this.turn !== turn) return;
    this.turn = null;
    this.runtime.clearTimeout(turn.timer);
    if (error) turn.upload?.abort();
    this.release(turn);
    turn.input = null;
    if (error === 'aborted') return;
    try { if (error) this.onerror?.(transcript ? { error, transcript } : { error }); }
    finally { this.onend?.(); }
  }
}
