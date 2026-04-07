# Payroll Manager MVP

Personal payroll web app built with React, Material UI, Supabase, and Vercel.

## Features

- Employee management with default daily rate
- Date-based payroll entry input (daily basis)
- Deduction types and deduction amounts per entry
- Weekly and monthly overview filters
- Dashboard-first navigation
- Light/dark theme toggle and mobile-friendly layout

## Local Setup

1. Install dependencies:
   - `npm install`
2. Create env file:
   - Copy `.env.example` to `.env`
   - Set `VITE_SUPABASE_URL`
   - Set `VITE_SUPABASE_ANON_KEY`
   - Set `VITE_APP_ACCESS_CODE` (optional passcode gate)
3. Run database schema:
   - Open Supabase SQL editor
   - Paste `supabase/schema.sql` and run
4. Start app:
   - `npm run dev`

## Supabase Notes

- For this personal MVP (no sign-in), disable RLS on the tables or add permissive policies for `anon`.
- Keep your project URL and anon key in Vercel environment variables.

## Vercel Deployment

1. Push this project to a Git repository.
2. Import the repo into Vercel.
3. Set environment variables in Vercel project settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_ACCESS_CODE` (same passcode you want to require)
4. Deploy.
