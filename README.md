# Naap · नाप

**A voice-first fitting book for neighbourhood tailors**

Sarthak Gupta · ZwightX AI Labs · Solo finalist, India Runs on Voice · Scaler × Wispr Flow

[Try the practice book](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?practice=1) · [Open your own book](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?book=1) · [Finale walkthrough](docs/finale.md) · [Field checks](docs/field-check.md)

Ravi wants another kurta with the sleeve a quarter inch shorter. The tailor has both hands on the tape. Which number should reach the person stitching each garment?

Naap keeps **22½ inches** on the first slip and **22¼** on the new one. A repeat order gets its own number. An alteration to the same garment gets a new version. The tailor can review the difference before either change becomes permanent in the book.

## Remember a customer-approved fit

Open [sample orders](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?practice=1) and reset the samples. The practice book is separate from the shop book. Each quoted instruction is one turn. The typed command box and mic share the same decision logic.

1. Ask “What’s due today?” or “Aaj kya kaam hai?” Ravi’s kurta is due today. “What should I do first?” sorts unfinished jobs by overdue status and due date. “Ready orders ki list batao” finds work waiting for pickup. “Mark N001 ready” asks separately before changing a status.
2. Open Ravi’s N001. After a try-on, say “Remember this fit as blue Diwali”, then “Confirm”. Only the tailor can record the customer's approval. Naap remembers the exact version of a finished garment. Use Preferred fits to inspect or remove it. An alteration or delivery never approves a new fit on its own.
3. Say “Repeat Ravi’s preferred kurta”. If a name sounds close or matches several fits, select the right slip and version. A repeat carries no phone, old note or date. Or try “Ravi wala Diwali ka blue kurta dikhao” then “Same fitting rakho, length ek inch badha do, white colour mein”.
4. Try “Chest 48”. The original chest stays at 38. Reply “38 hi hai”. Try “Sleeve a quarter inch shorter”, “Read back”, then “Confirm”. The new N003 will have a 22¼″ sleeve. Repeat the preferred kurta again and the draft uses 22½″ from N001.
5. The preferred-fit check can also flag 41″ on a 38″ reference, even if the change happened in small steps. It compares the same garment and measurement basis. A fresh order with the same name can trigger a question but does not automatically inherit a number. The thresholds are heuristics, so confirm every measurement. A dismissed or reloaded session must never authorise a save.

The approval index is kept locally with backups. It is a tailor-entered record, not a digital signature. Search looks at the label and cloth notes using a limited vocabulary of names, colours, fabrics and occasions. No stored customer history is sent to a model for these lookups. Speech transcription still uses the selected speech service. New logic and tests live in `public/shop.mjs`, `public/yaad.mjs`, `public/yaad-search.mjs` and `public/daybook.mjs`.

## Choose the garment

Start a new order and select **Garment**, or say **“New sari for Ravi”**. The picker has 50 illustrated templates. Search in English, Hindi or common Roman spellings. Each piece gets its own slip, so a sari and a blouse can have different dates and alteration histories.

| Try saying | What to check |
| --- | --- |
| “Ravi ke liye nayi saree” | Ravi, with the sari drawing and length, width, waist, drop and pallu. |
| “Length 5.5 metres, width 44, waist 32, drop 40, pallu 42” | Fabric length rounds to 216½ inches. Drop is waist to hem. Pallu is measured from the shoulder. |
| “New jeans for Asha, waist 32, hip 38, inseam 30” | Three values appear in an eight-field jeans draft. The other fields stay empty. |
| “नई टी शर्ट रवि, लंबाई 27, सीना 38, कंधा 17, आस्तीन 8” | Four measurements and a short-sleeve shirt drawing. |

Use full circumferences where relevant. Agree on the measurement basis with the tailor. Enter lengths in inches using quarter-inch increments. For the total **fabric length** of a sari, dhoti, lungi, mundu, dupatta or shawl, labelled voice or text input can specify metres or yards. The app displays the conversion and stores the nearest quarter inch. The keypad and independent tape check use inches. Draped fabric lengths and flares can reach 400 inches. Other values can reach 100 inches.

