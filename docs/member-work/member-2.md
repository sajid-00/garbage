# Member 2 — Seat allocation and offers

**Branch:** `feature/member-2-allocation` → PR into `develop`

**Own:** `src/services/allocation.service.js`, offer controller/routes, expiry worker, allocation tests.

Tasks: offer released seats to highest-ranked eligible WAITING rider; default offer window 10 minutes; accept/reject; expiry and next-rider advancement; protect allocation with PostgreSQL transactions and consistent locks; test simultaneous releases/acceptances and expiry boundary. Review lock ordering before integration.
