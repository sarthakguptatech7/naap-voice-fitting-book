# Naap at the measuring table

**Sarthak Gupta · ZwightX AI Labs · India Runs on Voice · 13 December 2026**

## The opening

> I’m Sarthak. Imagine you’re holding a measuring tape with both hands when Ravi says, “एक और कुर्ता बना दीजिए। बस आस्तीन चौथाई इंच कम।” One more kurta, with the sleeve a quarter inch shorter.
>
> Now there are two right answers for Ravi’s sleeve. The first kurta needs 22½ inches. The new one needs 22¼. Which number will reach the person stitching each one?
>
> I built Naap so a tailor can say what changed, check the numbers and give each garment its own work slip. Let me hand you the mic.

## Let the mentor drive

Open the [fictional practice book](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?practice=1). It has its own local records. Use **Reset samples** to return the practice book to its original two slips. Check the input language and headset. Start the voice session and wait for the listening indicator before each instruction. The quoted request above sets the scene. The commands below show the supported vocabulary.

| Ask the mentor to try | What to inspect together |
| --- | --- |
| `Show order N001` | Ravi’s first kurta has a 22½-inch sleeve. Point out its due date and note. |
| `Repeat order N001` | A new draft carries the measurements and identifies its source. The old date and note stay with the first job. |
| `Basis finished` | The tailor has specified finished garment measurements. No ease or seam allowance is calculated. |
| `Sleeve half an inch shorter, actually just a quarter` | Only the final correction applies. Check 22½ − ¼ = 22¼. The other four values stay put. |
| `Read back` followed by `Sleeve 60 cm` | The unsupported unit should leave the sleeve at 22¼ and cancel the earlier approval to save. |
| `Read back` then, in a separate turn, `Confirm` | Inspect the saved slip’s new job number and its link to N001. Reopen N001 and check that its sleeve is still 22½. |

**Offer a timed attempt.** Ask the mentor to select **Timed fitting** in the practice banner and choose one of five measurements plus an adjustment. The timer includes everything from Start to the first confirmed save. Inspect the four checks and separate microphone, text and control counts. A deliberate challenge is a demonstration, and only recorded field observations belong in a field study.

**Hand over control.** “Pick a different amount. Change your mind halfway through. Now find both of Ravi’s jobs. Which one would you give the karigar?” Let the mentor choose their own words. If a name matches several jobs, identify the right one by number. If they want to alter the original garment, use `Edit order N001`. Confirming an actual change adds a version to that job.

**If speech fails**, show the last transcript and the draft. Stop listening, check permission, language and input device, then retry once. If necessary, use the visible command field and name the input method. A successful text command only establishes that the parser handled those words. Record the failed voice trial in the [field sheet](field-check.md).

## Where to spend the five hours

The organisers’ 12 December brief gives mentors **50 points for build depth, 20 for live reliability, 15 for the voice flow and 15 for user fit**. Mentors can try the app themselves. The top 15 then face the jury. This is a proposed work plan measured from the start of the sprint. Follow the keynote for final deliverables and deadlines.

| Elapsed minutes | Work | Leave with |
| --- | --- | --- |
| 0–20 | Write down the submission requirements. Open the actual judging device, local copy and hosted copy. Check the headset, Hindi and English, speaker output and a reload. | One working setup and a fallback. |
| 20–65 | Run the repeat-order challenge with someone else holding the mic. Ask a mentor to break it. Capture exact failures, including any wrong customer, number or version. | A ranked list of reproducible failures. |
| 65–145 | Fix the highest-risk failure first. Give each fix a regression case. Recheck interruptions, duplicate replies and edits made after review. | A short record of each failing input, fix and retest. |
| 145–205 | Run the [field checks](field-check.md) in actual room noise. Try denial of microphone access, unavailable speech, a reload and a backup. Inspect what a shared slip reveals. | Observed outcomes split by input method, including misses. |
| 205–250 | Apply one piece of mentor feedback. Repeat the whole journey with a new name. Run `npm test` and `npm run build`. Open the resulting app on the judging device. | A working version with a reproducible explanation of what changed. |
| 250–300 | Freeze features. Complete the keynote’s submission steps with time to spare, verify the receipt or links, prepare a clean practice book and rehearse the handoff. | The submitted version ready for another person to use. |