Switching a measured draft asks before clearing the old readings. The name, delivery date and notes stay. Undo restores the previous draft. Saved orders, alterations and repeats keep their original garment. The drawings illustrate measurement locations and are independent of the sizes entered.

## At the counter

- **Morning** — Filter the order book by Overdue, Due today or Ready. The shop calendar uses India time. Delivered work stays searchable.
- **Returning customer** — Search by name, garment or slip number. Check the old sleeve length and slip ID before pressing **Repeat fit**. **Alter this order** revises the original garment instead. Looking at a saved slip during a fitting leaves the current draft open.
- **First visit** — Start with a name or a labelled measurement. Choose whether you measured the body or the finished garment. When Naap asks for the next measurement, answer with the number alone or name another field. For example, after “New kurta for Meera”, give “40”, “38”, “36”, “17” and “साढ़े बाईस” in separate turns. Verify each prompt and review all five before confirming.
- **Hands on the screen** — Touch a measurement and use the ¼, ½ and ¾ keys. The keypad advances to the next missing field. Use −¼ or +¼ to adjust an existing value. Add cloth details and a promised date.
- **Pickup** — Mark a finished job ready. Mark it delivered after handover. A confirmed alteration returns a finished garment to work. Reopening and status changes preserve the fit history.

The app supports one open fitting at a time. It keeps the book in the current browser. Use Backup to take a copy. Earlier versions of Naap cannot read the new delivered status.

## Does the finished kurta match the right slip?

**[Try the blind sleeve check](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?check=demo) · [हिन्दी में जाँचें](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?check=demo&lang=hi)**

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

Open the [practice book](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?practice=1). The two sample customers are fictional. **Reset samples** restores the practice book without touching the separate personal book. Select a language and start listening in a supported browser, or enter one command at a time in the command field.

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

## Try a fitting

The [home page](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/) shows a fictional fitting in Hindi and English. Select a phrase to try the same measurement logic the book uses. The example has no microphone or messaging access and never opens the shop's records.

In a new fitting, say “New kurta for Ravi, chest 38, waist 36, shoulder 17, sleeve 23.” Say “Length only” and wait for the question. Answer “10, 10 only”. The repeated answer fills Length once, leaving the other four values intact. This deliberately short length is a test input. Say “Read back” to check the draft before confirming.

Straightforward replies stay local after transcription. If just one measurement is missing, or the tailor explicitly names a blank field, a more conversational answer can include that field's key in a request to the existing interpreter. A reply must match the exact number and field independently checked in the browser. Ambiguous or missing numbers require clarification.

## Optional WhatsApp slips

