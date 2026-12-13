// Each SpeechRecognition instance owns a result list. Only an immutable final
// result at a new index may contribute to a turn. Partial results are display-only.
export function speechTurns({ onTurn, onPreview, onIncomplete, delay = 1150,
  schedule = setTimeout, cancel = clearTimeout }) {
  let stream = 0, seen = new Set(), parts = [], timer, lastTurn = null;
  let partial = '', waiting = false, serial = 0, epoch = 0;

  function disarm() {
    ++epoch;
    cancel(timer);
  }
  function reset() {
    disarm();
    parts = [];
    partial = '';
    waiting = false;
    onPreview('');
  }
  function watchIncomplete() {
    disarm();
    const expected = epoch;
    timer=schedule(()=>{
      if(expected!==epoch) return;
      reset();
      onIncomplete();
    },8000);
  }
  function arm(closedClip = false) {
    disarm();
    if(partial || waiting) { watchIncomplete(); return; }
    if (!parts.length) return;
    const expected = epoch;
    timer = schedule(() => {
      if (epoch !== expected) return;
      const text = parts.map(p => p.text).join(' ').replace(/\s+/gu,' ').trim();
      const id = parts.map(p => p.id).join('/');
      const first = parts[0].stream;
      reset();
      if (!text) return;
      const fingerprint = text.toLowerCase().normalize('NFKC').replace(/[\s,!?।.]+$/gu,'');
      // A restart has no provider ID shared with the old session. Treat only
      // the matching first instruction as uncertain. Never apply it silently.
      const suspect = first !== lastTurn?.stream && fingerprint === lastTurn?.fingerprint;
      const turn = { id, text, suspect, sequence: ++serial };
      if (!suspect) lastTurn = {fingerprint, stream:first};
      onTurn(turn);
    },closedClip ? 0 : delay);
  }
  return {
    begin() { stream++; seen = new Set(); },
    speaking() {
      waiting = true; watchIncomplete();
    },
    accept(event) {
      const interim = [];
      const previousCount = parts.length;
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (seen.has(i)) continue;
        const text = result[0]?.transcript?.trim();
        if (!text) continue;
        if (!result.isFinal) {
          interim.push(text);
        } else {
          seen.add(i);
          parts.push({ id:stream + '.' + i, stream, text });
        }
      }
      // Replayed finals and empty updates cannot resolve an unfinished correction.
      if (parts.length === previousCount && !interim.length) return;
      partial = interim.join(' ');
      waiting = false;
      onPreview([...parts.map(p => p.text),partial].join(' ').trim());
      arm();
    },
    end(closedClip = false) {
      if (partial || waiting) {
        reset();
        onIncomplete();
      } else if (parts.length) arm(closedClip);
    },
    get pending() { return Boolean(parts.length || partial || waiting); },
    // Abandon partial input when a physical control takes over or audio fails.
    cancel() { reset(); },
    forget() { reset(); lastTurn = null; }
  };
}

// A recognizer sometimes repeats a final phrase within one assembled turn.
// Repeated, conflicting fields must reach the validator, never be split into
// sequential mutations. A fresh command must be deliberate after a restart.
export function explicitRepeat(text) {
  const stripped = text.replace(/^(?:again|repeat that change|फिर से|दोबारा|dobara)[,।\s]+/iu,'').trim();
  return stripped || text;
}
