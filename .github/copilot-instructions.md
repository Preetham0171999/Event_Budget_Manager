# Event Budget Planner

## Project overview

A responsive, web-first event budget planner built with React, TypeScript, and Vite. The first release helps people plan an event by selecting budget categories, entering planned amounts, and reviewing an allocation chart.

## Project conventions

- Keep UI components and domain types in TypeScript.
- Keep event category definitions separate from user-entered budget data.
- Persist the current plan in browser local storage; report storage errors visibly.
- Make layouts work on narrow mobile screens as well as desktop. Keep the data model independent of browser UI so a future mobile client can reuse the same concepts.
- Do not add daily expense tracking, accounts, remote services, or other unrequested integrations without confirmation.
- Run `npm run build` after code changes.
