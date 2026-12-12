# Naap — evidence and claims boundaries

Prepared 28 November 2026, Asia/Kolkata. This file separates researched facts, the agreed prototype scope, and plans that have not been validated with users.

## A short README-ready description

Naap is a hackathon prototype of a voice-operated fitting book for Hindi-speaking tailors. Its scoped flow records five kurta measurements in inches, supports explicit and relative corrections, requires readback and confirmation, and preserves earlier garment versions for the work slip. The interface uses browser speech services and a documented command parser; it is not an open-ended conversational agent. Records are stored in the browser. Speech support varies by device and may depend on a remote recognition service. The proposed first pilot is five tailoring shops in Shahjahanpur. No user interviews, adoption, measured productivity gains or market validation are claimed.

## Round 2 release record

- The public site opened successfully without signing in.
- The [public source repository](https://github.com/sarthakguptatech7/naap-voice-fitting-book) at commit `2f76d4cefe016d2696ae26b0746bd7da7c0eea45` contains the exact 23-file prepared upload. Every Git blob hash and byte length matched; the five GitHub-editor files had no formatting differences.
- [GitHub Actions run 46081631192](https://github.com/sarthakguptatech7/naap-voice-fitting-book/actions/runs/46081631192) passed in 29 seconds. It covered all 160 automated checks, the static build, real Docker Compose startup without secrets, and the health endpoint and served application files.
- The actual browser interface passed the text-command capture, correction, review, confirmation, retrieval and version-history journey, including persistence after reload.
- All three Round 1 activities passed their quality checks. Round 2 was submitted and verified at **5:22 am IST on 28 November 2026**, with the portal showing **Under review**. All submission checks were confirmed for Naap under **Livelihoods and small business**, **Uttar Pradesh**, as an extension of the Round 1 idea. The public repository, YouTube video, uploaded pitch PDF and live application were accepted. Naap was subsequently selected for the 13 December finale. See [the finale guide](finale.md) for the updated workflow and limits.

The final demonstration is **2:34** with **304 spoken words across English and Hindi**. It uses AI-generated English narration (Neerja) and Hindi command audio (Swara) over real UI text-command footage. Live microphone recognition and device-spoken readback remain unvalidated; on-screen review worked when cloud speech synthesis was unavailable.

The video is [published publicly on YouTube](https://www.youtube.com/watch?v=czOCOmgl-II); its public page shows **2:34**. The upload includes 41 timed caption entries in English (India), retaining the Hindi words, and discloses AI use. YouTube playback remains unverified because its player continued buffering after a reload.

The [direct watch page](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/demo) is deployed and browser playback was verified. `/demo.html` redirects to `/demo`, serving `/demo.mp4`. The browser reported 154.133333 seconds of media, reached `readyState: 4`, and advanced past four seconds of native playback without an error. The successful CI result above covers the published application base.

## Primary source ledger

### G1 — dated count of registered Tailor beneficiaries

- **Publisher:** Government of India, Ministry of Micro, Small and Medium Enterprises; Rajya Sabha.
- **Document:** Unstarred Question No. 1870, “Benefits Extended under PM Vishwakarma Scheme,” answered 9 March 2026.
- **Location:** Annexure I(a), PDF page 3, first row: Tailor; Successful Registration **4,01,612**.
- **URL:** https://sansad.in/getFile/annex/270/AU1870_g1Ycir.pdf?source=pqars
- **Verified:** PDF text and screenshot of page 3, 28 November 2026.
- **Permitted wording:** “A 9 March 2026 parliamentary reply reported 4,01,612 successful Tailor registrations under PM Vishwakarma.”
- **Boundary:** Beneficiaries are not shops, paying users, or the total Indian tailoring workforce. The annexure does not state a separate cutoff for this row; use the reply date, not an invented as-of date. Do not multiply this count by a subscription price and label the result TAM. Do not substitute the much larger applications-received figure.

### C1 — existing voice measurement functionality

- **Publisher/product:** Loomton.
- **URL:** https://loomton.com/
- **Section:** Voice measurements beta.
- **Observed claim:** Spoken measurements in English, Hindi, Gujarati and Spanish; half and quarter fractions. The vendor calls the feature beta and acknowledges errors.
- **Checked:** 28 November 2026.
- **Use:** Establish that voice measurements are an existing product capability. No first/only/new-category claim for Naap. This is a vendor statement, not our independent test.

### C2 — voice in an Indian tailoring product

- **Publisher/product:** Juvee.
- **URL:** https://juvee.in/ai-tailoring-software
- **Sections:** “What the AI Does,” “Where It Saves Time,” and FAQ.
- **Observed claim:** Spoken measurement and order entry; the vendor describes recording while the tailor's hands are occupied. It distinguishes data entry from decisions about fit and cutting.
- **Checked:** 28 November 2026.
- **Use:** Supports the existence of the workflow and competitive feature claim. It does not establish the size or severity of the problem in Shahjahanpur, or any performance advantage for Naap.

### C3 — garment records and karigar handoff

- **Publisher/product:** Tailoring App.
- **URL:** https://www.tailoringapp.com/tailor-app
- **Observed claim:** Customer measurement histories, garment orders, jobs assigned to karigars, and printable/shareable slips; Hindi and English interfaces.
- **Checked:** 28 November 2026.
- **Use:** Evidence that the garment-to-worker handoff is an established software workflow. Do not treat its market descriptions as independent user research or imply Naap has all of its functions.

### C4 — voice-created records with confirmation

- **Publisher/product:** SeamFlow.
- **URL:** https://www.seamflowtech.com/
- **Sections:** AI assistant and FAQ.
- **Observed claim:** An assistant can create clients, orders, measurements and invoices from speech or text, show the proposed record and wait for confirmation.
- **Checked:** 28 November 2026.
- **Use:** Confirmation is not a unique Naap invention. Do not claim competitors silently commit all speech or lack correction/history features without testing them.

### T1 — browser speech limitations and audio processing

- **Publisher:** MDN Web Docs.
- **URL:** https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
- **Checked:** 28 November 2026.
- **Verified:** Limited browser availability. Some implementations send audio to a service and need connectivity unless supported on-device recognition is explicitly required.
- **Use:** Say browser voice may require internet and external processing. Do not promise universal device support, wholly local audio, offline voice or measured accent/noise accuracy. Changing a language setting is not evidence of support for every dialect.

### T2 — browser-local persistence

- **Publisher:** MDN Web Docs.
- **URL:** https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
- **Checked:** 28 November 2026.
- **Verified:** Local storage belongs to a browser origin and can persist across sessions; private-browsing data is discarded when that private session ends.
- **Use:** Local persistence is not cloud backup, multi-device sync, encryption or permanent retention. Explain browser-data deletion and device loss. Verify the implemented backup/export behavior separately.

## Product claims: what must be checked against the code

| Claim | Required evidence before using present tense |
| --- | --- |
| Five-field kurta record in inches | Actual schema and visible labels for length, chest, waist, shoulder and sleeve. |
| Hindi/Hinglish/English commands | Tested documented phrases and fraction formats; unsupported inputs fail clearly. No blanket natural-language claim. |
| Core flow by voice | **Pending real-device validation.** The recorded text-command workflow and generated narration verify the command/interface flow, not microphone capture. |
| Set versus relative corrections | Tests show exact replacement versus addition/subtraction; a relative command with no baseline is rejected. |
| Required readback | Save is blocked until readback; editing any reviewed value invalidates confirmation. |
| Immutable earlier versions | Editing a saved record creates another snapshot; prior snapshots and their printable values remain unchanged. No tamper-proof or cryptographic claim. |
| Duplicate prevention | Repeated confirmation/save does not create duplicate orders. |
| Ambiguous retrieval | Multiple matches cause a choice rather than silently opening one. |
| Local records and backup | Reload persistence, clear failure behavior, and real JSON export verified. Export alone is not an automatic recovery service. |
| Printable work slip | Print preview/output uses the selected confirmed version, not mutable draft values. |
| No key required | **Verified in Actions run 46081631192:** Docker Compose startup, health response and served assets without `.env`, credentials or account setup. |
| No raw-audio collection by Naap | Inspect implementation before claiming this; separate app storage from browser/provider audio processing. |
| Original hackathon work | Repository history and build log document actual development; disclose ChatGPT assistance. |
| Built using Wispr Flow | The participant's account is registered and verified. A genuine project-specific dictation contribution remains **pending documentation**. |

## Proposed pilot — not results

### Parser example used in the final deck

On 28 November 2026, the slide 3 example was checked against `processCommand` in `public/core.mjs` using the source label `deck-example-text`. The sequence was: `new kurta for Ravi`; `lambai 40, seena 38, kamar 36, kandha 17, aasteen saadhe 22 inch`; `aasteen aadha inch kam karo`; `read back`; `confirm`; `show Ravi`. The resulting confirmed record contained length 40, chest 38, waist 36, shoulder 17 and sleeve 22 inches. This is one reproducible parser check, not a live microphone, accent, noise, audible speech-synthesis or user test.

### Pilot plan

Recruit five independent Hindi-speaking tailoring shops in Shahjahanpur. Participation, local access and introductions are plans; none is an established partnership or commitment.

After a short introduction, compare capture, correction, retrieval and handoff with each tailor's existing notebook workflow. Seek permission before recording observations, and use synthetic customer records until participants choose otherwise.

Targets for evaluation: 20 observed task comparisons; no wrong measurement in a confirmed slip; at least four of five participants complete the core flow unaided after onboarding; at least three return on three separate days during a seven-day pilot. These are decision thresholds, not recognition-accuracy figures or achieved outcomes. If targets fail, document why and revise the workflow.

Keep the initial pilot free. Interview for willingness to pay after actual use. Pricing, retention, support cost and willingness to recommend remain unvalidated. Expansion through tailoring-material shops or training centres is a proposed acquisition path only.

## Founder and build-process boundaries

- Permitted founder identification: **Sarthak Gupta, builds at ZwightX AI Labs**.
- Do not invent tailoring experience, a family tailoring business, government affiliation, customer access, interviews, funding, partnerships or field deployment.
- Describe the project as original code developed with ChatGPT assistance. The founder must understand the code and the demonstrated behavior before presenting it.
- The participant's registered and verified Flow history is established; actual Flow use on this project has not yet been documented. Generated narration is identified by its voices and is not presented as the founder speaking.
- Sample records and example-command buttons must remain labelled as samples. Parser tests are not human speech-recognition tests; synthetic speech tests are not real-user trials.

## Phrases to avoid

“India's first,” “the only voice tailoring app,” “works in every Indian language,” “100% accurate,” “zero errors,” “works fully offline,” “audio never leaves your device,” “secure encrypted cloud,” “tamper-proof,” “trusted by tailors,” “pilot completed,” “saves X minutes,” “4 lakh potential paying customers,” and “built entirely by voice.”

Replace them with the precise implemented capability, the actual observed test result, or an explicitly labelled proposal. In particular, **zero wrong confirmed measurements is a pilot target, not a product guarantee**.
