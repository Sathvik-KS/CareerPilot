# CareerPilot — Domain-Specific AI Resume & Career Coach

**Subject Activity Report**

---

## 1. Executive Summary

**CareerPilot** is a domain-specific AI chatbot designed to act as a practical **Resume & Career Coach**. Unlike a generic chatbot, CareerPilot constrains its reasoning, tone, and output structure to career development workflows—specifically resume evaluation, ATS (Applicant Tracking System) keyword matching, interview preparation, cover letter drafting, and career strategy.

The application is built with a **React + TypeScript** frontend and a **FastAPI** backend that communicates with **Google's Gemini REST API**, supporting real-time Server-Sent Events (SSE) streaming, multi-turn conversation memory, and user-supplied document context (Resume + Target Job Description).

---

## 2. Problem Statement & Domain Motivation

Generic AI assistants often produce vague, overly optimistic, or fabricated career advice when given open-ended prompts. Job seekers need:
1. **Grounded feedback** that only references their actual experience, skills, and metrics without inventing employers or numbers.
2. **Structured, scannable outputs** such as scorecards, ATS keyword gap tables, STAR-method interview outlines, and Google XYZ-formula bullet rewrites.
3. **Persistent document context** so users do not have to re-paste their resume and target job description on every message.

CareerPilot solves this by combining **mode-specific system prompt engineering**, **structured context injection**, and **low-temperature generation settings** (`temperature = 0.4`, `topP = 0.9`) to deliver accurate, actionable coaching.

---

## 3. System Architecture

```text
+-----------------------------------+       HTTP / SSE        +-----------------------------------+
|      Frontend (React + Vite)      | <---------------------> |       Backend (FastAPI)           |
|                                   |                         |                                   |
|  - Chat UI & Streaming Renderer   |   POST /chat/stream     |  - Pydantic Request Validation    |
|  - Context Studio (Resume & JD)   |   GET  /health          |  - Domain Prompt Builder          |
|  - Coaching Mode Switcher         |   GET  /models          |  - History Turn Normalizer        |
|  - LocalStorage Session History   |                         |  - Gemini REST API Client         |
+-----------------------------------+                         +-----------------+-----------------+
                                                                                |
                                                                                | HTTPS (REST / SSE)
                                                                                v
                                                              +-----------------------------------+
                                                              |   Google Gemini API (v1beta)      |
                                                              |   Default: gemini-2.5-flash       |
                                                              +-----------------------------------+
```

### Technology Stack
| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Framer Motion, Lucide Icons, `react-markdown`, `remark-gfm`, Plain CSS (Dark/Light themes) |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic v2, `requests`, `python-dotenv` |
| **AI / LLM** | Google Gemini REST API (`generateContent` & `streamGenerateContent`) |
| **Persistence** | Browser `localStorage` for sessions, settings, theme, and attached documents |

---

## 4. Core AI & Domain Features

### 4.1 Four Specialized Coaching Modes
Each mode switches the backend's system instruction rubric (`backend/prompts.py`) and updates the frontend's starter prompts and UI indicators:
1. **Resume Review (`resume-review`)**: Produces a `/10` Scorecard table (Impact & Metrics, ATS Alignment, Clarity, Structure), Top 3 High-Impact Fixes, Before/After rewrites using the **Google XYZ formula** (*Accomplished [X] as measured by [Y] by doing [Z]*), and an ATS Keyword Gap table when a job description is attached.
2. **Interview Prep (`interview-prep`)**: Generates role-tailored behavioral and technical questions, explains what the interviewer is testing, builds **STAR** (Situation, Task, Action, Result) outlines grounded in the user's resume, and supports one-question-at-a-time mock interviews.
3. **Cover Letter (`cover-letter`)**: Drafts concise 3–4 paragraph (~250–350 word) cover letters with a strong opening hook, avoiding generic clichés and tying verified resume metrics to job requirements.
4. **Career Advice (`career-advice`)**: Provides 30/60/90-day skill-gap roadmaps, career pivot positioning, and salary/offer negotiation scripts.

