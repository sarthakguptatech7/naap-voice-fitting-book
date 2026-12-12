# Naap build record

All dates use Asia/Kolkata. Created 28 November 2026.

## Scope and provenance

- An original Scaler × Wispr Flow hackathon entry, created during the event period.
- The app was designed for a Hindi-speaking tailor's kurta measurement, correction, confirmation and versioned work-slip flow.
- ChatGPT provided research, original implementation and writing assistance. Existing commercial products were studied as context, not copied.
- The participant's Wispr Flow account is registered and verified for the hackathon. A project-specific Flow dictation contribution remains to be documented.

## Finale preparation · 12 December 2026

- Added a separate practice book, repeat orders pinned to a source version, measurement basis and work notes, bilingual comparisons, and a single-job slip for printing, copying or sharing.
- Added clarification turns and self-correction, incomplete-speech and duplicate guards, a validated backup preview and restore into an empty book, and a timed practice task with four independent checks.
- Ran 206 automated checks successfully. Speech tests used simulated recognition events.
- In a browser, repeated the first practice order using text, corrected the sleeve in Hindi to 22¼, checked the unsupported unit path, reviewed, saved and reloaded. The original still showed 22½. Checked the contents of a copied work slip and selection between two orders for Ravi.
- In a separate timed text attempt, selected chest +½. An ambiguous increase prompted clarification. Entering 38.5 and reviewing and confirming produced a separate slip and four passing checks. The result recorded five text commands, no microphone commands, no command controls and one clarification.
- The browser denied microphone access. The fallback worked, but no live recognition, spoken playback, shop performance or time-saving result is claimed. The [field sheet](field-check.md) is blank for observed trials.

## Round 2 checks completed

- Static server test passed: main page, health endpoint, module MIME type, source confinement and unsupported methods.
- All 160 automated checks passed: 159 command/state tests and one server acceptance test. The natural Hinglish sequence in the entry exposed missing command variants during integration; the parser was repaired and the sequence was added to the regression checks. The published English shorten/shorter and lengthen/longer phrases also have regression checks, including rejection when no baseline measurement exists.
- The static build completed successfully.
- The public site was opened successfully without signing in.
- The [public GitHub source](https://github.com/sarthakguptatech7/naap-voice-fitting-book) at commit `2f76d4cefe016d2696ae26b0746bd7da7c0eea45` was compared with the prepared upload using Git blob hashes and byte lengths. All 23 files matched exactly, including the five files entered through GitHub's editor; no missing files, extra files or formatting differences were found.
- [Verify Naap run 46081631192](https://github.com/sarthakguptatech7/naap-voice-fitting-book/actions/runs/46081631192) completed successfully in 29 seconds at that commit. It ran the 160 checks and static build, started the real Docker Compose service without secrets, and checked the health endpoint, main page and command-engine asset.
- All three Round 1 activities passed their quality checks, unlocking Round 2.
- Round 2 was submitted and verified at **5:22 am IST on 28 November 2026**. The portal initially showed **Under review**. All submission checks were confirmed for Naap, the **Livelihoods and small business** theme, **Uttar Pradesh**, and an extension of the Round 1 idea, with the public repository, published YouTube video, uploaded pitch PDF and live application URL accepted.
- Browser acceptance with explicitly labelled text input passed: create Ravi's kurta (40, 38, 36, 17, 22.5 inches), shorten the sleeve by half an inch, review, confirm once, reject a duplicate save, alter to 23 inches, review and confirm version 2, and display both versions in the work-slip history.
- Reload preserved the confirmed version and input-source label. Hindi interface labels and language selection were checked in the browser.
- A JSON backup downloaded from the public app was inspected successfully: one sample order, `N001`, preserving a 22.5-inch sleeve in version 1 and a 22-inch sleeve in version 2.
- The work-slip dialog was visually inspected. A native print dialog was not available in the cloud browser, so physical/PDF print output is not claimed as verified.
- The browser's speech-synthesis service was unavailable during review; the app displayed its written-readback fallback instead of claiming playback succeeded.
- The final demonstration recording is 2:34, with 304 spoken words across English and Hindi. It uses real UI text-command interactions with AI-generated English narration (Neerja) and Hindi command audio (Swara). The narration is separate from the app's microphone and speech-synthesis services.
- The video was [published publicly on YouTube](https://www.youtube.com/watch?v=czOCOmgl-II) on Sarthak Gupta's `@Sarthak.insight` channel. Its public page shows 2:34. The upload includes 41 timed caption entries in English (India), retaining Hindi words; AI use was disclosed, with no paid promotion and the video marked not made for kids.
- The [direct public watch page](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/demo) is deployed and browser playback was verified. `/demo.html` redirects to `/demo`, serving the 5,505,576-byte recording from `/demo.mp4`. The browser reported a duration of 154.133333 seconds and `readyState: 4`; native playback advanced to 4.158629 seconds with `error: null`. The page identifies AI narration, text commands and sample data. The successful 160-check CI run above covers the published application base.
- The final pitch PDF contains 10 slides, selectable text and primary-source links. Every exported slide was visually inspected.
- No paid model API credentials or environment file are required by the application architecture.

## Checks still pending

- Real-device Hindi/Hinglish microphone recognition and spoken readback.
- A documented project-specific Wispr Flow dictation contribution.
- Complete YouTube playback verification. Publication is confirmed, but its player remained at `readyState: 0` after a reload, with no reported error or failed request.

## Evidence boundaries

- The AI-narrated text-command recording demonstrates the interface and command engine; it is not a live-microphone or real-user test.
- A test definition is not a test result.
- Naap was shortlisted for the in-person finale.
- A proposed pilot is not completed user research.
