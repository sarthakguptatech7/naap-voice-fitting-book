# Naap demonstration recording

Final render: **2:34** (154.133333 seconds reported by the browser), within the portal's 3-minute limit, with **304 spoken words across English and Hindi**. The recording pairs real UI text-command interactions with AI-generated English narration using Neerja and Hindi command audio using Swara. All customer records are fictional. Keep the text-entry source visible and identify the audio as generated narration. The section times below are approximate.

The current recording demonstrates the application flow and on-screen review. Live microphone recognition and device-spoken readback have not been validated; the cloud browser's speech-synthesis service was unavailable. The narration is separate from those services.

## 0:00-0:15 — The task

"This is Naap, a fitting book for the moment a tailor's hands are on the measuring tape. Built by Sarthak Gupta, it brings measurement, correction and a checked work slip into one small workflow."

Show the actual app and identify Ravi as a fictional demonstration customer.

## 0:15-0:55 — Record a fitting

Enter the tested Hindi/Hinglish command for Ravi's kurta through the visible command box: length 40, chest 38, waist 36, shoulder 17, sleeve 22.5 inches. The Swara audio reads the command while the recording shows the text-entry interaction.

Show the resulting draft and its five measurements.

## 0:55-1:25 — The important correction

Apply the tested command for shortening the sleeve by half an inch. Show the sleeve changing from 22.5 to 22 while the other measurements stay unchanged.

"This is a change to an existing value. Saying 'set the sleeve to 23' is a different operation. An unclear command asks for clarification."

Request review, show the written readback, then confirm. Show the saved work slip.

## 1:25-1:55 — Preserve the earlier garment record

Open the saved order. Make one correction, review and confirm the revision. Show version 1 and version 2 with the changed field in the work-slip view.

"The person stitching can see the confirmed value for this garment. An older version remains available."

## 1:55-2:15 — What runs, and what depends on the browser

"The app starts without paid API keys. Measurements stay in this browser with an exportable backup. Speech support and its network connection depend on the browser, so the app also accepts Wispr Flow dictation in the command box."

Show the [real public repository](https://github.com/sarthakguptatech7/naap-voice-fitting-book) and the completed [Verify Naap run](https://github.com/sarthakguptatech7/naap-voice-fitting-book/actions/runs/46081631192). That run passed the 160 checks, static build, Docker Compose startup, health endpoint and served-file checks.

## 2:15-2:34 — Next proof

"The next step is a free pilot with five local tailors in Shahjahanpur: compare the fitting tasks with their notebooks and check whether they choose to use Naap again."

## Genuine Flow contribution

The participant's Flow account is already registered and verified. Project-specific use remains pending documentation. A genuine contribution could be a meaningful development or testing request dictated with Flow, followed by the implemented change and its verification. Describe the actual contribution once it occurs.

## Publication

**Verified direct watch page:** [Naap walkthrough](https://naap-fitting-book.sarthakgupta496399.chatgpt.site/demo). `/demo.html` redirects to the canonical `/demo` page, which serves `/demo.mp4`. Native playback started successfully in the browser without an error. The page links back to the fitting book and the public source. The 160-test Docker CI result shown in the recording covers the published application base.

**Published video:** [Naap on YouTube](https://www.youtube.com/watch?v=czOCOmgl-II), public on `@Sarthak.insight`. The public page shows **2:34**. The upload includes 41 timed English (India) caption entries with the Hindi words retained, and AI use was disclosed. YouTube playback remains unverified because its player continued buffering after a reload.

**Round 2 submission complete:** the portal accepted this YouTube link together with the public repository, pitch PDF and live application. Verification was recorded at **5:22 am IST on 28 November 2026**; the entry subsequently qualified for the finale. This script documents the original recording. See [the new live demonstration](finale.md).
