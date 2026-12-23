# Event Budget Planner

A responsive web app for planning event budgets. Choose an event type, set an overall budget, select the categories you need, and enter a planned amount for each. The dashboard updates with the planned total, remaining budget, and a category allocation chart.

Plans are stored in the current browser using local storage. When Supabase is configured, users can create an email/password account and sync their plan across devices. The first successful sign-in copies the current browser plan into that account. The initial version includes wedding, birthday, corporate, and other event templates. Daily expense tracking and mobile applications are future extensions, not part of this version.

## Run locally

Requirements: Node.js and npm.

### Enable cloud profiles

1. Create a Supabase project.
2. Run [`supabase/migrations/20261223000000_create_user_budget_plans.sql`](./supabase/migrations/20261223000000_create_user_budget_plans.sql) in the Supabase SQL Editor. Its row-level security policies restrict each account to its own plan.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project API settings. Use the publishable/anon key only; never put a `service_role` or secret key in this browser app.
4. In Supabase Auth URL configuration, allow the local app URL (for example `http://localhost:5173`) and the deployed app URL. Email confirmation behavior is controlled by the Supabase project’s Auth settings.
5. Restart the Vite server after changing `.env.local`.

```bash
npm install
npm run dev
```

Open the local address printed by Vite. To verify a production build:

```bash
npm run build
```

## Current scope

- Responsive web-first interface built with React, TypeScript, and Vite.
- Selectable event categories with editable planned amounts.
- Overall budget, planned total, remaining/over-budget calculation, and visualization.
- Currency selection for INR, USD, and GBP.
- Clear an individual planned amount or start a fresh plan while keeping the selected event and currency.
- Save a print-ready budget report as PDF or share a structured budget through the user's email app.
- Browser local storage for guests; optional Supabase email/password profiles for cross-device sync.
