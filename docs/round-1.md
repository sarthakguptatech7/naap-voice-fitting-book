# Naap — Round 1 submissions

## Activity 1 — Idea

Naap is a fitting book you can talk to. It helps neighbourhood tailors record, correct and retrieve a customer's measurements while keeping their hands on the measuring tape.

The first users would be Hindi-speaking independent tailors in Shahjahanpur and similar towns. During each measuring or fitting session, the tailor must stop to write, ask a helper to remember numbers, or leave corrections in scattered notes. A small change can also get lost when the person taking the measurements hands the garment to another person for stitching. A paper notebook is cheap and familiar; a replacement must make this particular task easier.

A tailor starts a listening session and says: "Ravi ka naya kurta. Lambaai chalis, seena adtees, kamar chhattis, kandha satrah, aasteen saadhe baais inch." Naap creates a pending garment record and places each number beside the right measurement. The customer name, garment and units stay visible.

The tailor can then say "aasteen aadha inch kam karo." Naap treats that as a reduction from the existing value, not a new half-inch sleeve. "Aasteen bais inch karo" instead sets an exact value. If the instruction is unclear, it asks for clarification rather than guessing. The tailor asks it to read the record aloud, corrects any mistaken field, and confirms before it saves.

The saved order becomes a readable work slip for the person stitching it. Later, "Ravi ka kurta dikhao" retrieves it. If more than one order matches, Naap asks which one. Changes to a confirmed order create a new version, keeping the original measurements available. Undo protects against an accidental correction.

Voice is the main interface because measuring already occupies both hands. Dictation alone produces a sentence; Naap turns that sentence into a checked, garment-specific record and supports the corrections needed to finish the task without returning to a keyboard.

The prototype will focus on one complete kurta workflow in Hindi, Hinglish and English. Records stay on the device with an exportable backup; browser speech may require internet. Our next validation step is observing five local tailors use it in real sessions, not assuming that voice automatically earns their trust.

## Activity 2 — Prompt

Build Naap, a working voice-first fitting notebook for a Hindi-speaking independent tailor. The tailor is holding a measuring tape or adjusting a garment; the main task must be possible through speech after starting a listening session. Use plain HTML, CSS and JavaScript modules, a small Node static server, and Docker Compose. The app must open without an API key, account, database setup or .env file. Do not build a generic chatbot or a full tailoring ERP.

Scope one garment: a kurta. An order contains customer name, garment, length, chest, waist, shoulder and sleeve, all explicitly shown in inches. Include an optional delivery date and note. Treat these as measurements recorded by the tailor; do not invent seam allowances, sizing recommendations or a cutting pattern. Keep price, payments, inventory and automatic messages out of scope.

Use a restrained fitting-workbook interface: warm white paper, dark green ink, a clear measurement table, large readable numbers and one prominent microphone control. Provide Hindi and English labels, a mobile layout with large touch targets, a transcript area, a pending measurement card, saved orders and a printable stitching slip. Clearly mark sample data and example-command buttons. Avoid animated AI characters, decorative charts and made-up productivity statistics.

The central journey is: start a new customer's kurta, speak measurements, see the pending record, request a spoken readback, correct one field, explicitly confirm, save once, and retrieve the same order. Demonstrate: "Ravi ka naya kurta. Length forty, chest thirty-eight, waist thirty-six, shoulder seventeen, sleeve twenty-two and a half inches." Support the equivalent Hindi and Hinglish phrases, Devanagari digits, decimal digits, and common half/quarter expressions. Use an explicit, testable parser and state machine so a transcription cannot invent missing values.

Corrections matter. "Chest 38 nahi, 38.5" replaces only chest. "Sleeve half an inch shorter" subtracts 0.5 from its current value; "sleeve 22 inches" sets it to 22. A relative change without a starting value must ask for the value. Two possible numbers, an unsupported unit, or an unclear field must not silently change a record. Provide a spoken undo command. Show what changed before confirmation.

