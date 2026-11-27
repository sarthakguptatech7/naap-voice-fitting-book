# Naap

## A fitting book you can talk to

Naap is a focused voice-first notebook for a neighbourhood tailor. Record five kurta measurements, correct one value, review the record, and confirm a garment-specific work slip. A later fitting change creates a new version while the original measurements remain available.

Built for **India Runs on Voice, Scaler × Wispr Flow**, November 2026. Author: **Sarthak Gupta, ZwightX AI Labs**.

### Run it

```sh
docker compose up --build
```

Open **http://localhost:8080**. No `.env`, API key, account, database or dependency-install step is needed. Docker must be installed and its engine running. Port 8080 must be free.

Or use Node 22 or later:

```sh
npm start
```

The dependency-free Node server serves exactly the files in `public/`. `npm run build` copies those same files into `dist/` for static HTTPS hosting.

### A short walkthrough

1. Open the app and start a new fitting. Demonstration records and example-command controls are labelled as examples.
2. Start a listening session in a supported browser, or dictate into the command box with Wispr Flow or your keyboard's dictation.
3. Record a customer and five measurements in inches: length, chest, waist, shoulder and sleeve.
4. Correct a field. An absolute value and a relative alteration are different operations.
5. Request readback, then confirm. Changes after readback require another review.
6. Retrieve the order. A revision preserves earlier confirmed snapshots.
7. Print the work slip or export a JSON backup.

Try this sequence in the command box or through a supported dictation service:

```text
Ravi ka naya kurta. Lambaai chalis, seena adtees, kamar chhattis, kandha satrah, aasteen saadhe baais inch.
aasteen aadha inch kam karo
Naap padhkar sunao
Haan, save karo
Ravi ka kurta dikhao
```

This creates a kurta record with a 22.5-inch sleeve, changes the sleeve to 22 inches, reviews the record, saves once, and retrieves it. The prototype supports a bounded vocabulary. It does not infer a cutting pattern, fit or seam allowance from the supplied numbers.

### Why the correction matters

With a sleeve currently at 22.5 inches:

| Instruction | Result |
| --- | --- |
| Set sleeve to 22 inches | 22 inches |
| Shorten sleeve by half an inch | 22 inches |
| Set sleeve to half an inch | Requires validation; never treated as a relative edit |

The interface keeps unconfirmed changes separate from the saved work slip. Repeated confirmation cannot create duplicate orders. Ambiguous customer names require clarification. Each confirmed revision keeps the earlier snapshot.

### Speech, privacy and storage

- Browser speech recognition depends on browser support, permission, language availability and network conditions. Microphone recognition on remote sites normally needs HTTPS. Localhost is suitable for local testing.
- Browser recognition may send audio to its speech provider. Naap does not implement its own audio recording store and does not promise offline speech.
- Browser text-to-speech depends on installed voices. The written record stays visible if a suitable voice is unavailable.
- The visible command box supports Wispr Flow, device dictation and manual entry through the same parser. Example-command buttons test the command flow; they are not evidence of microphone recognition.
- Records stay in this browser's local storage. There is no cloud account or multi-device sync. Clearing browser data or losing the device can lose records, so use the JSON backup.
- The application preserves versions in ordinary local data. This is useful edit history, not a tamper-proof audit system.
- Sample names and orders are fictional. Use fictional data when reviewing a public demo.

### Verification

```sh
npm test
npm run build
```

The published application base passed all 160 automated checks: 159 command/state checks and one static-server check. The text-input journey above was also exercised through the actual browser interface, including a second confirmed version and persistence after reload.

The public site opens without signing in. The [public source](https://github.com/sarthakguptatech7/naap-voice-fitting-book) at commit `2f76d4cefe016d2696ae26b0746bd7da7c0eea45` matches all 23 files in the prepared upload exactly. [Verify Naap run 46081631192](https://github.com/sarthakguptatech7/naap-voice-fitting-book/actions/runs/46081631192) passed, including Docker Compose startup without secrets and checks of the health endpoint and served application files. All three Round 1 activities passed their quality checks. See `docs/build-log.md` for the verification record.

**Round 2 is submitted and verified.** The portal recorded verification at **5:22 am IST on 28 November 2026** and shows **Under review**. The repository, YouTube video, pitch PDF and live application were accepted with all submission checks confirmed. The shortlist decision is not yet known.

### Demonstration recording

The final recording is **2:34** with **304 spoken words across English and Hindi**. It pairs a real UI text-command walkthrough with AI-generated English narration using Neerja and Hindi command audio using Swara, showing capture, correction, on-screen review, confirmation and version history. Live microphone recognition and device-spoken readback remain unvalidated; the cloud browser used the written review fallback.

**Verified direct watch page:** [Watch the Naap walkthrough](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/demo). The deployed page loaded the recording and native video playback started successfully without an error. `/demo.html` redirects to this canonical `/demo` page.

**Published on YouTube:** [Watch Naap on YouTube](https://www.youtube.com/watch?v=czOCOmgl-II). The public page shows **2:34**, with 41 timed caption entries imported for English (India), including the Hindi words. YouTube playback remains unverified because its player continued buffering after a reload.

### Files

| File | Purpose |
| --- | --- |
| `public/core.mjs` | Explicit command parsing, numeric handling and record state |
| `public/app.mjs` | Voice input, readback, local storage and interface |
| `public/styles.css` | Responsive fitting-workbook layout |
| `server.mjs` | Dependency-free static server and health endpoint |
| `docker-compose.yml` | One-command local startup |
| `tests/` | Behaviour and server checks |
| `docs/round-1.md` | Prepared idea, build prompt and impact answers |
| `docs/evidence.md` | Sources and boundaries for market and product claims |
| `docs/build-log.md` | Actual development and verification evidence |

### Development and next validation

The original implementation was created for this entry with ChatGPT coding assistance. The participant's Wispr Flow account is registered and verified for the hackathon. A project-specific Flow dictation contribution remains to be documented, alongside real-device microphone and spoken-readback checks.

The proposed next step is a free five-shop pilot in Shahjahanpur, observing capture, correction, retrieval and work-slip handoff. No interviews, adoption, accuracy percentage or time savings are claimed. Existing tailoring products offer voice features; Naap's design focus is a complete, checked fitting interaction.
