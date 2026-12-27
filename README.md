# MediTrack

A full-stack healthcare platform: patients book consultations and lab tests, doctors manage
records and prescriptions, diagnostic centers run bookings and reports, and admins oversee the
whole platform.

## Tech stack

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Backend | Java 21, Spring Boot 4, Maven |
| Database | PostgreSQL 17 (Flyway migrations) |
| Cache / limits | Redis 7 (rate limiting) |
| Object storage | S3-compatible storage via MinIO Java SDK (medical records, lab reports); dev server is RustFS — MinIO's public images were withdrawn from Docker Hub in Sep 2026 |
| Localization | Bangladesh: BDT (৳) currency, `Asia/Dhaka` timezone, `+880` phone numbers, Bangladeshi cities |
| Email (dev) | Mailpit (outbox + inbox at http://localhost:8025) |

## Repository layout

```
meditrack/
├── backend/           Spring Boot API (com.meditrack.*)
│   └── src/main/resources/db/migration/   Flyway SQL (V1..V7)
├── frontend/          React + Vite SPA
├── docs/API.md        Authoritative API contract (backend + frontend)
├── docker-compose.yml postgres, redis, storage (S3), mailpit
└── README.md
```

## Quick start

### 1. Infrastructure

```bash
docker compose up -d
```

Starts PostgreSQL 17 (`localhost:5432`), Redis 7 (`localhost:6379`), S3-compatible
storage (`localhost:9000`, console at `:9001`), and Mailpit (`localhost:8025`).
The backend auto-creates the `meditrack-records` bucket on boot.

> Windows note: if a locally installed PostgreSQL already occupies `5432`, map the
> container to a free host port instead (e.g. `"15432:5432"`) and start the backend
> with `DB_HOST=127.0.0.1 DB_PORT=15432`.

### 2. Backend

```bash
cd backend
mvn spring-boot:run
```

Flyway applies migrations on boot; demo users are seeded automatically
(`app.seed.enabled=true`). API base: `http://localhost:8080`, Swagger UI at
`http://localhost:8080/swagger-ui.html`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite dev server: `http://localhost:5173` (proxies `/api` to the backend).

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@meditrack.local` | `Admin@123` |
| Patient | `patient@meditrack.local` | `Patient@123` |
| Doctor | `doctor@meditrack.local` | `Doctor@123` |
| Center | `center@meditrack.local` | `Center@123` |

## Tests

```bash
cd backend
mvn test
```

- `JwtServiceTest` — pure unit tests for token generation/parsing.
- `AuthFlowTest` — register → login → `/me` → refresh rotation → **reuse detection**.
- `AppointmentConcurrencyTest` — N patients racing for one slot; exactly one wins
  (pessimistic slot lock + optimistic `@Version` + partial unique index backstop).

Integration tests use Testcontainers (`postgres:17-alpine`), so **Docker must be running**.
Test profile (`application-test`) disables rate limiting, email and seeding.

## Features

- **Auth / RBAC** — JWT access tokens (15 min) + rotating refresh tokens (7 days, SHA-256 at
  rest, family reuse detection), roles `PATIENT | DOCTOR | CENTER | ADMIN`, Redis fixed-window
  rate limiting on auth endpoints.
- **Patient management** — profile, notes, dashboard, timeline.
- **Doctor discovery** — search/filter, availability slots.
- **Appointments** — booking with double-booking prevention, reschedule/cancel, reminders.
- **Diagnostic centers** — test catalog, bookings, report upload (S3 storage), revenue stats.
- **Medical records** — versions, presigned storage download URLs, audit trail.
- **Access control** — patients grant doctors time-boxed record permissions; access requests.
- **Prescriptions** — items + PDF export (PDFBox).
- **Notifications** — in-app + SSE stream + email outbox processed by a scheduler.
- **Admin / analytics** — user management, verification queue, audit logs, overview & booking
  time-series, platform settings.

## API contract

See [`docs/API.md`](docs/API.md) — the single source of truth for backend and frontend.
