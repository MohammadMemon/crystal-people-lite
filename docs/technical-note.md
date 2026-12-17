# Crystal People (Lite) — One-Page Technical Document

## Architecture
- **Frontend**: Next.js (App Router, TypeScript, Tailwind CSS). A single role-switched entry (`src/app/page.tsx`) backed by `localStorage` renders `LoginView`, `ManagerView`, or `EmployeeView` for 1 Manager and 20 Employees (`src/lib/users.ts`), with shared formatting and avatar helpers in `src/lib/format.ts`.
- **Database**: Supabase Postgres with one `reviews` table (`supabase/schema.sql`) storing `employee_id`, `employee_name`, `manager_name`, `review_month`, three 1–5 integer scores (`output_quality`, `attendance`, `teamwork`), `comment`, and `created_at`. Indexed on `(employee_id, review_month desc, created_at desc)` for timeline queries, with a unique index on `(employee_id, review_month)` so monthly check-ins upsert cleanly.
- **AI Integration**: Server-side Next.js route (`src/app/api/ai/route.ts`) calling Google Gemini (`gemini-3.5-flash-lite`) via `fetch` so `GEMINI_API_KEY` stays off the client.

## Current Features
- **Quick Demo & Role Switching (`LoginView`, `src/app/page.tsx`)**: One-click sign-in as Manager or any of the 20 Employees, plus a top-bar switcher to jump between roles.
- **Manager Check-In Dashboard (`ManagerView`)**:
  - **KPI Overview Strip**: Live completion count and progress bar, team average with month-over-month (MoM) delta, clickable `Needs Attention` filter count, top performer highlight, and per-dimension averages (`Output Quality`, `Attendance`, `Teamwork`).
  - **Team Roster Rail**: Searchable 20-employee list with `All / Pending / Flagged` filter tabs, pastel initials avatars, and reviewed score badges.
  - **Check-In Workspace**: Displays the employee's prior month check-in (or a first check-in baseline notice), 5-segment score bars with MoM deltas, an upsertable 1–5 rating form, and a `Review next` flow to step through pending employees.
  - **Team Pulse Slide-Over Drawer**: On-demand AI leadership summary opened from the header without displacing the main workspace.
- **Employee Score History (`EmployeeView`)**: Personal score overview, performance summary, and chronological monthly timeline of check-in ratings and manager comments.
- **Grounded Check-In Assistant (`ChatWidget`)**: Ephemeral session chat (`Ask about team` in the Manager header; `Ask about reviews` in Employee view) with role-specific quick prompts grounded in the active check-in context.

## Why AI Is Used This Way
AI is wired into four focused touchpoints in `src/app/api/ai/route.ts`:
1. **Manager Feedback Coach (`mode: "coach"`)**: Uses the 1–5 dimension scores, previous month's review, and rough manager notes to draft specific, constructive feedback grounded in actual numbers.
2. **Employee Progress Digest (`mode: "digest"`)**: Summarizes up to 6 months of an employee's check-in history into Strengths, Trend, and Next Month Focus.
3. **Team Pulse (`mode: "team_pulse"`)**: Aggregates submitted check-ins and MoM deltas for the selected month into Needs Attention, Standouts to Recognize, and Team-Wide Pattern.
4. **Grounded Q&A (`mode: "chat"`)**: Answers ad-hoc manager or employee questions strictly from the loaded check-in context for 1-on-1 prep, trend checks, and follow-ups.

## What I Would Improve With More Time
- **Real Authentication & RLS**: Replace hardcoded users with Supabase Auth and Row-Level Security so employees only read their own rows and managers only write for direct reports.
- **Automated Multi-Month Alerts**: Proactively flag consecutive multi-month score drops across the roster without requiring a manual Team Pulse run.
