import { speechTurns, explicitRepeat } from './speech.mjs';

// One microphone stream per turn. Retire the stream *before* audio playback
// so the spoken invitation to confirm can never be its own confirmation.
// The optional runtime makes recognition, playback and clocks testable.
export function readerVoice({ onTurn, onPartial, onStatus, onFailure, lang, provider }, runtime = globalThis) {
  const Recognition = runtime.SpeechRecognition || runtime.webkitSpeechRecognition;
  const available = () => provider ? provider.available : typeof Recognition === 'function';
  const schedule = (fn, ms) => runtime.setTimeout(fn, ms);
  const cancel = id => runtime.clearTimeout(id);
  const quiet = () => onStatus(available() ? 'idle' : 'unsupported');
  let active = false, mic = null, reply = null, restart, watchdog, uploading = false;
  let epoch = 0;

  const turns = speechTurns({
    schedule, cancel, onPreview: onPartial,
    onIncomplete: () => fail('incomplete', true),
    onTurn(turn) {
      if (!active || reply) return;
      if (turn.suspect) { fail('repeated', true); return; }
      pause();
      const current = epoch;
      let prompt;
      try { prompt = onTurn(/^(?:दोबारा|फिर से) नापो[।.!]*$/u.test(turn.text)?'दोबारा नापो':explicitRepeat(turn.text)); }
      catch { fail('other'); return; }
      if (active && current === epoch) say(prompt);
    }
  });

  function pause() {
    ++epoch;
    cancel(restart);
    cancel(watchdog);
    uploading = false;
    const oldMic = mic;
    mic = null;
    if (oldMic) { try { oldMic.abort(); } catch {} }
    if (reply) {
      reply = null;
      try { runtime.speechSynthesis.cancel(); } catch {}
    }
  }

  function resume() {
    if (!active) { quiet(); return; }
    const current = epoch;
    onStatus('starting');
    // Allow residual output on the speaker to settle before opening the mic.
    restart = schedule(() => { if (current === epoch && active) listen(); }, 320);
  }

  function fail(key, retry = false, transcript) {
    pause();
    if (!retry) { active = false; provider?.close?.(); }
    turns.cancel();
    onFailure(key, transcript);
    resume();
  }

  function listen() {
    if (!active || mic || reply) return;
    try {
      const input = provider ? provider.create() : new Recognition();
      mic = input;
      turns.begin();
      input.lang = lang();
      input.continuous = true;
      input.interimResults = true;
      input.maxAlternatives = 1;
      const watch = (ms, reason) => {
        cancel(watchdog);
        watchdog = schedule(() => { if (mic === input) fail(reason); }, ms);
      };
      const watchBrowser = () => {
        if (provider?.sarvam) return;
        cancel(watchdog);
        watchdog = schedule(() => {
          if (mic === input) fail(turns.pending ? 'incomplete' : 'silent');
        }, 25000);
      };
      watch(15000, provider?.sarvam ? 'sarvam-failed' : 'other');
      input.onstart = () => {
        if (mic !== input) return;
        cancel(watchdog);
        if (provider?.sarvam) watch(62000, 'sarvam-failed');
        else watchBrowser();
        onStatus('listening');
      };
      const held=input.onlimit;
      input.onlimit=()=>{ if(mic===input){cancel(watchdog);held?.();} };
      if (provider?.sarvam) input.onspeechend = () => {
        if (mic !== input) return;
        watch(24000, 'sarvam-failed');
        uploading = true;
        onStatus('transcribing');
      };
      input.onspeechstart = () => { if (mic === input) { watchBrowser(); turns.speaking(); } };
      input.onresult = event => {
        if (mic !== input) return;
        watchBrowser();
        try { turns.accept(event); } catch { fail('incomplete', true); }
      };
      input.onnomatch = () => { if (mic === input) fail('incomplete', true); };
      input.onerror = event => {
        if (mic !== input) return;
        const code = event.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') fail('denied');
        else if (['sarvam-failed','too-long','limit'].includes(code)) fail(code,false,event.transcript);
        else if (code === 'audio-capture' && provider?.sarvam) fail('capture');
        else if (code === 'network') fail('network');
        else if (code === 'no-speech') fail(turns.pending ? 'incomplete' : 'silent');
        else fail('other');
      };
      input.onend = () => {
        if (mic !== input) return;
        mic = null;
        cancel(watchdog);
        if (!turns.pending) { fail('silent'); return; }
        // A final-only turn is still delivered after its quiet interval.
        // An unfinished phrase goes through onIncomplete and is dropped.
        onStatus('checking');
        turns.end(provider?.sarvam);
      };
      input.start();
    } catch (error) {
      fail(['NotAllowedError', 'SecurityError'].includes(error?.name) ? 'denied' : 'other');
    }
  }

  function say(text) {
    pause();
    if (turns.pending) {
      turns.cancel();
      onFailure('incomplete');
    }
    if (!text) { resume(); return; }
    try {
      const output = runtime.speechSynthesis;
      if (!output || typeof runtime.SpeechSynthesisUtterance !== 'function') {
        fail('tts', true);
        return;
      }
      const utterance = new runtime.SpeechSynthesisUtterance(text);
      reply = utterance;
      utterance.lang = lang();
      utterance.onend = () => {
        if (reply !== utterance) return;
        reply = null;
        cancel(watchdog);
        resume();
      };
      utterance.onerror = () => { if (reply === utterance) fail('tts', true); };
      onStatus('speaking');
      watchdog = schedule(() => {
        if (reply === utterance) fail('tts', true);
      }, Math.max(10000, Math.min(60000, text.length * 140 + 3000)));
      output.speak(utterance);
    } catch { fail('tts', true); }
  }

  function start() {
    if (active) return;
    if (!available()) { quiet(); return; }
    pause();
    turns.forget();
    active = true;
    onStatus('starting');
    listen();
  }

  function send() {
    if (!active || !provider?.sarvam || !mic || uploading || reply) return;
    try { mic.stop(); } catch { fail('sarvam-failed'); }
  }

  function stop() {
    const incomplete = turns.pending || uploading;
    active = false;
    pause();
    provider?.close?.();
    turns.forget();
    if (incomplete) onFailure('incomplete');
    quiet();
  }

  return { get available() { return available(); }, active: () => active, start, stop, send, say };
}
