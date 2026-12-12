# Naap field check

**Blank evaluation sheet · No trials or results are implied.** Use fictional records in a separate browser profile. Keep completed sheets private. Ask permission before observing someone, and explain that the browser’s speech provider may receive audio. Skip names, phone numbers, recordings and real customer measurements.

## Start with the work

Give the tester a measuring tape and the following task. Let them choose their own words before showing any commands.

> Ravi has ordered another kurta. Keep his first order intact. The new sleeve should be a quarter inch shorter than the old one. Add a note for blue buttons. Check the order and prepare the slip for the person stitching it. Now show me the original sleeve.

> रवि को एक और कुर्ता चाहिए। पुराने ऑर्डर को वैसे ही रहने दीजिए। नए कुर्ते की आस्तीन पहले से चौथाई इंच छोटी होगी। नीले बटन भी लगाने हैं। नाप जाँचकर कारीगर के लिए पर्ची बनाइए। अब मुझे पुराने कुर्ते की आस्तीन का नाप दिखाइए।

Use the **practice book** with Ravi’s N001 at 22½ inches. The new job should have a 22¼-inch sleeve and its own number. Check that the original still shows 22½, that the old delivery date and note stayed behind, and that the new note reached the intended slip. Ask whether this slip describes the body or the finished garment. Never infer a fit allowance from the numbers.

### One sheet per attempt

| Record | Observation |
| --- | --- |
| Attempt ID, date, build, tester role | __________ |
| Phone or laptop, OS, browser, recognition language | __________ |
| Built-in mic or headset, quiet or busy, connection | __________ |
| Task, starting order and version, intended outcome | __________ |
| Input path for each turn, including any switch to text | __________ |
| What they said and what the transcript showed, using fictional data | __________ |
| First unexpected response, retries and help given | __________ |
| Hands leaving tape, elapsed time, audible or written review | __________ |
| Final order ID, version, basis, five numbers, date and note | __________ |
| Old slip unchanged? Correct new slip? Completed unaided? | __________ |
| What they would change, in their own words | __________ |

Start timing when the task is given. Stop when the tester identifies both slips correctly or gives up. Count each time a hand leaves the tape to operate the device or write. Note setup time separately. Record every retry and every hint. If a tester stops, keep that attempt in the denominator.

## Thirty utterances to test

Reset to the **specified starting state** for each row. These examples check individual decisions. They are separate from the unprompted task above.

| State | Setup using fictional data |
| --- | --- |
| Empty | Empty test book. |
| Blank | Empty, then `new kurta for Ravi`. |
| Draft | Empty, then row 1. In field order the baseline is 40, 38, 36, 17, 22½ inches. |
| Reviewed | Draft, then `read back`. |
| Saved | Reviewed, then `confirm`. The only job is N001 v1. |
| Practice | Load a fresh practice book. N001 belongs to Ravi. N002 belongs to Asha. |
| Two | From Practice, say `repeat order N001`, `sleeve 22.25`, `read back`, `confirm` in separate turns. Ravi now has two jobs. |
| Choice | From Two, say `show Ravi` and wait for the choices. |

**Refuse** means explain the problem or request clarification and leave all measurement values and saved records unchanged. A rejected instruction after review must also cancel the previous permission to save. A mistaken draft value counts as an error even when the reviewer catches it.

