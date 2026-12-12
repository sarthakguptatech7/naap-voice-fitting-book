# Naap · नाप

**A voice-first fitting book for neighbourhood tailors**

Sarthak Gupta · ZwightX AI Labs · Solo finalist, India Runs on Voice · Scaler × Wispr Flow

[Try the practice book](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?practice=1) · [Open your own book](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/) · [Finale walkthrough](docs/finale.md) · [Field checks](docs/field-check.md)

Ravi wants another kurta with the sleeve a quarter inch shorter. The tailor has both hands on the tape. Which number should reach the person stitching each garment?

Naap keeps **22½ inches** on the first slip and **22¼** on the new one. A repeat order gets its own number. An alteration to the same garment gets a new version. The tailor can review the difference before either change becomes permanent in the book.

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

The test suite covers parsing, order history, corrections, simulated speech events, restore validation, the handoff slip, timed tasks and HTTP serving. The build copies the public app into `dist/` for static hosting.

## Speech, storage and evidence

- Browser speech recognition needs a compatible browser, microphone permission and HTTPS or localhost. The browser's speech provider may process audio remotely. Spoken readback depends on installed voices. The cached interface does not guarantee offline recognition.
- Wispr Flow or device dictation can enter text in the command field. Naap counts it as text because the app cannot identify which keyboard or dictation tool supplied it.
- Records and drafts live in this browser on this device. Clearing storage can erase them. Keep JSON backups private. Restore validates a file and offers a preview in an empty book. There is no account, cloud sync or tamper-proof history.
- The [Round 2 recording](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/demo) and [YouTube copy](https://www.youtube.com/watch?v=czOCOmgl-II) show the earlier text-command workflow with AI narration. Live microphone accuracy, spoken readback on the judging laptop and time saved in real shops still need direct measurement.

## Explore the project

| File | What to look for |
| --- | --- |
| [Command engine](public/core.mjs) | Numeric grammar, corrections, clarification, confirmation, repeat orders and revision history |
| [Speech handling](public/speech.mjs) | Recognition events, partial results and duplicate handling |
| [App](public/app.mjs) · [Language labels](public/labels.mjs) | Input, coaching, review, persistence and bilingual controls |
| [Backups](public/backup.mjs) · [Work slips](public/slip.mjs) · [Practice checks](public/trial.mjs) | Recovery, single-job handoff and independently checked tasks |
| [Tests](tests/) · [Server](server.mjs) | Reproducible checks and local serving |
| [Build log](docs/build-log.md) · [Evidence](docs/evidence.md) · [Round 1](docs/round-1.md) | What was verified, source links and the original pitch |
