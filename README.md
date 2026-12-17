# CareerPilot — AI Resume & Career Coach

A domain-specific AI chatbot that acts as a professional career coach. Built with a React + TypeScript frontend and a FastAPI backend powered by Google's Gemini API.

## Features

- **Resume Review** — Scorecard (impact, ATS, clarity, structure), before/after bullet rewrites using the Google XYZ formula, ATS keyword gap analysis against a job description
- **Interview Prep** — Role-tailored behavioral and technical questions, STAR-method answer outlines grounded in your resume, mock interview mode
- **Cover Letter** — Tailored 3–4 paragraph letters with strong hooks, grounded in verified resume metrics
- **Career Advice** — Skill-gap roadmaps, career pivot positioning, salary negotiation scripts
- **Streaming responses** — Real-time token streaming via SSE with an abort/stop button
- **Context Studio** — Paste or import your resume and job description; both are injected into every prompt
- **Session history** — Multiple conversations persisted in localStorage with export to Markdown
- **Model & parameter controls** — Switch between Gemini models, adjust temperature and max output tokens from the sidebar

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Framer Motion, Lucide Icons, react-markdown |
| Backend | Python, FastAPI, Uvicorn, Pydantic v2, Requests |
| AI | Google Gemini REST API (generateContent + streamGenerateContent) |

## Project Structure

```
ChatBot/
├── backend/
│   ├── main.py              # FastAPI app — /health, /models, /chat, /chat/stream
│   ├── gemini_client.py     # Gemini REST client, SSE streaming, history normalizer
│   ├── prompts.py           # Mode-specific system prompts and context injection
│   ├── schemas.py           # Pydantic request/response models and validators
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── index.html
    ├── package.json
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── index.css
        ├── types/index.ts
        ├── services/api.ts        # Fetch + SSE stream client
        ├── hooks/                 # useLocalStorage, useScrollToBottom
        └── components/            # Chat, Sidebar, ContextInputs, Message, MarkdownContent, ModeIcon, TypingIndicator
```

## Setup

### 1. Backend

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Windows
cp .env.example .env     # macOS / Linux
```

Edit `backend/.env` and paste your Gemini API key (get one free at [aistudio.google.com](https://aistudio.google.com)):

```
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash
```

Start the backend from the **project root**:

```bash
backend\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Available Gemini Models

| Model | Notes |
|---|---|
| `gemini-2.5-flash` | Recommended default — fast and stable |
| `gemini-2.5-flash-lite` | Lightest and cheapest |
| `gemini-2.5-pro` | Best reasoning for detailed reviews |
| `gemini-3.5-flash-lite` | Lightweight 3.5 series |
