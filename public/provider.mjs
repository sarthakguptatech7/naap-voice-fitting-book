import { SarvamRecognition, supportsSarvam } from './sarvam-mic.mjs';

const preference = 'naap.speech-provider.v1';

// Mount the same control on both pages. The worker never needs the owner's book.
// A capability response cannot change where an already-started mic sends audio.
export function speechProvider({ words, onChange, onReady }) {
  const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const browser = typeof BrowserRecognition === 'function';
  const row = document.getElementById('provider-controls');
  const fallback = document.getElementById('speech-fallback');
  row.innerHTML = '<div class="voice-language-row"><label for="speech-provider"></label>' +
    '<select id="speech-provider" aria-describedby="provider-note">' +
    '<option value="sarvam">Sarvam</option><option value="browser"></option></select></div>' +
    '<p id="provider-note"></p>';
  const select = row.querySelector('select');
  const note = row.querySelector('p');
  const label = row.querySelector('label');
  select.options[1].disabled = !browser;
  let enabled = false, started = false, id = 'browser';

  function choose(next) {
    if (!enabled || (next !== 'sarvam' && !(browser && next === 'browser'))) return;
    id = next;
    try { sessionStorage.setItem(preference, id); } catch {}
    onChange();
  }
  select.onchange = () => choose(select.value);
  fallback.onclick = () => {
    choose('browser');
    select.focus();
  };

  async function probe() {
    try {
      if (!supportsSarvam()) return;
      const response = await fetch('/api/speech', { mode:'same-origin', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer' });
      if (response.status !== 200 || (await response.json())?.available !== true) return;
    } catch { return; }
    enabled = true;
    let preferBrowser = false;
    try { preferBrowser = sessionStorage.getItem(preference) === 'browser'; } catch {}
    if (!browser || (!started && !preferBrowser)) id = 'sarvam';
    onReady();
  }

  function name(key) { return key === 'sarvam' ? 'Sarvam' : words('Browser', 'ब्राउज़र'); }

  function render(failed) {
    row.hidden = !enabled;
    fallback.hidden = !(failed && browser && id === 'sarvam');
    if (!enabled) return;
    label.textContent = words('Voice input', 'आवाज़ से लिखें');
    select.options[1].textContent = name('browser');
    select.value = id;
    note.textContent = id === 'sarvam'
      ? words('Short mic clips go to Sarvam for transcription. Naap saves no audio. Your browser reads replies aloud.',
              'आवाज़ को लिखने के लिए छोटी क्लिप Sarvam को भेजी जाती हैं। Naap ऑडियो सेव नहीं करता। जवाब ब्राउज़र सुनाता है।')
      : words('Your browser handles speech and readback. It may use an online service. Naap saves no audio.',
              'ब्राउज़र आवाज़ पहचानता है और जवाब सुनाता है। वह ऑनलाइन सेवा इस्तेमाल कर सकता है। Naap ऑडियो सेव नहीं करता।');
    fallback.textContent = words('Switch to browser', 'ब्राउज़र चुनें');
  }

  return {
    get available() { return browser || enabled; },
    get enabled() { return enabled; },
    get id() { return id; },
    get sarvam() { return id === 'sarvam'; },
    create() {
      started = true;
      return id === 'sarvam' ? new SarvamRecognition() : new BrowserRecognition();
    },
    name, probe, render
  };
}
