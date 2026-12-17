# Crystal People (Lite)

Lightweight monthly performance check-in tool for a 20-employee team at Crystal Group.

## Stack
- **Next.js (App Router) + Tailwind CSS**
- **Supabase** (`reviews` table)
- **Google Gemini 3.5 Flash Lite** (free tier via `/api/ai` route)

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure Supabase**
   - Create a Supabase project.
   - Run `supabase/schema.sql` in the Supabase SQL Editor.
   - (Optional) Run `supabase/seed.sql` to populate sample historical check-ins.

3. **Environment variables**
   ```bash
   cp .env.example .env.local
   ```
   Fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `GEMINI_API_KEY` (from Google AI Studio)

4. **Run locally**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. Use **Quick Demo** on the login screen to switch between Manager and Employee views.

## Deploy to Vercel
Push to GitHub, import the repo in Vercel, add the three environment variables above, and deploy.
