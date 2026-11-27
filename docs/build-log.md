# Naap build record

All dates use Asia/Kolkata. Created 28 November 2026.

## Scope and provenance

- An original Scaler × Wispr Flow hackathon entry, created during the event period.
- The app was designed for a Hindi-speaking tailor's kurta measurement, correction, confirmation and versioned work-slip flow.
- ChatGPT provided research, original implementation and writing assistance. Existing commercial products were studied as context, not copied.
- Genuine Wispr Flow development input: pending a documented contribution from the participant.

## Actual checks completed

- Static server test passed: main page, health endpoint, module MIME type, source confinement and unsupported methods.
- All 160 automated checks passed: 159 command/state tests and one server acceptance test. The natural Hinglish sequence in the entry exposed missing command variants during integration; the parser was repaired and the sequence was added to the regression checks. The published English shorten/shorter and lengthen/longer phrases also have regression checks, including rejection when no baseline measurement exists.
- The static build completed successfully.
- Public site deployment succeeded. The latest source fixes still require a fresh deployment before the hosted build can be described as matching this revision.
- All three Round 1 activities passed their quality checks. This does not establish shortlisting or Round 2 submission.
- Browser acceptance with explicitly labelled text input passed: create Ravi's kurta (40, 38, 36, 17, 22.5 inches), shorten the sleeve by half an inch, review, confirm once, reject a duplicate save, alter to 23 inches, review and confirm version 2, and display both versions in the work-slip history.
- Reload preserved the confirmed version and input-source label. Hindi interface labels and language selection were checked in the browser.
- The work-slip dialog was visually inspected. A native print dialog was not available in the cloud browser, so physical/PDF print output is not claimed as verified.
- The browser's speech-synthesis service was unavailable during review; the app displayed its written-readback fallback instead of claiming playback succeeded.
- The final pitch PDF contains 10 slides, selectable text and primary-source links. Every exported slide was visually inspected.
- No paid model API credentials or environment file are required by the application architecture.

## Checks still pending

- Real-device Hindi/Hinglish microphone recognition and spoken readback.
- Clean Docker Compose runtime check. Docker is not installed in the current execution workspace; a GitHub Actions check is prepared.
- Public source upload, a refreshed hosted demonstration matching the latest source, and a YouTube recording.

## Evidence boundaries

- A text/example-command test is not a successful microphone test.
- A public repository or deployed demo is not a submitted hackathon entry.
- A test definition is not a test result.
- A successful Round 1 quality check is not a shortlist decision.
- A proposed pilot is not completed user research.