If time slips, preserve the last working build. Prioritise any wrong saved measurement or silent change to an older order over extra features. Keep real customer records out of the demo.

## If the jury calls

The four announced topics carry **25 points each**. Use the opening above, show both slips, then take the questions in the order the jury asks them. No presentation duration is assumed here.

**Who would use this, and how big could it get?**

> I’d start with Hindi-speaking kurta tailors who measure customers themselves and hand work to a karigar. Parliament reported 4,01,612 successful Tailor registrations under PM Vishwakarma in March 2026. That tells me the trade has scale. I still need to count shops that have this particular problem and would pay to solve it.

**Paper is cheap. Why would anyone switch?**

> I’d ask five shops in Shahjahanpur to keep their notebooks and try Naap alongside them for a week. I’d compare interruptions, wrong slips, and whether they choose it again without a reminder. If paper wins, I want to know exactly where. I’d ask about price after repeat use and include the time it takes to train and support each shop.

**How would you find the next shops and know whether it pays?**

> I’d visit the first five directly. If a tailor keeps using it, I’d ask for an introduction to another shop and try a referral through a fabric supplier. I’d track how many introductions lead to a second week of use and a paid trial. For each paying shop, I’d subtract speech, hosting and support costs from what the shop actually pays. Those numbers are still open questions.

**Other tailoring apps take voice input. What can you defend?**

> Loomton advertises voice measurements and fractions. Juvee advertises spoken orders. I’m asking you to test a narrower promise. After a spoken correction, can the worker still identify the right value for each garment? The workflow is copyable. A stronger advantage would come from learning local phrases and failure cases with permission, then proving those changes improve handoffs across shops.

**What did you build beyond speech recognition?**

> Sarvam or the browser gives me words. My code resolves the job, distinguishes a replacement from a relative change, and checks every part of the instruction before applying it. An edit cancels the previous review. A repeat starts a separate job. An alteration keeps the job number and adds a version. You can inspect those decisions in the command engine and try a counterexample.

**What if the app hears “thirty” when I said “forty”?**

> Both values can look plausible. A range check alone cannot tell which word you spoke. That’s why I expose what was heard, read the fitting back and ask for a separate confirmation. The tailor still has to check it. I count a wrong confirmed number as a failure even if the transcript looked confident.

**Can a karigar cut from five numbers?**

> This is a fitting record. The tailor chooses whether the figures describe the body or the finished garment, and decides ease, style and cutting. A note can carry an instruction such as “नीले बटन”. If the basis is unclear, I’d check with the tailor before cutting. I’d ask which extra measurements matter before extending the template.

**What happens if the network fails or the phone is lost?**

> Sarvam needs internet and browser speech may also need a connection. With the app open I can continue by text and review on screen. The book lives in that browser. A downloaded backup is a separate copy that needs protecting. Clearing the browser or losing the phone can lose work. I’d test recovery and permission to share before relying on it for live orders.

**Where does Wispr Flow fit?**

> The command field accepts text dictated through Flow. The microphone can use Sarvam for short clips or browser recognition. The browser reads replies aloud. The original walkthrough used labelled text commands and generated narration. I used ChatGPT for coding assistance. I can show which input path is active now.

Describe any actual Flow-assisted development session separately, with the resulting change and check. Keep a proposed trial, a parser test and a completed microphone trial distinct.

## Evidence to keep open

- [Government of India, Rajya Sabha question 1870, 9 March 2026](https://sansad.in/getFile/annex/270/AU1870_g1Ycir.pdf?source=pqars#page=3), Annexure I(a), page 3, first row under *Successful Registration*. The figure counts scheme registrations. It cannot establish shop count, demand or revenue.
- [Loomton’s voice beta](https://loomton.com/) and [Juvee’s voice assistant FAQ](https://juvee.in/ai-tailoring-software) describe their own features. No head-to-head performance claim is implied.
- [Command engine](../public/core.mjs), [browser and storage code](../public/app.mjs), [behaviour checks](../tests/core.test.mjs) and [original build record](build-log.md).
- MDN explains [browser speech availability and remote processing](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) and [browser storage lifetime](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API). The [public event page](https://hackos.scaler.com/wispr/) describes the overall theme. The judging weights above come from the 12 December finalist briefing.
