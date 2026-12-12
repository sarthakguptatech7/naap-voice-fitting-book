# Naap · नाप

**A voice-first fitting book for neighbourhood tailors**

Sarthak Gupta · ZwightX AI Labs · Solo finalist, India Runs on Voice · Scaler × Wispr Flow

[Try the practice book](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?practice=1) · [Open your own book](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/) · [Finale walkthrough](docs/finale.md) · [Field checks](docs/field-check.md)

Ravi wants another kurta with the sleeve a quarter inch shorter. The tailor has both hands on the tape. Which number should reach the person stitching each garment?

Naap keeps **22½ inches** on the first slip and **22¼** on the new one. A repeat order gets its own number. An alteration to the same garment gets a new version. The tailor can review the difference before either change becomes permanent in the book.

## Does the finished kurta match the right slip?

**[Try the blind sleeve check](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?check=demo) · [हिन्दी में जाँचें](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?check=demo&lang=hi)**

The tailor has two orders for Ravi. A worker has one garment and a measuring tape. The worker reads the tape before the screen reveals the target. Naap compares a finished garment with the exact version of its slip and flags a number that matches the older job. The tailor decides whether the difference matters.

1. Open the fictional check, press **Start mic** and wait for the listening indicator. Say `Sleeve twenty two and a half` or `आस्तीन साढ़े बाईस`. A text field is always available.
2. Say `Confirm` in a separate turn. The tape reads 22½″, which matches N001 and differs from N003 by +¼″. Check the tag and the measurement endpoints.
3. Say `Measure again`, then `22.25`, then `Confirm`. The sleeve now matches. Four other fields still need checking. Try `Next`, or name a field.
4. Choose **Return readings to tailor** to copy a code containing the first and latest confirmed readings per measured field. Neither order changes.

### Try your own values on a second phone

Make a repeat in the practice book below. Choose **Finished kurta** only when the values describe the finished garment. New and reset samples identify Ravi's first kurta this way. Older saved records are left untouched. Save the order, then use **Check garment** or say `Check garment`. Open the link or scan the QR code on the hosted site. On localhost, open the check on the same device.

The tablet or phone shows fields changed from a comparable earlier version first. The tailor pastes the worker's return code into the saved slip's **Check garment** panel. Naap recomputes the differences and rejects mismatched orders, changed versions and incompatible snapshots. Try an alteration and paste the earlier return code again. A new version needs a new check. The worker cannot see subsequent revisions through an existing link.

**Privacy and limits.** Only share with the intended worker. The link contains encoded dimensions, slip numbers and versions, with previous measurements only for changed fields. Names, delivery dates, notes and other customers stay out. Anyone with a link can decode it. The target is hidden in the interaction, not encrypted. The checksum detects copying errors and does not authenticate the person, shop or garment. The independent reader keeps results in memory. The return code is a manual handoff. Agree on the same endpoints and on flat widths versus full girth before measuring. The diagram only identifies the field. Body and unspecified measurements cannot be used as finished targets.

### What happens when speech is unclear?

On a repeat with chest 38, try `increase chest 40`. The draft stays at 38 until the tailor gives an absolute value or says `keep previous`. Changes above four inches or 20% of a known value get an extra question. These thresholds are prototype choices. A smaller but wrong value can still pass, so review and confirmation remain separate.

## Try a fitting

Open the [practice book](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?practice=1). The two sample customers are fictional. **Reset samples** restores the practice book without touching the separate personal book. Select a language and start listening in a supported browser, or enter one command at a time in the command field.

| Say or enter | Check |
| --- | --- |
| `Repeat order one` | Ravi's new draft references N001. The old note and due date stay with the old job. |
| `Sleeve half an inch shorter, actually just a quarter` | Only the final adjustment applies. Compare 22½ with 22¼. |
| `Finished garment measurements` | The measurement basis appears on the slip. |
| `नोट नीले बटन लगाएँ` | The new work note asks for blue buttons. |
| `Read back` | Check the name, all five values, the basis and the note. |
| `Confirm` | In a fresh practice book the new slip is N003. N001 still shows 22½. |
| `Show Ravi` | Choose between the two jobs by number or position. |

