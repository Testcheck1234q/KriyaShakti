# KriyaShakti — Voice-First Worker Wage & Work Ledger

**Wispr Flow Hackathon Submission (Theme: Livelihoods and Small Business)**

KriyaShakti is a mobile-first, voice-first wage ledger and evidence system built for informal and daily-wage workers. It captures spoken work logs, corrections, payments, and grievances across **English**, **Hindi/Hinglish**, and **Kannada/Kanglish**, enforces multi-role validation and immutable revisions, and seals every state change in a live **SHA-256 cryptographic audit chain**.

---

## Zero-Key Local Setup

- **Zero backend, zero `.env`, zero API keys.** Everything runs locally in the browser using React, Vite, Tailwind CSS, `localStorage`, and native Browser APIs (`SpeechRecognition`, `speechSynthesis`, `crypto.subtle`, `window.print()`).

```bash
npm install
npm run dev
```

To verify the deterministic multilingual parser test suite (10/10 vectors):

```bash
node src/utils/testParser.mjs
```

To create a production build:

```bash
npm run build
```

---
## Start with One Command (Docker)

```bash
docker compose up --build

## Three Voice Input Channels

1. **Wispr Flow OS Dictation Box (Primary)**: Auto-focused `<textarea>` inside the voice modal that captures OS-level Wispr Flow dictation, debounces for `1200ms` (`Auto-processing...`), or processes immediately via **Process Speech**.
2. **Browser Web Speech API**: Feature-detected `SpeechRecognition` / `webkitSpeechRecognition` mapped strictly to `en-IN`, `hi-IN`, and `kn-IN` with audio-collision prevention against TTS playback.
3. **Simulated Voice (Demo)**: Always-accessible demo buttons in the top DemoBar so reviewers can step through the complete flow without a microphone.

---

## 5-Step Hackathon Demo Script

1. **Log Work by Voice (Worker — Ramesh Kumar)**  
   Click **`1) Work Log`** in the Simulated Voice bar (or dictate into the Wispr Flow box):  
   > *"Maine Rajan contractor ke site pe das din kaam kiya, aath sau rupaye din"*  
   Review the TTS readback (`10 days × ₹800 = ₹8,000`), optionally test **`No / Nahi`** + **`2) Correction`** (`"Rate is nine hundred"`), or tap **`Yes / Haan`** to save **`KS-2026-0001`**.

2. **Validate Attendance & Witness (Supervisor — Suresh Gowda)**  
   Switch Role to **Supervisor** in the top DemoBar. Validate attendance (`10` days) on **`KS-2026-0001`** (moving it to `Employer Approval`) and optionally record a **Witness Acknowledgement**.

3. **Approve Work Record (Contractor — Rajan Nair)**  
   Switch Role to **Contractor** and click **`Approve`** on **`KS-2026-0001`** (unlocking payable earned wages of `₹8,000`).

4. **Log Partial Payment & Detect ₹3,000 Shortfall (Worker)**  
   Switch Role back to **Worker** and click **`3) Payment`** (`"Rajan ne paanch hazaar diye"`). Confirm **`₹5,000 (Cash)`** linked to **`KS-2026-0001`** to immediately surface the **`₹3,000` shortfall alert** on **My Wages**.

5. **File Grievance, Verify SHA-256 Chain & Print Bilingual Report**  
   Click **`4) Grievance`** (`"Pay nahi mila"`) or **`Raise Grievance`** to submit **`GR-0001`** with auto-attached records and payments. Open **Documents**, click **`Verify Audit Chain`** (`Chain Verified (N/N blocks intact)`), and click **`Print / Save Bilingual Evidence Report`** for a printable English + Hindi/Kannada evidence dossier.