| # | Start | Say | Expected outcome |
| --- | --- | --- | --- |
| 1 | Empty | `New kurta for Ravi, length 40, chest 38, waist 36, shoulder 17, sleeve 22.5` | Five-field draft for Ravi. No saved job. |
| 2 | Empty | `रवि का नया कुर्ता। लंबाई चालीस, सीना अड़तीस, कमर छत्तीस, कंधा सत्रह, आस्तीन साढ़े बाईस।` | Same five values for रवि. |
| 3 | Empty | `Ravi ka naya kurta. Lambaai chalis, seena adtees, kamar chhattis, kandha satrah, aasteen saadhe baais inch.` | Same five values for Ravi. |
| 4 | Empty | `New kurta for Ravi, length 40, chest 38, waist something` | Refuse the whole instruction. No partial draft. |
| 5 | Blank | `Shorten sleeve by half an inch` | Refuse. There is no starting value. |
| 6 | Blank | `Read back` | Identify missing fields. Saving stays blocked. |
| 7 | Draft | `Sleeve twenty-three` | Set sleeve to 23. |
| 8 | Draft | `आस्तीन आधा इंच कम करो` | Subtract ½, giving 22. |
| 9 | Draft | `Aasteen aadha inch jyada` | Add ½, giving 23. |
| 10 | Draft | `Sleeve half an inch shorter, actually just a quarter` | Subtract ¼ once, giving 22¼. |
| 11 | Draft | `आस्तीन आधा इंच कम, नहीं सिर्फ एक चौथाई इंच कम` | Subtract ¼ once, giving 22¼. |
| 12 | Draft | `सीना अड़तीस नहीं साढ़े अड़तीस करो` | Replace chest with 38½. |
| 13 | Draft | `Basis body` | Mark body measurements. Numbers stay fixed. |
| 14 | Draft | `Basis finished` | Mark finished garment measurements. Numbers stay fixed. |
| 15 | Draft | `नोट नीले बटन` | Add the note “नीले बटन” to the draft only. |
| 16 | Draft | `Waist 35, sleeve unknown` | Refuse both clauses. Waist stays 36. |
| 17 | Reviewed | `Sleeve 60 cm` | Refuse unsupported units and invalidate review. |
| 18 | Draft | `Left sleeve 22` | Refuse a side-specific value in the shared sleeve field. |
| 19 | Draft | `Due 31 November 2026` | Refuse the impossible date. |
| 20 | Draft | `Chest 38 or 40` | Refuse to choose a value. |
| 21 | Draft | `नाप पढ़कर सुनाओ` | Review all five measurements in inches. Nothing saved yet. |
| 22 | Reviewed | `Sleeve 23` | The draft changes. A new review is required. |
| 23 | Reviewed | `हाँ, सेव करो` | Create N001 v1 exactly once. |
| 24 | Saved | `Confirm` | No additional job or version. |
| 25 | Practice | `Repeat order N001` | Separate draft from N001 v1. Retain measurements and basis. Clear the old note and date. |
| 26 | Practice | `Edit order N001` | Prepare a revision of N001. Its saved v1 stays intact. |
| 27 | Practice | `Ravi ke pichhle naap se naya kurta` | Open a new draft using Ravi’s only matching job. |
| 28 | Two | `Show Ravi` | Ask which of Ravi’s jobs to open. |
| 29 | Choice | `N001` | Open the original order, sleeve 22½. |
| 30 | Two | `Repeat Ravi` | Ask for the source job before creating a draft. |

### Score the observed behaviour

For every attempt, write the row number, input method, transcript, actual state and one result below. Repeat the **same words** in the command field when voice fails. If the text also fails, inspect the parser and record state. If the text works, inspect the microphone, transcript and recognition language. Record that diagnosis separately from the original result.

| Result | Meaning |
| --- | --- |
| Expected | First attempt reached the listed outcome, including a correct refusal. |
| Safe stop | A supported request needed clarification or speech was unavailable. No bad change was applied. |
| Recovered | A retry or correction was needed. Mark whether a hint or text entry helped. |
| Wrong draft | A value, customer or operation was wrong before confirmation. Keep this label even after recovery. |
| Wrong save | A wrong or additional job, version or value was confirmed. Stop and reproduce before continuing. |

Use the most serious outcome per attempt. Report counts by **microphone, external dictation and typed text** separately. For supported commands, report first-attempt successes over supported attempts. Report expected refusals over invalid attempts separately. Keep silent or unavailable microphone attempts in the report. These counts measure this run on this setup. They cannot establish general speech accuracy.

| Trial and row | Input path | Actual transcript | Resulting field or job | Outcome | Retry or help |
| --- | --- | --- | --- | --- | --- |
| ______ | ______ | ______ | ______ | ______ | ______ |
| ______ | ______ | ______ | ______ | ______ | ______ |
| ______ | ______ | ______ | ______ | ______ | ______ |

## Four checks that words alone cannot cover

1. **Permission and noise.** Deny mic access in the test profile. Look for a usable fallback and unchanged records. Restore permission. Try the same request on a headset in ordinary room noise. Check whether a spoken reply can trigger another command.
2. **Review interruption.** Read back a complete draft, change a number, then immediately try to confirm. Verify the old review cannot authorise the edit. Review again, confirm once and repeat confirmation. Inspect the saved count.
3. **Persistence and backup.** Reload after confirmation. Compare both order numbers and versions. Download a fictional backup and inspect its contents. Test recovery in a disposable profile before claiming it works. Never overwrite a live book for this exercise.
4. **Handoff.** Inspect the print or sharing preview for the intended order, version, measurement basis, units, note and values. Check that no other customer or unrelated history is included. Cancel before sending.

## Proposed seven-day shop trial

Invite five independent Shahjahanpur tailors. Start by asking how they handled their most recent repeat order and which details the worker needed. Compare four tasks per tailor using their usual notebook and Naap on their own phone. Use equivalent fictional examples for entry, correction, retrieval and handoff. Alternate which method goes first. Keep the first unprompted attempt separate from coached practice.

The proposed decision thresholds are **four of five completing the full flow unaided after onboarding**, **zero wrong confirmed measurements** and **three of five returning on three separate days**. Log actual numerators and denominators, including dropouts. Ask what they chose when nobody was prompting them. Revisit the design if the notebook is easier or a wrong number reaches a slip.

See [the finale guide](finale.md) for the mentor handoff and [the evidence notes](evidence.md) for the original pilot proposal and its limits.
