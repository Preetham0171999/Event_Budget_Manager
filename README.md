# Event Budget Planner

A responsive web app for planning event budgets. Choose an event type, set an overall budget, select the categories you need, and enter a planned amount for each. The dashboard updates with the planned total, remaining budget, and a category allocation chart.

Plans are stored in the current browser using local storage. When Supabase is configured, users can create an email/password account and sync their plan across devices. The first successful sign-in copies the current browser plan into that account. Users can request a password reset from the sign-in page or change their password from the signed-in Profile menu. The initial version includes wedding, birthday, corporate, and other event templates. Daily expense tracking and mobile applications are future extensions, not part of this version.

## Run locally

Requirements: Node.js and npm.

### Enable cloud profiles and saved plans

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `20261223000000_create_user_budget_plans.sql` if it has not already been applied, then run `20261224000000_create_saved_budget_plans.sql` and `20261224100000_create_saved_planner_plans.sql`. The second migration preserves existing event plans as saved snapshots; the third adds protected cloud snapshots for trip and monthly plans.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project API settings. Use the publishable/anon key only; never put a `service_role` or secret key in this browser app.
4. In Supabase Auth URL configuration, allow the local app URL (for example `http://localhost:5173`) and the deployed app URL as redirect URLs. Password recovery emails redirect back to the app root, where the user can set a new password. Email confirmation behavior is controlled by the Supabase project’s Auth settings.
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
- Planner selection page for event, trip, and monthly budget planning.
- Shared profile page with sign-in/sign-up and a view of saved plans across planner types.
- Selectable event categories with editable planned amounts.
- Trip planner with destination, dates, travelers, budget categories, and per-traveler estimates.
- Monthly planner with take-home income, planned categories, savings, and remaining amount.
- Add and name custom categories in event, trip, and monthly plans.
- Overall budget, planned total, remaining/over-budget calculation, and visualization.
- Currency selection for INR, USD, and GBP.
- Clear an individual planned amount or start a fresh plan while keeping the selected event and currency.
- Save a print-ready budget report as PDF or share a structured budget through the user's email app.
- Use the in-app help widget to find answers to common planner and account questions.
- Save named snapshots of plans, open and edit them, duplicate or rename them, and delete snapshots no longer needed.
- Browser local storage for guests; optional Supabase email/password profiles for cross-device sync of event plans and trip/monthly snapshots.
