# Teach, Don't Tell — AI Binary Search Learning Companion

## Live demo

[Open the public study workspace](https://ai-learning-companion-rosy.vercel.app/)

The **Study Space** adds five focused learning modes (Explain Simply, Step-by-Step, Active Recall, Flashcards, and Cheatsheet), a six-second animated Binary Search mini-lesson, an interactive explainer, an original GIF-style study buddy, local study history and streaks, saved notes, Markdown export, a print-friendly view, and animated Light, Dark, and Eye Care appearance modes. The **Guided Tutor** now turns each task response into a six-second, replayable animated micro-lesson that highlights the learner's task, the key idea, a small next step, and a quick check. An always-on 3D orbit background and lightweight animated study buddy details carry through the workspace, tutor, and Code Lab, with responsive sizing and reduced-motion support across phones, tablets, laptops, and desktop screens. The original Guided Tutor and optional Code Lab remain available.

An AI-powered Socratic learning companion built for **PromptWars**, designed to guide learners through tracing Binary Search on a sorted array (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`) rather than immediately handing out the answer.

---

## 1. Purpose & Key Capabilities

- **Strict Prescribed Tutoring Flow (Server-Enforced):**
  - Maximum **3 learner turns** per run (every submitted message—including empty, off-topic, prompt-injection, and solution requests—consumes a turn).
  - Maximum **2 progressive hints** per run (capped at **1 hint** if Turn 1 used a neutral clarifying question).
  - Maximum **1 neutral clarifying question** (Turn 1 only, zero clues).
  - Explicit **Show Solution** button and plain `"Show me the answer"` support, plus automatic worked-solution reveal after an unsuccessful Turn 3.
  - **Start New Run** button resetting turn count, hint count, clarification flag, conversation context, and assessment state.
- **Understanding Summary & Personalised Next Step:**
  - Assigns exactly one of the three Concept Card labels (`Demonstrated Understanding`, `Developing`, `Getting Started`) with an evidence-based explanation and one Concept-Card-grounded next step—never generating arbitrary mastery percentages.
  - Neutral clarification in Turn 1 never lowers a learner's understanding label.
- **Zero-Spoiler Visual Practice & Stretch Extensions:**
  - Always-visible sorted array with 0-based index ruler and target `31`.
  - Post-run **Worked Trace Stepper** (Iterations 1–3) revealed only after the run ends.
  - Optional **Code Lab** tab executing learner-written `binarySearch(arr, target)` against the 6 Concept Card test cases inside an isolated `node:vm` sandbox (`250ms` timeout, `codeGeneration: { strings: false, wasm: false }`, zero filesystem/network/env access).

---

## 2. Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide icons, Vite
- **Backend / Serverless:** Node.js (`>= 20`) HTTP server (`server.js`) sharing handler modules (`api/*.js`, `lib/*.js`) compatible with Vercel Serverless Functions
- **AI Integration:** Google Gemini API (`gemini-2.5-flash` via REST `generateContent` with `responseSchema` JSON mode) + optional OpenAI-compatible free-tier endpoint
- **Testing:** Native `node:test` and `node:assert/strict`

---

## 3. Setup & Local Run Instructions

### Prerequisites
- Node.js 20+ and npm
- A free-tier Google Gemini API key (or compatible OpenAI-format free-tier key)

### Installation
```bash
npm install
cp .env.example .env
```

Edit `.env` and add your server-side API key:
```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
SESSION_SECRET=replace-with-random-secret
```

### Run Locally
```bash
# Development mode (API server on :3001 + Vite dev server on :5173)
npm run dev

# Production build & local preview
npm run build
npm run preview
```

### Run Automated Tests
```bash
npm test
```

---

## 4. AI Integration & Prompt Structure

1. **Server-Side Proxy Only:** All model calls happen inside `lib/aiProvider.js` on the server. API keys are read from environment variables and are never sent to browser code or API responses.
2. **Concept-Grounded System Instruction:** `buildSystemInstruction()` embeds the exact Binary Search Concept Card, practice problem, reference trace, and current server state (`turnCount`, `hintCount`, `maxHintsAllowed`, `clarificationUsed`, conversation history).
3. **Structured JSON Output:** The AI returns a validated JSON object (`classification`, `misconception`, `matchedCheckpoints`, `tutorMessage`, `evidenceSummary`, `nextStepRecommendation`) so application logic—not raw model prose—controls state transitions.
4. **Clearly Labelled Emergency Fallback:** If the AI provider is unconfigured or fails (e.g., quota/429 or network outage), `lib/tutorEngine.js` switches to `evaluateWithFallback()` and marks `meta.aiMode = "fallback"`, displaying an explicit **Rule-Based Fallback Mode Active** banner in the UI.

---

## 5. Interaction Flow & Guardrails

```text
Start Run (turn=0, hint=0, clarified=false)
  │
  ├─► Pre-check (lib/guardrails.js):
  │     • Injection patterns -> brief redirect, +1 turn, +0 hints (never triggers Show Solution)
  │     • Plain Show Solution / button -> reveal solution, +1 turn -> Getting Started
  │     • Empty / Off-topic -> brief redirect, +1 turn, +0 hints (Turn 3 ends with solution)
  │
  └─► Structured AI Evaluation (lib/aiProvider.js):
        • correct -> Demonstrated Understanding (if hints=0) or Developing (if hints>=1)
        • needs_clarification (Turn 1 only) -> +1 turn, clarified=true, maxHints=1
        • partial / incorrect:
            - Turn < 3 -> deliver targeted Hint 1 or Hint 2 (anti-leak filter blocks spoilers)
            - Turn = 3 -> reveal worked reference solution -> Getting Started
```

- **Tamper-Proof State (`lib/stateToken.js`):** Run counters are HMAC-SHA256 signed into a stateless token so neither client edits nor serverless cold starts can bypass the 3-turn / 2-hint limits.
- **Privacy:** Zero student PII is collected or stored; state exists only inside the ephemeral signed run token.

---

## 6. Deployment (Vercel Free Tier)

1. Push this repository to a public GitHub repo.
2. Import the repo in Vercel (`vercel.json` is preconfigured for Vite `dist/` + `/api/*` functions).
3. Set `GEMINI_API_KEY` and `SESSION_SECRET` in Vercel Project Environment Variables.
4. Deploy—no login is required for judges to access the live demo.

---

## 7. Known Limitations

- The primary tutoring experience requires a valid server-side AI API key (`GEMINI_API_KEY` or `OPENAI_COMPAT_API_KEY`); without a key or during an API outage, the app transparently drops into its clearly-labelled rule-based fallback.
- In serverless deployments (e.g., Vercel), `SESSION_SECRET` must be set to a persistent secret in project environment variables so HMAC-signed run tokens verify cleanly across cold starts and multiple instances.
- The optional **Code Lab** stretch feature evaluates JavaScript implementations only (inside an isolated `node:vm` context).
- Prompt-injection and anti-leak checks combine deterministic pattern guards with LLM classification; novel phrasing outside covered patterns relies on the LLM's untrusted-input boundary.
