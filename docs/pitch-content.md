# Naap pitch deck

Final rendered copy, prepared 28 November 2026, Asia/Kolkata. The primary submission file is `artifacts/Naap_Pitch_Deck.pdf`; the editable source is `artifacts/Naap_Pitch_Deck.pptx`. Ten slides, with source notes in the PPTX and clickable research references in the PDF. The source ledger and claim boundaries are in `docs/evidence.md`.

## 1. Naap

**A fitting book you can talk to.**

Keep your hands on the tape.

Sarthak Gupta · ZwightX AI Labs

India Runs on Voice / November 2026

## 2. The fitting changes. The instruction must keep up.

A small workflow problem at the measuring table.

| Moment | Problem |
| --- | --- |
| During measurement | A hand leaves the tape to record a number. |
| During correction | “Half an inch less” needs the previous value. |
| At the handoff | The karigar needs the confirmed version for this garment. |

Slide note: Problem hypothesis for a five-shop pilot.

## 3. One fitting, from speech to work slip.

Example session: Ravi's kurta, with measurements in inches.

1. “New kurta for Ravi.”
2. “Lambai 40, seena 38, kamar 36, kandha 17, aasteen saadhe 22 inch.”
3. “Aasteen aadha inch kam karo.”
4. “Read back.” Then: “Confirm.”
5. “Show Ravi.”

| Confirmed slip | Inches |
| --- | ---: |
| Length | 40 |
| Chest | 38 |
| Waist | 36 |
| Shoulder | 17 |
| Sleeve | 22 |

Slide note: After microphone permission and Start listening. Sample customer, reproducible command sequence.

## 4. A correction is an operation.

The command determines how the current value changes.

| Say | Operation | Sleeve result |
| --- | --- | --- |
| “Aasteen 22 inch karo.” | Set to 22 | 22 in |
| “Aasteen aadha inch kam karo.” | Subtract 0.5 from 22.5 | 22 in |
| “Undo.” | Restore the last draft change | 22.5 in |

**Read back, then confirm.**

A later alteration creates a new version. Earlier work slips keep their confirmed values.

Slide note: Each correction example starts from 22.5 in. Unclear commands ask for clarification.

## 5. A small, inspectable implementation.

One garment. Five measurements. A complete handoff.

| Part | Implemented scope |
| --- | --- |
| Voice at the fitting | Browser speech input and spoken readback. A command field also accepts Wispr Flow dictation. |
| Explicit record changes | Hindi, Hinglish and English command parsing. Fractions, corrections, undo and confirmation. |
| A usable work slip | Version history, print output and JSON backup. Records stay in this browser. |

Slide note: Docker Compose startup. No model API key or user account is required for the prototype.

## 6. A large trade. A local first step.

The first market is reachable one shop at a time.

**4,01,612 successful Tailor registrations under PM Vishwakarma**, reported in Parliament on **9 March 2026**.

**5 Shahjahanpur shops**. Proposed first pilot. Own phones. Real fittings.

Source: Rajya Sabha Q1870, Annexure I(a). Scheme registrations provide scale context; demand remains to be measured.

Government source: https://sansad.in/getFile/annex/270/AU1870_g1Ycir.pdf?source=pqars

## 7. Voice is already in tailoring software.

Naap concentrates on the fitting and the confirmed handoff.

| Existing product | Publicly described capability |
| --- | --- |
| Loomton | Voice measurements, Hindi and fractions |
| Juvee | Spoken measurement and order entry |
| SeamFlow | Voice-created records with confirmation |

**The pilot question: will a focused five-field flow earn repeat use on a tailor's own phone?**

Vendor pages checked 28 November 2026. These are vendor-reported capabilities, without an independent comparative test.

- https://loomton.com/
- https://juvee.in/ai-tailoring-software
- https://www.seamflowtech.com/

## 8. A seven-day pilot in five shops.

Proposed in Shahjahanpur. Free to try, with each tailor's usual workflow as the comparison.

| What to learn | Decision target |
| --- | --- |
| Can the flow be completed? | 4 of 5 tailors complete it unaided after onboarding |
| Does the right number reach the slip? | 0 wrong measurements in confirmed pilot slips |
| Will people return? | 3 tailors return on 3 separate days |

Start with direct shop visits. Price after repeat use and willingness-to-pay interviews.

Slide note: All targets are proposed. Twenty observed comparisons: capture, correction, retrieval and handoff for each of five tailors.

## 9. The assumptions to test next.

Prototype choices keep the build accessible and the remaining work visible.

| Area | Dependency or next check |
| --- | --- |
| Speech and noise | Check real microphones, Hindi phrases and busy shops. Browser recognition may need internet and external processing. |
| Records and privacy | Local records need a deliberate backup. Use customer information only with permission. |
| Costs and adoption | No paid model API in this prototype. Hosting, support and willingness to pay still need testing. |

Technical sources:

- https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API

Field validation is the next milestone.

## 10. A fitting book worth coming back to.

Next: put Naap in five tailors' hands. Observe the work. Fix what slows it down.

**Sarthak Gupta**

Builds at ZwightX AI Labs.

Original hackathon code, developed with ChatGPT assistance.

## Production and evidence notes

These notes are not an extra rendered slide.

- The deck is text and native tables. It contains no staged screenshots or invented field evidence.
- On 28 November 2026 the slide 3 command sequence was passed as text to `processCommand` in `public/core.mjs`. It produced the expected five-field draft, changed sleeve 22.5 to 22, reviewed, confirmed and retrieved Ravi's record. This verifies parser behavior for that sequence, not microphone recognition or audible speech synthesis.
- Founder identity and organization come from the task context. Local recruitment and participation are plans.
- The five-shop pilot and its numeric targets are proposed. No users, interviews, revenue, measured time savings or observed recognition accuracy are claimed.
- Actual Wispr Flow contribution must be documented separately before any submission statement says the build was made through Wispr dictation. A compatible input field and verified signup alone do not establish that contribution.
- Product scope in this deck must stay aligned with the final application and its QA. The implementation has browser speech services, a bounded deterministic parser and local records; it does not contain a cloud model or an open-ended conversational agent.
