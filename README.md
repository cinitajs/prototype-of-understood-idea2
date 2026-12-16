# UNDERSTOOD — Educational Comprehension SaaS Platform

> *"Understanding is more than saying YES."*

UNDERSTOOD connects teachers and students around real comprehension evidence. Students have safe, structured spaces to express confusion, explain ideas to peers, collaborate on questions, and share teaching feedback. Teachers get real-time analytics, aggregated teaching reviews, alternative explanation publishing, printable/CSV reports, and a transparent rule-based learning analysis engine.

---

## Core Features

### Authentication & Role Security
- Separate **Student** and **Teacher** registration flows with role-specific fields (`student_identifier` / `subject`)
- Session persistence, login, logout, password reset, and profile editing
- Strict server-side authorization & role immutability (`profiles.role` cannot be modified from client requests)
- Protected `/student/*` and `/teacher/*` routes

### Student Services
1. **I Don't Understand** (`/student/difficulties`) — Private difficulty reporting (5 structured difficulty categories + optional note), live status tracking, and teacher responses. Student identity is hidden from classmates and visible only to the class teacher.
2. **Explain to a Friend** (`/student/explain`) — Peer educational publishing with examples, image/audio uploads, drafts, teacher moderation (`approved`, `rejected`, `needs_revision`), helpful votes, and comments on approved posts.
3. **Let's Collaborate** (`/student/collaborate`) — Lesson-scoped Q&A discussion forum with search, lesson filters, threaded replies, helpful votes, and teacher highlights/corrections.
4. **My Learning Voice** (`/student/voice`) — Private structured feedback on lesson clarity, preferred learning methods, and teaching speed.

### Teacher Services
1. **Understand Your Students** (`/teacher/students`) — Class, lesson, student, and date-range filters; student evidence profiles; quiz vs. self-assessment comparisons; difficulty report responses; and rule-based learning alerts with intervention logging.
2. **Review Your Teaching** (`/teacher/teaching`) — Anonymous aggregated charts (Recharts) for clarity ratings, teaching pace, and preferred learning methods plus anonymized comments.
3. **Alternative Explanations** (`/teacher/alternatives`) — Publish supplementary explanations, worked examples, practice exercises, and media (image, video, audio) with student view tracking.
4. **Class Reports** (`/teacher/reports`) — Live database reports with **CSV export** (formula-injection protected) and **clean printable view**.

### Transparent Rule-Based Learning Analysis Engine
Located in `src/lib/analysis/rule-engine.ts`:
- Evaluates converging evidence across quiz attempts, repeated concept mistakes, confidence-vs-quiz mismatches, difficulty reports, and repeated discussion questions.
- Never flags a student from a single isolated mistake.
- Clearly frames every alert as a supportive teaching recommendation, not a formal diagnosis.

---

## Architecture & Database

### Dual-Mode Persistent Backend
- **Supabase Mode (Production / Cloud):** Automatically activates when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured in `.env.local`. Uses Supabase Auth, PostgreSQL with Row Level Security (RLS), and Supabase Storage (`lesson-resources` and `student-explanations` buckets).
- **Local Persistent SQLite Mode (Zero-Config Local Verification):** When Supabase environment variables are absent, UNDERSTOOD automatically uses Node's built-in `node:sqlite` database (`.data/understood.db`), scrypt password hashing, HMAC-signed HttpOnly session cookies, and local `.data/uploads/` storage, while displaying a transparent **"Local Persistent Mode (Supabase unconfigured)"** badge in the top bar.

### Database Migrations (`supabase/migrations/`)
1. `001_initial_schema.sql` — All 17+ tables (`profiles`, `classes`, `class_members`, `lessons`, `quizzes`, `questions`, `quiz_attempts`, `quiz_answers`, `understanding_checks`, `difficulty_reports`, `explanations`, `discussion_questions`, `discussion_answers`, `lesson_feedback`, `alternative_explanations`, `learning_alerts`, `notifications`, plus voting/comment/view tracking tables), foreign keys, indexes, and role-immutability trigger.
2. `002_rls_policies.sql` — Row Level Security policies enforcing teacher/student class scoping, private difficulty reports, private feedback, teacher-only learning alerts, and `join_class_by_code` RPC.
3. `003_storage.sql` — Storage buckets and upload/read policies with 10 MB size limit and MIME restrictions.
4. `004_seed_demo.sql` — Demo seed notes (paired with `scripts/seed-supabase.mjs`).

---

## Local Setup & Running

### Prerequisites
- Node.js 22.5+ (tested on Node.js 26.15.0)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional for Local Mode, Required for Supabase)
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
To connect Supabase:
1. Create a Supabase project at https://supabase.com.
2. Run `supabase/migrations/001_initial_schema.sql`, `002_rls_policies.sql`, and `003_storage.sql` in the Supabase SQL Editor.
3. Fill `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
4. (Optional) Seed demo data into Supabase:
   ```bash
   node --env-file=.env.local scripts/seed-supabase.mjs
   ```

### 3. Run the Development Server
```bash
npm run dev
```
Open http://localhost:3000.

---

## Isolated Demo Accounts

Demo records are tagged with `is_demo = true` and automatically seeded in local mode (or via `scripts/seed-supabase.mjs` for Supabase):

| Role | Email | Password |
| :--- | :--- | :--- |
| Teacher | `demo.teacher@understood.edu` | `DemoPass123!` |
| Student (struggling with Present Simple) | `demo.youssef@understood.edu` | `DemoPass123!` |
| Student (high mastery) | `demo.amina@understood.edu` | `DemoPass123!` |
| Student | `demo.sara@understood.edu` | `DemoPass123!` |

Demo Class Join Code: `ENG7A9` (`English Foundations — 7A (Demo)`, Lesson: `Present Simple`).

---

## Verification & Testing

Run static checks and production build:
```bash
npm run typecheck
npm run lint
npm run build
```

Run the end-to-end 23-step MVP & RBAC verification suite (against a running server):
```bash
node scripts/verify-e2e.mjs
```

---

## Deployment

1. Push repository to GitHub/GitLab.
2. Import into Vercel or your Node.js host.
3. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `UNDERSTOOD_SESSION_SECRET`, and `NEXT_PUBLIC_APP_URL`.
4. Ensure Supabase migrations `001`–`003` are applied.
5. Deploy (`npm run build && npm run start`).
