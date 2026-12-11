# Phase 01 — Repository Foundation

## Objective
Create a reliable, minimal application foundation without prematurely building the full product.

## Tasks
- Inspect existing repository and preserve existing work.
- Configure React, Vite and TypeScript if absent.
- Configure routing suitable for GitHub Pages.
- Establish formatting, lint, typecheck and test scripts.
- Add environment variable example with placeholders only.
- Add a safe `.gitignore`.
- Add CI workflow for install, lint, typecheck, test and build.
- Add a minimal accessible application shell and not-found route.
- Confirm Vite base-path strategy.

## Do not
- add Supabase secrets;
- implement fake registration;
- add 3D dependencies before need;
- create a giant placeholder dashboard.

## Exit criteria
- clean install;
- lint/typecheck/tests/build pass;
- app loads at root and nested hash route;
- no secrets committed;
- phase branch pushed and reported.
