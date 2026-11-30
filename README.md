# CoU Bus Seat Allocation — Group 5

**Seat Allocation Engine, Waitlist & Priority Management** | Node.js + Express + PostgreSQL

This repository is a course-project scaffold for SRS requirements **FR-G5-01–FR-G5-09**. It provides a runnable API and a suggested five-person Git workflow. It is not production-ready and is not yet integrated with Groups 1–4.

## SRS coverage

| Requirement | Implementation / endpoint |
|---|---|
| FR-G5-01 | `POST /api/trips/:tripId/waitlist` — waitlist when trip is full |
| FR-G5-02 | Allocation service selects eligible rider by priority rank then FIFO |
| FR-G5-03 | Pending offer expiry defaults to 10 minutes (`OFFER_WINDOW_MINUTES`) |
| FR-G5-04 | Expiry worker and response-time expiry advance to next rider |
| FR-G5-05 | `GET/PUT /api/admin/priority-rules` — configurable categories/ranks |
| FR-G5-06 | `GET /api/trips/:tripId/waitlist/me` — rider position/status |
| FR-G5-07 | `DELETE /api/trips/:tripId/waitlist/me` — leave before offer |
| FR-G5-08 | Confirmed booking prevents waitlist entry |
| FR-G5-09 | `allocation_audit_logs` records event, timestamp, reason and metadata |

## Stack / requirements

- Node.js 18+ (tested syntax with Node 22)
- PostgreSQL 13+
- Express 4, `pg`, `dotenv`

## Local setup

```bash
# 1) Clone and enter repository
git clone https://github.com/OWNER/CoU-Bus-Seat-Allocation-Group5.git
cd CoU-Bus-Seat-Allocation-Group5

# 2) Create local env
cp .env.example .env
# Edit DATABASE_URL in .env

# 3) Create database and migrate
createdb cou_group5
npm install
npm run migrate

# 4) Start API
npm run dev
```

Health check: `GET http://localhost:3000/health`

> Migration `001_group5.sql` creates demo `users`, `trips`, `seats`, and `bookings` tables for local testing. When integrating with the university project, do **not** duplicate Groups 1–4 tables: adapt migration foreign keys and column names to their agreed schema.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/trips/:tripId/waitlist` | Join (body may contain `priorityCategory`) |
| GET | `/api/trips/:tripId/waitlist/me` | Own status / position |
| DELETE | `/api/trips/:tripId/waitlist/me` | Leave while waiting |
| GET | `/api/offers/me` | List own pending offers |
| POST | `/api/offers/:offerId/accept` | Accept offer |
| POST | `/api/offers/:offerId/reject` | Reject offer; advance queue |
| GET | `/api/admin/trips/:tripId/waitlist` | Admin queue view |
| GET | `/api/admin/priority-rules` | List categories/rules |
| PUT | `/api/admin/priority-rules` | Update rules: `{ "rules": [{"category":"GENERAL","priorityRank":4,"enabled":true}] }` |
| GET | `/api/admin/audit-logs?tripId=100` | Audit history (trip filter optional) |
| POST | `/api/demo/trips/:tripId/release-seat` | Demo cancellation hook `{ "seatId": 1001 }` |

### Local demo headers (mock authentication only)

- Rider: `x-user-id: 1`, `x-role: RIDER`
- Admin: `x-user-id: 99`, `x-role: ADMIN`

These headers are **not secure**. Replace `src/middleware/auth.js` with the project's verified JWT/session middleware before deployment; never trust client-supplied role headers.

## Seed data for demo

Run after migration:

```sql
INSERT INTO users(id, category) VALUES (1,'GENERAL'),(2,'FINAL_YEAR'),(3,'STAFF'),(99,'ADMIN') ON CONFLICT DO NOTHING;
INSERT INTO trips(id,status) VALUES (100,'ACTIVE') ON CONFLICT DO NOTHING;
INSERT INTO seats(id,trip_id,seat_number,status) VALUES (1001,100,'A1','BOOKED'),(1002,100,'A2','BOOKED') ON CONFLICT DO NOTHING;
INSERT INTO bookings(id,trip_id,user_id,seat_id,status) VALUES (2001,100,2,1001,'CONFIRMED'),(2002,100,3,1002,'CONFIRMED') ON CONFLICT DO NOTHING;
```

Try joining as user 1, release seat 1001 through the demo admin endpoint, poll `/api/offers/me`, and accept the offer. The seeded `GENERAL` category has lower priority than `FINAL_YEAR` and `STAFF` according to the default rule table.

## Team assignment and branches

| Member | Feature branch | Ownership |
|---|---|---|
| 1 | `feature/member-1-waitlist` | Waitlist join/leave/status, queue-position query, validation, duplicate and booking checks; `src/services/waitlist.service.js`, waitlist controller/routes |
| 2 | `feature/member-2-allocation` | Offer lifecycle, accept/reject/expiry, seat allocation, transaction/locking; `src/services/allocation.service.js`, offers controller/routes, worker |
| 3 | `feature/member-3-priority` | Category/rank rules, validation and ranking; priority controller/routes, rule logic, schema defaults |
| 4 | `feature/member-4-admin-api` | Admin queue/audit endpoints and frontend integration contract; admin controller/routes, API docs/UI |
| 5 | `feature/member-5-database-testing` | Migrations, indexes, audit, integration, tests, Postman/curl collection, release verification |

### Git workflow

- `main`: final submission/stable branch
- `develop`: shared integration branch
- Each member's feature branch starts from `develop` and submits a Pull Request **to `develop`**, not `main`.
- Member 5 reviews migrations and test results; team resolves conflicts on `develop`.
- Once the team approves and demo passes, merge `develop` into `main`.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`docs/member-work/`](docs/member-work/) for exact commands.

## Tests and verification

```bash
npm test                 # currently scaffold-level tests
npm run check            # syntax check all JavaScript files
```

PostgreSQL integration tests are still required: duplicate join, booked rider, trip not active, trip not full, queue priority/FIFO, cancel/leave, offer acceptance, rejection/expiry advancing, two concurrent seat releases, two concurrent accepts, and audit event correctness.

## Known gaps / production checklist

- [ ] Replace demo header authentication with Group 1/2's auth middleware and server-verified roles.
- [ ] Align core tables and identifiers with Groups 1–4; remove demo-only schema from production migration.
- [ ] Add notification integration (offer-created, reminder, expired) via Group 8 / agreed notification service.
- [ ] Build rider/admin frontend (this repository currently exposes API only).
- [ ] Add schema validation, rate limiting, structured logging, error redaction, and secrets management.
- [ ] Add DB-backed integration and concurrency tests; review transaction lock ordering.
- [ ] Confirm business rules for offer timeout, priority eligibility, and rank updates with SRS stakeholders.
- [ ] Configure CI and branch protections/review policy after repository creation.

## License / course use

Course project scaffold; add the course/team's required license and attribution before public release.
