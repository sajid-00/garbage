# Member 1 — Waitlist API

**Branch:** `feature/member-1-waitlist` → PR into `develop`

**Own:** `src/services/waitlist.service.js`, `src/controllers/waitlist.controller.js`, `src/routes/waitlist.routes.js`, waitlist tests.

Tasks: join only when trip is active/full; deny confirmed-booking duplicates; prevent active duplicate entries; return rank/FIFO position; leave only while WAITING; test empty/full/invalid/non-active cases and concurrent join attempts. Keep category rank sourced from configured priority rules.