### 4.2 Context Studio (Document Grounding)
- Users can paste or import (`.txt`, `.md`, `.tex`) their **Resume** and **Target Job Description** via the collapsible Context Studio (`ContextInputs.tsx`).
- On every request, `build_system_instruction()` injects both documents with explicit status flags (`Provided` / `Not provided`) and enforces strict **anti-hallucination rules**: the model is instructed never to fabricate metrics, companies, or credentials, and to use placeholders like `[X%]` or `[$X]` when data is missing.

### 4.3 Multi-Turn History Normalization
- Gemini's `contents` API requires conversations to begin with a `user` turn and alternate cleanly between `user` and `model`.
- `normalize_history()` in `backend/gemini_client.py` filters out `system` and empty messages, drops leading assistant messages, maps `assistant` to `model`, and merges consecutive same-role turns automatically.

### 4.4 Real-Time Streaming & Reliability
- **SSE Streaming (`POST /chat/stream`)**: Streams tokens incrementally to the UI with a live typing/streaming indicator and an **Abort/Stop** button.
- **Validation & Safety**: Pydantic validators (`backend/schemas.py`) reject whitespace-only prompts and malformed model IDs; `_resolve_model()` in `backend/main.py` enforces an allowlist of supported models.
- **Error Handling**: Clearly distinguishes network/backend-offline errors from API quota (`429`), high-demand (`503`), authentication (`401`/`403`), and safety-filter stops.

### 4.5 Supported Models & Generation Parameters
- **Available Models**: `gemini-2.5-flash` (default), `gemini-2.5-flash-lite`, `gemini-2.5-pro`, `gemini-3.5-flash-lite`.
- **Tuned Defaults**: `temperature = 0.4` (prioritizing factual accuracy over randomness), `topP = 0.9`, and `max_tokens = 4096` (preventing truncation on detailed reviews), all adjustable from the sidebar settings panel.

---

## 5. Project File Structure

```text
ChatBot/
├── backend/
│   ├── __init__.py          # Package marker
│   ├── main.py              # FastAPI app, CORS, /health, /models, /chat, /chat/stream
│   ├── gemini_client.py     # Gemini REST client, SSE streaming, history normalization
│   ├── prompts.py           # Domain-specific system prompts & context builder
│   ├── schemas.py           # Pydantic models & input validators
│   ├── requirements.txt     # Python dependencies
│   └── .env.example         # Environment variable template
├── frontend/
│   ├── index.html           # App shell & fonts
│   ├── package.json         # Frontend dependencies & scripts
│   ├── vite.config.ts       # Vite config with manual chunk splitting
│   └── src/
│       ├── App.tsx          # Root component
│       ├── main.tsx         # React entry point
│       ├── index.css        # Design system (dark & light themes)
│       ├── types/index.ts   # TypeScript types & mode configurations
│       ├── services/api.ts  # Fetch & SSE stream client
│       ├── hooks/           # useLocalStorage & useScrollToBottom
│       └── components/      # Chat, Sidebar, ContextInputs, Message, MarkdownContent, ModeIcon, TypingIndicator
└── REPORT.md                # This project report
```

---

## 6. How to Run Locally

### 1. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Add your GEMINI_API_KEY in backend/.env
```
Start the backend from the project root:
```bash
backend\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 7. Conclusion & Future Enhancements

CareerPilot demonstrates how an LLM can be transformed from a general-purpose assistant into a reliable **domain-specific AI application** through structured prompt engineering, document context grounding, strict input/output validation, and a responsive streaming UI.

**Possible Future Enhancements**:
- Direct PDF/DOCX resume parsing on the backend.
- Side-by-side diff view for before-and-after resume bullet rewrites.
- Server-side database persistence for user profiles and session history.
