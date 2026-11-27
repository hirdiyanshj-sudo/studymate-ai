# StudyMate AI — CBSE Classes 1–12 AI Learning Platform

StudyMate AI is a full-stack educational SaaS platform built with **Next.js (App Router), TypeScript, Tailwind CSS, Recharts, Node.js**, and **Supabase PostgreSQL** (with an automatic zero-config local **SQLite** relational fallback using the identical 24-table CBSE schema).

## Implemented Pages

1. `/` — Landing Page
2. `/auth/login` — Student & Admin Sign In (+ Demo Student Login)
3. `/auth/register` — Student Registration, Email Verification Token & Academic Profile Setup
4. `/auth/forgot-password` — Password Recovery Flow
5. `/dashboard` — Personalized Student Dashboard + Chapter Progress
6. `/tutor` — AI Study Tutor (6 Teaching Modes, History, File/Image OCR & Vision, Vector RAG Citations)
7. `/library` — CBSE Educational Library (Class -> Subject -> Textbook -> Chapter -> Topic -> Notes -> Exercises -> Solutions)
8. `/question-bank` — Verified CBSE Question Bank (MCQ, MSQ, Assertion-Reason, Case-Study, Competency, Numerical, Short/Long Answer)
9. `/materials` — Study Materials & Notes (PDF, DOCX, PPTX, PNG/JPG/WEBP OCR, Equation Detection, + Quiz/Flashcards Generator)
10. `/resources` — Official CBSE, NCERT, Exemplar, DIKSHA, ePathshala, NROER, SWAYAM & PM e-VIDYA Hub
11. `/flashcards` — SM-2 Spaced Repetition Flashcards (3D Flip + AI Deck Generator)
12. `/sample-papers` — Sample Test Papers (Timed Exams, Step-Wise Marking Rubric, Deductions, PDF Scorecard Export & Manual Review)
13. `/quizzes` — Interactive Quizzes (Daily, Subject, Topic, Random, Timed & Verified AI/Bank Generation)
14. `/revision` — Revision Tests (Daily/Weekly/Monthly, Mistake Recovery, Weak Topics, Spaced Repetition)
15. `/reports` — Progress Reports & Downloadable Academic Summaries
16. `/self-analysis` — Self-Analysis (6 Interactive Recharts Graphs + Chapter Accuracy & AI Mentor Report)
17. `/planner` — Personalised Study Planner, AI Exam Schedule, Calendar `.ics` Export & Focus Timer
18. `/profile` & `/settings` — Student Profile, Email Verification, Theme, AI/DB Status & Security
19. `/admin` — Role-Protected Admin Control Center (Textbooks, Chapters, Official Ingestion, Question Moderation, Manual Grading Reviews, Users & Roles, AI Usage Logs, Academic Sessions, DB Backup)

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Key environment variables (keep secrets strictly in `.env.local`, never commit them):
- `AUTH_SECRET`: Secret string (32+ chars) for signing HTTP-only JWT session cookies.
- **AI Provider (`AI_PROVIDER` & `AI_MODEL`)**:
  - `gemini`: Set `GEMINI_API_KEY` (e.g. `gemini-3.6-flash` / `gemini-flash-lite-latest`)
  - `openai`: Set `OPENAI_API_KEY` (e.g. `gpt-4o-mini`)
  - `anthropic`: Set `ANTHROPIC_API_KEY`
  - `groq`: Set `GROQ_API_KEY`
  - `openrouter`: Set `OPENROUTER_API_KEY`
  - `ollama`: Set `AI_BASE_URL="http://localhost:11434/v1"`
- **Database (Supabase PostgreSQL)**:
  - Run `supabase/schema.sql` (fresh setup) or `supabase/migrations/001_cbse_upgrade.sql` (upgrade existing Supabase DB) in Supabase SQL Editor.
  - Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
  - If Supabase variables are omitted locally, StudyMate AI runs automatically against `data/studymate.db` (`node:sqlite`) with demo student seed (`demo@studymate.ai` / `StudyMate123!`).

### 3. Admin Setup & Educational Resource Ingestion
- Default local admin account seeded in `src/lib/db/cbse-library-seed.ts`: `admin@studymate.ai` (set `ADMIN_SEED_PASSWORD` in `.env.local` before first start, or defaults to `AdminStudyMate123!` in local dev only).
- Sign in as Admin and open `/admin` to add NCERT/CBSE textbooks, ingest legal direct PDFs from allowlisted official domains (`ncert.nic.in`, `cbseacademic.nic.in`, `cbse.gov.in`, `epathshala.nic.in`, `diksha.gov.in`, `nroer.gov.in`, `swayam.gov.in`, `pmevidya.education.gov.in`), upload local textbook/chapter files, moderate questions, review disputed subjective answers, inspect AI usage/error logs, and export database backups.

### 4. Run Tests, Build & Production Server
```bash
npx tsc --noEmit
node --test tests/*.test.mjs
npm run build && npm start
```
