import { createSarvamSession, supportsSarvam, MAX_CLIP_SECONDS } from './sarvam-mic.mjs';

const preference = 'naap.speech-provider.v1';
const modeKey = 'naap.speech-send.v1';

// Both screens use the same buttons. Finishing an utterance must never
// cancel the request if silence already closed it while the user was tapping.
export function speechProvider({ words, onChange, onReady, onEnd }) {
  const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const browser = typeof BrowserRecognition === 'function';
  const row = document.getElementById('provider-controls');
  const fallback = document.getElementById('speech-fallback');
  row.innerHTML = '<div class="voice-language-row"><label for="speech-provider"></label>' +
    '<select id="speech-provider" aria-describedby="provider-note">' +
    '<option value="sarvam">Sarvam</option><option value="browser"></option></select></div>' +
    '<div class="voice-language-row" id="send-options"><label for="send-mode"></label>' +
    '<select id="send-mode"><option value="auto"></option><option value="tap"></option></select></div>' +
    '<p id="provider-note"></p>';
  const select = row.querySelector('select');
  const note = row.querySelector('p');
  const label = row.querySelector('label');
  const options = row.querySelector('#send-options');
  const mode = options.querySelector('select');
  const panel = document.createElement('div');
  panel.id = 'turn-controls';
  panel.hidden = true;
  panel.innerHTML = '<div id="pickup"><progress value="0" max="1" aria-hidden="true"></progress>' +
    '<span id="clip-clock" aria-hidden="true"></span></div><button type="button" id="end-voice"></button>';
  fallback.before(panel);
  const level = panel.querySelector('progress');
  const elapsed = panel.querySelector('#clip-clock');
  const end = panel.querySelector('button');
  end.onclick = onEnd;
  select.options[1].disabled = !browser;
  let enabled = false, started = false, id = 'browser';
  let session, current, timer, statusNode, began = 0, ready = false, phase = '';
  let checking = supportsSarvam();
  try { if (sessionStorage.getItem(modeKey) === 'tap') mode.value = 'tap'; } catch {}
  const manual = () => mode.value === 'tap';

  function choose(next) {
    if (!enabled || (next !== 'sarvam' && !(browser && next === 'browser'))) return;
    id = next;
    try { sessionStorage.setItem(preference, id); } catch {}
    onChange();
  }
  select.onchange = () => choose(select.value);
  mode.onchange = () => {
    try { sessionStorage.setItem(modeKey, mode.value); } catch {}
    onChange();
  };
  fallback.onclick = () => {
    choose('browser');
    select.focus();
  };

  async function probe() {
    if (!checking) return;
    const controller = new AbortController();
    const limit = setTimeout(() => controller.abort(), 10500);
    try {
      const response = await fetch('/api/speech', { mode:'same-origin', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer', signal:controller.signal });
      if (response.status !== 200 || (await response.json())?.available !== true) return;
      enabled = true;
      let preferBrowser = false;
      try { preferBrowser = sessionStorage.getItem(preference) === 'browser'; } catch {}
      if (!browser || (!started && !preferBrowser)) id = 'sarvam';
    } catch {
      // The built-in recognizer and typed commands also work without this route.
    } finally {
      clearTimeout(limit);
      checking = false;
      onReady();
    }
  }

  function name(key) { return key === 'sarvam' ? 'Sarvam' : words('Browser', 'ब्राउज़र'); }

  function render(failed) {
    row.hidden = !enabled;
    fallback.hidden = !(failed && browser && id === 'sarvam');
    if (!enabled) return;
    label.textContent = words('Voice input', 'आवाज़ से लिखें');
    select.options[1].textContent = name('browser');
    select.value = id;
    options.hidden = id !== 'sarvam';
    options.querySelector('label').textContent = words('Send clip', 'क्लिप भेजें');
    mode.options[0].textContent = words('After a pause', 'रुकने पर');
    mode.options[1].textContent = words('Tap to send', 'बटन दबाकर');
    note.textContent = id === 'sarvam'
      ? words('Sarvam transcribes up to 28 seconds at a time. Naap saves no audio. Your browser reads replies aloud.',
              'Sarvam 28 सेकंड तक की आवाज़ लिखता है। Naap ऑडियो सेव नहीं करता। जवाब ब्राउज़र सुनाता है।')
      : words('Your browser handles speech and readback. It may use an online service. Naap saves no audio.',
              'ब्राउज़र आवाज़ पहचानता है और जवाब सुनाता है। वह ऑनलाइन सेवा इस्तेमाल कर सकता है। Naap ऑडियो सेव नहीं करता।');
    fallback.textContent = words('Switch to browser', 'ब्राउज़र चुनें');
  }

  function resetMeter() {
    clearInterval(timer);
    timer = undefined;
    ready = false;
    level.value = 0;
    elapsed.textContent = '';
  }

  function close() {
    current = undefined;
    resetMeter();
    session?.close();
    session = undefined;
  }

  let action, actionLabel, detail, uploadStarted = 0;
  function listening() {
    action.disabled = !ready;
    actionLabel.textContent = ready ? words('Send now', 'अभी भेजें') : words('Speak now', 'अब बोलें');
    if (current?.held) {
      statusNode.textContent=words('Recording paused. Tap Send now to check the words.', 'रिकॉर्डिंग रुकी है। शब्द जाँचने के लिए “अभी भेजें” दबाएँ।');
      if(detail) detail.textContent=words('Clip ready for review.', 'बोलकर दिया नाप जाँचें।');
      return;
    }
    const hint = manual() ? words('Tap Send now when finished.', 'बोलकर “अभी भेजें” दबाएँ।')
                          : words('Pause to send automatically.', 'रुकने पर अपने आप भेज देंगे।');
    if (detail) detail.textContent = hint;
    statusNode.textContent = (ready ? words('Voice detected', 'आवाज़ मिली') : words('Listening…', 'सुन रहे हैं…')) +
      (detail ? '' : ' · ' + hint);
  }

  function paint({ active, status, button, label = button, hint, message }) {
    if (status === 'transcribing' && phase !== status) uploadStarted = performance.now();
    phase = status;
    panel.hidden = !active || id !== 'sarvam';
    mode.disabled = active;
    if (panel.hidden || status !== 'listening') resetMeter();
    if (panel.hidden) {
      if (id === 'sarvam' && status === 'idle' && hint && manual()) {
        hint.textContent = words('Speak, then tap Send now.', 'बोलकर “अभी भेजें” दबाएँ।');
      }
      return;
    }
    end.textContent = words('End session', 'माइक बंद करें');
    panel.querySelector('#pickup').hidden = status !== 'listening';
    action = button;
    detail = hint;
    statusNode = message;
    // The fitting book button has an icon and subtitle. Only change its label.
    actionLabel = label;
    if (status === 'listening') {
      listening();
      return;
    }
    button.disabled = status !== 'speaking';
    if (hint) hint.textContent = words('Wait for “Speak now”.', '“अब बोलें” का इंतज़ार करें।');
    if(status==='checkingSpeech'){
      label.textContent=words('Checking measurements…','नाप जाँच रहे हैं…');
    } else if (status === 'transcribing') {
      const tick = () => {
        const seconds = Math.floor((performance.now() - uploadStarted) / 1000);
        label.textContent = words('Transcribing', 'लिख रहे हैं') + ' · ' + seconds + ' s';
      };
      tick();
      timer = setInterval(tick, 1000);
    } else {
      label.textContent = status === 'speaking' ? words('Skip readback', 'जवाब रोकें') :
        words('Getting ready…', 'तैयार हो रहे हैं…');
    }
  }

  function create() {
    started = true;
    if (id !== 'sarvam') return new BrowserRecognition();
    resetMeter();
    session ??= createSarvamSession();
    const input = current = session.create();
    input.manual = manual();
    input.onlimit = () => {
      if(current!==input || phase!=='listening')return;
      clearInterval(timer);ready=true;
      elapsed.textContent=MAX_CLIP_SECONDS+' / '+MAX_CLIP_SECONDS+' s';
      listening();
    };
    input.onlevel = value => {
      if (current === input && phase === 'listening') level.value = value;
    };
    input.onvoicechange = heard => {
      if (current !== input || phase !== 'listening' || !heard || ready) return;
      ready = true;
      began = performance.now();
      listening();
      const tick = () => {
        const seconds = Math.min(MAX_CLIP_SECONDS, Math.floor((performance.now() - began) / 1000));
        elapsed.textContent = seconds + ' / ' + MAX_CLIP_SECONDS + ' s';
      };
      tick();
      timer = setInterval(tick, 250);
    };
    return input;
  }

  return {
    get available() { return browser || enabled; },
    get checking() { return checking; },
    get enabled() { return enabled; },
    get id() { return id; },
    get sarvam() { return id === 'sarvam'; },
    get canSend() { return id === 'sarvam' && ready && phase === 'listening'; },
    create, close, paint, name, probe, render
  };
}