Use [Connect WhatsApp](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?whatsapp=setup) on a personal computer with Node.js and [wacli](https://wacli.sh). Run the downloaded helper in a private terminal, scan the linked-device QR on your phone and use the new Naap tab. The helper accepts the published Naap origin only. Close it with Ctrl+C and unlink the device in WhatsApp to sign out. The unofficial CLI may sync chat data locally. Automated messaging can lead to account restrictions.

With customer permission, enter their mobile number and check it before confirming. When linked, a new confirmed order sends the whole slip, including notes. Drafts, edits, practice orders, reloaded pages and restored orders never trigger a send. After an uncertain response check the chat before sharing manually. Mobile numbers are included in local backups.

## Natural dictation

Try a whole fitting in one turn. “रवि के लिए एक नया कुर्ता बनाना है। इसकी लंबाई चालीस इंच, सीना अड़तीस इंच है, कमर छत्तीस, कंधा सत्रह और आस्तीन की लंबाई साढ़े बाईस इंच रखनी है।” Check the readings 40, 38, 36, 17 and 22½. Named fields can arrive in any order. The single word “length” in “sleeve length” belongs to the sleeve. An explicit trailing note such as “note blue buttons” can travel with a fitting. Undo reverts both together.

Common phrases are parsed locally. For harder phrases such as “Meera ke liye kurta silna hai, 40 lambai rakhni hai, 38 seena, 36 kamar, 17 kandha aur saade baais aasteen”, the fitting book can send the current measurement phrase and the applicable field names to the server for a second reading. This can include a name or measurements you just said or typed. The server uses Gemini 3.1 Flash Lite through OpenRouter with a fixed structured response. It does not receive the saved book or forward the recording for interpretation. Use fictional data for demos.

The browser checks the proposed columns and every number against the original words. It also runs the normal review and large-change checks. The service cannot save a slip, pick a customer record, or confirm a tape reading. When something is unclear or a service times out, edit the words in Type and press Apply. A plausible speech error can still change a draft. Check the readback before confirming.

## Choose how to speak

Open the [fitting book](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?practice=1) or the [independent tape check](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/?check=demo). Open the sliders beside the microphone to change settings. On a configured server and compatible browser, **Voice input** offers **Browser**, **Sarvam** and **ElevenLabs** where available. Select the language. Start the mic, wait for **Speak now** or **Listening**, and give one short instruction. Check the transcript and value before confirming. A microphone command shows which provider heard it.

With Sarvam or ElevenLabs, **After a pause** sends the clip after about 1.3 seconds of quiet. In a noisy room, or if you pause between words, choose **Tap to send** before starting. Watch for the input level and **Voice detected**, then press **Send now** after the last word. A clip can now run for up to 28 seconds. A cut-off phrase is transcribed for editing before it can be applied. In Tap to send mode the microphone stops at the limit and waits for Send now. **End session** discards an unfinished turn. Wait for **Speak now** before the next command. **Skip readback** cuts a long spoken reply short and returns to listening.

In the practice tape check, try “sleeve twenty two and a half” or “आस्तीन साढ़े बाईस इंच”. Check the pending value of 22½ inches, then say “confirm” or “पक्का” as a separate turn. This should flag the earlier sleeve length. Repeat with 22¼ to match the latest slip.

- **Sarvam** sends one short mono WAV after a pause or a tap to Naap’s same-origin server. The server forwards the clip to [Saaras v4](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/overview) for Hindi or Indian English with mixed-language output and a short list of tailoring terms. This is one request per utterance. The screen shows when the mic is paused for transcription. Keep a complete command within 28 seconds. A connection is required.
- **ElevenLabs** uses [Scribe v3](https://elevenlabs.io/docs/api-reference/speech-to-text/convert) with Hindi and English language hints and no audio event tags. Hindi mode asks for spoken number words so the fitting parser can interpret सवा, साढ़े and पौने. English mode asks for digits. The same mic capture, corrections, prompts, readback, verification and confirmation rules apply. The same fixed tailoring vocabulary as Sarvam is sent as repeated keyterms. [ElevenLabs pricing for keyterms](https://elevenlabs.io/docs/api-reference/speech-to-text/convert) adds 20% to the base transcription cost. Names and measurements from the book are never used as hints. Speech recognition and reading replies aloud are separate.
- **Compare next clip** appears in the practice book when both cloud services are configured and a cloud provider is selected. Opt in before starting the mic. One WAV goes to both services, each billed separately. The selected provider alone can supply a command. The other result is for comparison only, even on failure. Time is measured from upload to receipt of the transcript. The comparison waits for both replies, so turn it off for a normal latency test. No audio or comparison history is kept by Naap.
- **Browser** uses the Web Speech API. Support varies by device. If a provider fails, select the other one and repeat the command, or enter it as text. Naap does not resubmit recordings. All three modes use browser readback. Wispr Flow dictation goes through the text field.
- Naap does not save audio. The selected service can process the words you say, including any names spoken aloud. Use fictional examples for a public demonstration. The server receives the audio clip and language for transcription. The separate optional text route receives only the current phrase when local interpretation needs help. The book and order history stay in this browser.
- The hosted demo counts whole seconds rounded up, including attempts sent to the provider, with an aggregate 5,400-second budget and 45 requests per minute. D1 holds one counter row with no speech, transcripts or visitor identifiers. Quota or network errors leave text and browser input available. The local Node server uses the same limits per process. These are app limits, separate from account billing.

## Run locally

Use Node.js 22 or later and run `npm start`, or run `docker compose up --build` with Docker running. Open [localhost on port 8080](http://localhost:8080/?practice=1). Browser recognition and text work without credentials, a database or an environment file. The local and hosted books use separate browser storage.

For the cloud options set SARVAM_API_KEY and/or ELEVENLABS_API_KEY in the server environment. For Node you can also copy `.env.example` to an ignored `.env`, set the key privately and run `node --env-file=.env server.mjs`. For Docker Compose, export the variable in your shell before starting. Restart the server and reload the page. `GET /api/speech?provider=all` reports whether the server is configured. Only a real audio request verifies that the provider accepts the credentials. Keep keys out of public files, URLs and commits.

For optional phrase interpretation set `OPENROUTER_API_KEY` as a separate server secret. It never belongs in the browser. The optional route limits input length, model, output tokens and request duration. The hosted demo allows up to 20 interpretation calls per minute and 350 total across visitors, including failed calls. These are app limits. Provider charges and account limits are separate. A D1 migration keeps only aggregate counts. Without the key the local command engine still works.

The hosted build combines the public files, the bounded routes in `speech-api.mjs` and `interpret-api.mjs` and the Worker in `worker/index.mjs`. For both hosted speech services use `ELEVENLABS_API_KEY` and `SARVAM_API_KEY`, a D1 binding named `DB` and the migrations under `drizzle/`. A static copy of `public/` can use browser speech and text only.

```sh
npm test
npm run build
```

Run `npm test` to verify the current build. The suite uses provider fixtures, audio simulations and a local SQLite budget test. One arithmetic test exhaustively checks 397 possible target values against 397 possible readings on each of five fields, or 788,045 synthetic comparisons. Another checks all 1,985 English decimal field inputs. These are software checks. They do not measure microphone accuracy, correct physical measurement or time saved. In a browser, the text path caught the old sleeve, returned the corrected reading and refused the same code against v2. The cloud browser denied microphone access.

The test suite covers parsing, order history, corrections, simulated speech events, restore validation, the handoff slip, timed tasks and HTTP serving. The build checks the Worker output, including the keyless route and playback of the original demo.

## Speech, storage and evidence

- Browser speech recognition needs a compatible browser, microphone permission and HTTPS or localhost. The browser's speech provider may process audio remotely. Spoken readback depends on installed voices. The cached interface does not guarantee offline recognition.
- Wispr Flow or device dictation can enter text in the command field. Naap counts it as text because the app cannot identify which keyboard or dictation tool supplied it.
- Records and drafts live in this browser on this device. Clearing storage can erase them. Keep JSON backups private. Restore validates a file and offers a preview in an empty book. There is no account, cloud sync or tamper-proof history.
- The [Round 2 recording](https://naap-voice-lab.sarthakgupta496399.chatgpt.site/demo) and [YouTube copy](https://www.youtube.com/watch?v=czOCOmgl-II) show the earlier text-command workflow with AI narration. Live microphone accuracy, spoken readback on the judging laptop and time saved in real shops still need direct measurement.

## Speech verification notes

In a small development check, eight synthetic clips were replayed through both hosted services. The first returned transcript produced the expected outcome in six cases with the tuned ElevenLabs setup and five with Sarvam. We checked a full fitting, a request for a preferred kurta, a chest recheck, a relative adjustment and four fractional sleeve readings. Both missed a difficult mixed-language clip and needed help with a customer name. These clips also informed tuning. They cannot establish accuracy on new speakers or in a noisy shop.

The practice book's optional comparison sends the next clip to both services. Only the chosen transcript can affect the order. The second transcript is for inspection, even when the first one fails. Browser recognition remains an independent live test.

### Earlier sleeve tests

An English synthetic sleeve reading and two Hindi readings from a speech synthesizer passed through the live API and reached the correct 22½ or 22¼ review states. Three rougher synthetic Hindi or mixed-language samples returned unsuitable transcripts, which the tape reader refused. This is a small integration check. Validate accents, room noise and end-to-end latency with the actual demonstration microphone. A valid but misheard value can still pass. Keep the separate human confirmation.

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