Keep drafts separate from saved orders. Readback is required before confirmation; any subsequent edit resets that confirmation. Missing required fields block saving and produce a specific question. Repeated save commands must not duplicate orders. Opening an existing order and changing its measurements creates a new draft version. Confirmation adds a new snapshot while preserving earlier measurements. When two orders match a customer's name, ask the tailor to choose rather than selecting one silently.

Use browser speech recognition where available and process only final recognition results. Show interim text without changing measurements. Handle Hindi/English language selection, microphone permission denial, unsupported browsers, silence and network failures honestly. Pause recognition during spoken readback so the app cannot execute its own voice. Never show a successful listening state when recognition failed. Keep a command box compatible with Wispr Flow or device dictation; typed and example commands must pass through the same parser and be labelled accurately.

Persist confirmed orders and the draft in local browser storage with a schema version. If storage fails, keep the current work in memory and clearly state that it is not durably saved. Provide JSON backup export. Stored records can remain usable without internet, but do not claim offline speech recognition. Explain that the browser's speech provider may process audio; do not claim audio never leaves the device. Do not silently record in the background.

Test Hindi numbers and fractions, multiple measurements in one sentence, negated corrections, relative changes, missing fields, ambiguous names, undo, confirmation resets, duplicate prevention and immutable earlier versions. Document speech and storage limitations. Include a docker-compose.yml with an exposed port and an .env.example without secrets. Finish with one dependable measurement-to-work-slip flow that a judge can run and understand.

## Activity 3 — Impact

Naap is intended for the independent tailor who takes measurements, handles fittings and passes work to a stitching helper. The first proposed pilot is five Hindi-speaking tailoring shops in Shahjahanpur. No pilot results or customer adoption are claimed yet.

Consider a kurta fitting. Today, a tailor measures a sleeve, puts down the tape, writes a number, and later tells a helper to shorten it. The final instruction may live separately from the original measurement. With Naap, the tailor says the measurement, hears it back, says "aadha inch kam," and confirms a work slip that shows the updated value. The previous version remains available. If speech gets a number wrong, the tailor can correct that field without repeating the whole record.

The expected benefit is fewer interruptions while measuring and a clearer handoff between the person fitting and the person stitching. A returning customer's garment-specific history should also reduce searching through notebooks and confusion about which measurements belong to which order. These are hypotheses to test, not measured savings. Voice should help someone who is comfortable speaking Hindi but reluctant to enter measurements through an English-heavy form.

The pilot would compare the existing notebook workflow with Naap on the same small set of clearly specified tasks: record five measurements, correct one value, find a previous order and produce a stitching slip. With participants' permission, record completion time, interruptions to the measuring task, correction attempts, final-record errors and whether help was needed. Ask each tailor to explain what they trust, what feels slower and whether they choose to use it again over the following week. A useful outcome requires both correct records and voluntary repeat use; faster input alone is insufficient.

There are practical barriers. A busy shop is noisy; numbers and accents can be misheard. Naap keeps changes pending, reads important values back and requires confirmation. It should ask about uncertainty rather than hide it. A tailor may prefer a notebook or lack reliable connectivity. Keep stored records locally accessible, provide printable slips and backups, and offer device dictation or manual entry when browser speech is unavailable. Browser speech can need internet, so offline recognition must not be promised.

Measurement conventions vary. The prototype supports a documented kurta workflow in inches and does not infer cutting allowances. More garments and local terminology should come from observed sessions, not speculative feature lists. Local-only storage also means device loss is a risk; export is part of the workflow, while shared cloud records would require a later consent and access design.

If the five-shop pilot shows reliable completion and repeat use, expand through introductions from tailoring-material shops and local training centres. Those are proposed channels, not existing partnerships. Keep the pilot free and test willingness to pay before promising a subscription business. The goal is a fitting record a tailor trusts enough to use while their hands are still doing the work.
