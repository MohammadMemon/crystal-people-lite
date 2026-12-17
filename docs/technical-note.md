# Crystal People (Lite) — One-Page Technical Document

## Architecture
- **Frontend**: Next.js (App Router, TypeScript, Tailwind CSS). A single role-switched entry (`src/app/page.tsx`) backed by `localStorage` renders `LoginView`, `ManagerView`, or `EmployeeView` for 1 hardcoded Manager and 20 hardcoded Employees (`src/lib/users.ts`).
- **Database**: Supabase Postgres with one `reviews` table (`supabase/schema.sql`) storing `employee_id`, `employee_name`, `manager_name`, `review_month`, three 1–5 integer scores (`output_quality`, `attendance`, `teamwork`), `comment`, and `created_at`. Indexed on `(employee_id, review_month desc, created_at desc)` for fast timeline queries, with a unique index on `(employee_id, review_month)` so monthly check-ins upsert cleanly.
- **AI Integration**: Server-side Next.js route (`src/app/api/ai/route.ts`) calling Google Gemini (`gemini-3.5-flash-lite`) via plain `fetch` so `GEMINI_API_KEY` stays off the client.

## Why AI Is Used This Way (Short Note)
Monthly check-ins fail in three places: managers rush and write vague comments ("good job", "be on time") that ignore score trends, employees see isolated numbers without a clear takeaway, and managers reviewing a 20-person roster struggle to spot cross-team patterns or regressions in time. Rather than adding a decorative chatbot, AI sits directly at those three friction points:
1. **Manager Feedback Coach (`mode: "coach"`)**: Takes the 1–5 dimension scores, the employee's previous month's review, and the manager's rough notes to draft/polish specific, constructive feedback grounded in actual numbers.
2. **Employee Progress Digest (`mode: "digest"`)**: Summarizes up to 6 months of an employee's check-in history into three structured takeaways—Strengths, Trend, and Next Month Focus.
3. **Team Pulse (`mode: "team_pulse"`)**: Aggregates all submitted check-ins for the selected month alongside month-over-month average deltas into a leadership briefing—Needs Attention, Standouts to Recognize, and Team-Wide Pattern.

## What I Would Improve With More Time
- **Real Authentication & RLS**: Replace hardcoded users with Supabase Auth and Row-Level Security so employees can only read their own rows and managers can only write for their direct reports.
- **Automated Multi-Month Alerts**: Proactively flag consecutive multi-month score drops across the 20-person roster without requiring a manual Team Pulse run.