Try the correction in Hindi with `आस्तीन आधा इंच कम, नहीं सिर्फ एक चौथाई इंच कम`. Try `Sleeve 60 cm` after review. Naap should preserve the previous value and require a fresh review. Use `Edit order N001` for a change to the first garment.

### Let someone else set the task

In practice mode, choose **Timed fitting**, select one of the five fields and an adjustment, then start. The first confirmed save stops the timer. Inspect whether the source stayed intact, the new order refers to it, the chosen field changed correctly and the other four stayed the same.

The result separates microphone commands, submitted text and command controls. It includes clarifications and speech errors. These counts cover the current attempt and do not count every tap. Use the [paired observation sheet](docs/field-check.md) for a real comparison with paper.

## Start a new fitting

Open an empty book and try these separate turns with the supported Hindi, Hinglish and English vocabulary.

```text
Ravi ka naya kurta. Lambaai chalis, seena adtees, kamar chhattis, kandha satrah, aasteen saadhe baais inch.
aasteen aadha inch kam karo
Naap padhkar sunao
Haan, save karo
Ravi ka kurta dikhao
```

Naap records length, chest, waist, shoulder and sleeve in inches. State whether the values describe the body or the finished garment. Where a flat width could be confused with a circumference, record the convention in the note and verify it with the person stitching. The tailor still decides ease, seam allowance, pattern and fit. Review the slip before sharing, copying or printing it.

## Run locally

Use Node.js 22 or later and run `npm start`, or run `docker compose up --build` with Docker running. Open [localhost on port 8080](http://localhost:8080/?practice=1). No application dependencies, API credentials, database or environment file are required. The local and hosted books use separate browser storage.

```sh
npm test
npm run build
```

The 13 December build passed **255 automated tests**. One arithmetic test exhaustively checks 397 possible target values against 397 possible readings on each of five fields, or 788,045 synthetic comparisons. Another checks all 1,985 English decimal field inputs. These are software checks. They do not measure microphone accuracy, correct physical measurement or time saved. In a browser, the text path caught the old sleeve, returned the corrected reading and refused the same code against v2. The cloud browser denied microphone access.

The test suite covers parsing, order history, corrections, simulated speech events, restore validation, the handoff slip, timed tasks and HTTP serving. The build copies the public app into `dist/` for static hosting.

## Speech, storage and evidence

- Browser speech recognition needs a compatible browser, microphone permission and HTTPS or localhost. The browser's speech provider may process audio remotely. Spoken readback depends on installed voices. The cached interface does not guarantee offline recognition.
- Wispr Flow or device dictation can enter text in the command field. Naap counts it as text because the app cannot identify which keyboard or dictation tool supplied it.
- Records and drafts live in this browser on this device. Clearing storage can erase them. Keep JSON backups private. Restore validates a file and offers a preview in an empty book. There is no account, cloud sync or tamper-proof history.
- The [Round 2 recording](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/demo) and [YouTube copy](https://www.youtube.com/watch?v=czOCOmgl-II) show the earlier text-command workflow with AI narration. Live microphone accuracy, spoken readback on the judging laptop and time saved in real shops still need direct measurement.

## Explore the project

| File | What to look for |
| --- | --- |
| [Tape check](public/check.mjs) · [Reader](public/reader.mjs) · [Tests](tests/check.test.mjs) | Order and version checks, blind comparison, first and latest readings and returning observations |
| [QR encoder](public/qr.mjs) · [Handoff](public/pass.mjs) · [Reader audio](public/reader-voice.mjs) | Local QR generation, comparing on the tailor’s device and separate spoken turns |
| [Command engine](public/core.mjs) | Numeric grammar, corrections, clarification, confirmation, repeat orders and revision history |
| [Speech handling](public/speech.mjs) | Recognition events, partial results and duplicate handling |
| [App](public/app.mjs) · [Language labels](public/labels.mjs) | Input, coaching, review, persistence and bilingual controls |
| [Backups](public/backup.mjs) · [Work slips](public/slip.mjs) · [Practice checks](public/trial.mjs) | Recovery, single-job handoff and independently checked tasks |
| [Tests](tests/) · [Server](server.mjs) | Reproducible checks and local serving |
| [Build log](docs/build-log.md) · [Evidence](docs/evidence.md) · [Round 1](docs/round-1.md) | What was verified, source links and the original pitch |
