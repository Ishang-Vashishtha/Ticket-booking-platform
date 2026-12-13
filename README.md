# TicketLedger — Event Ticket Booking System

A full-stack, concurrency-safe Event Ticket Booking System built with **Node.js, TypeScript, Express, PostgreSQL 16, React 18, Tailwind CSS, SCSS, and Three.js**, engineered strictly with **Test-Driven Development (Red → Green → Refactor)** and **SOLID** principles inside a multi-service **Docker Compose** environment.

---

## 1. Project & System Overview

### Multi-Layered SOLID Architecture
The backend follows strict separation of concerns with constructor-based **Dependency Injection** wired in [`backend/src/container.ts`](backend/src/container.ts):

```text
HTTP Request
   │
   ▼
Routes (authRoutes, eventRoutes, bookingRoutes)
   │  └─ Middlewares: authMiddleware, requireRole, validateBody/Query, validateUuidParam
   ▼
Controllers (AuthController, EventController, BookingController)
   │  └─ Extracts validated inputs & maps domain outputs to HTTP status codes
   ▼
Services (AuthService, EventService, BookingService)
   │  └─ Business invariants, RBAC checks, ACID TransactionManager orchestration
   ▼
Repositories (PgUserRepository, PgEventRepository, PgBookingRepository)
   │  └─ Parameterized SQL queries & row-to-entity mapping behind interfaces
   ▼
PostgreSQL 16 (ticket_booking / ticket_booking_test)
```

### PostgreSQL 16 Database Schema & Constraints
Migrations in [`backend/src/db/migrations/`](backend/src/db/migrations) enforce data integrity directly in PostgreSQL:
- **`users`**: `UUID` primary key (`gen_random_uuid()`), normalized lowercase `email` (`UNIQUE` + `CHECK (email = lower(trim(email)))`), `bcrypt` `password_hash`, and `role CHECK (role IN ('user', 'admin'))`.
- **`events`**: `UUID` primary key, unique `event_code` (plus case-insensitive unique B-tree index `uq_events_event_code_lower`), `NUMERIC(10, 2)` `ticket_price` (`CHECK >= 0`), `INTEGER` `seats_available` (`CHECK >= 0`), and B-tree indexes on `event_datetime`, `LOWER(category)`, `ticket_price`, `LOWER(name)`, and `LOWER(venue)`.
- **`bookings`**: `UUID` primary key, foreign keys `user_id` and `event_id` (`ON DELETE RESTRICT` to protect booking audit history), `tickets` (`CHECK >= 1`), immutable `unit_price` and `total_price` (`NUMERIC(12, 2)`, `CHECK (total_price = ROUND(unit_price * tickets, 2))`), `status CHECK (status IN ('confirmed', 'cancelled'))`, state consistency check (`chk_bookings_cancellation_state`), and composite B-tree indexes (`(user_id, booked_at DESC)` and `(event_id, status)`).

### Concurrency Control & Pessimistic Row-Level Locking
All seat-mutating and booking-lifecycle workflows run inside explicit `READ COMMITTED` ACID transactions via `PgTransactionManager` ([`backend/src/config/database.ts`](backend/src/config/database.ts)) with `SET LOCAL lock_timeout = '5000ms'` and `SET LOCAL statement_timeout = '10000ms'`:

1. **Booking Tickets (`POST /api/events/:id/book`) & Restocking Seats (`POST /api/events/:id/add-seats`)**:
   - Acquires an exclusive row lock on the target event via `SELECT ... FROM events WHERE id = $1 FOR UPDATE`.
   - Serializes parallel contenders for the same `event_id` while allowing bookings for unrelated events to proceed concurrently.
   - Re-evaluates `event_datetime > NOW()` and `seats_available >= tickets` on fresh committed state before updating `seats_available` and inserting the booking record.
2. **Cancelling Bookings (`POST /api/bookings/:id/cancel`) — Canonical Lock Ordering**:
   - **Step 1**: Locks the booking row first via `SELECT ... FROM bookings WHERE id = $1 FOR UPDATE`. Concurrent cancel requests for the same `booking_id` serialize here; the second request immediately observes `status = 'cancelled'` and fails with `409 Conflict` (preventing double-refunds).
   - **Step 2**: Validates ownership (`403` if not owner) and status, then locks the parent event row second via `SELECT ... FROM events WHERE id = $1 FOR UPDATE`.
   - **Step 3**: Verifies `event_datetime > NOW()`, marks the booking `cancelled`, and restores `tickets` back to `events.seats_available`.
   - Keeping a strict `bookings` → `events` lock acquisition hierarchy prevents circular waits and deadlocks.

---

## 2. Quick Start with Docker Compose (Recommended)

Start PostgreSQL 16, the Express API, and the React 18 SPA with a single command:

```bash
docker-compose up --build
```

### Service Ports
| Service | URL / Port | Description |
|---|---|---|
| **Frontend (React + Vite)** | `http://localhost:3000` | Interactive 3D Stage UI & `/api` proxy |
| **Backend (Express API)** | `http://localhost:4000` | REST API (`/api/health`, `/api/auth`, `/api/events`, `/api/bookings`) |
| **PostgreSQL 16** | `localhost:5433` | Hosts `ticket_booking` & `ticket_booking_test` (internal port `5432`) |

### Running Tests via Docker
```bash
# Backend unit, integration, and concurrency stress tests (against ticket_booking_test)
docker-compose run --rm backend npm test

# Backend tests with coverage table
docker-compose run --rm backend npm run test:coverage

# Frontend Vitest + React Testing Library suite
docker-compose run --rm --no-deps frontend npm test -- --run
```

---

## 3. Local Setup Instructions (Non-Docker)

### Prerequisites
- Node.js `20.x` and npm
- PostgreSQL `16` running locally

### 1. Database Setup
Create both databases and enable `pgcrypto`:
```sql
CREATE DATABASE ticket_booking;
CREATE DATABASE ticket_booking_test;
\connect ticket_booking
CREATE EXTENSION IF NOT EXISTS pgcrypto;
\connect ticket_booking_test
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

### 2. Backend Setup
```bash
cd backend
cp ../.env.example .env
# Update DATABASE_URL and TEST_DATABASE_URL in .env to point to localhost:5432
npm install
npm run migrate
npm run seed
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
If running without Docker, set `VITE_API_URL=http://localhost:4000/api` (or keep Vite's proxy target aligned with your local backend port).

---

## 4. Pre-Populated Demo Accounts

On backend startup (`server.ts`), [`seed.ts`](backend/src/db/seeds/seed.ts) idempotently seeds **1 Admin**, **3 Standard Users**, and **5 Upcoming Events** (across `concert`, `conference`, `sports` low-capacity, and `theatre` sold-out):

| Role | Name | Email | Password |
|---|---|---|---|
| **Admin** | TicketLedger Admin | `admin@ticketledger.local` | `AdminPassword123!` |
| **User** | Aarav Mehta | `aarav@ticketledger.local` | `UserPassword123!` |
| **User** | Priya Sharma | `priya@ticketledger.local` | `UserPassword123!` |
| **User** | Rohan Kapoor | `rohan@ticketledger.local` | `UserPassword123!` |

---

## 5. Screenshots & Test Report

Full test suite breakdowns and Jest coverage metrics are documented in [**`docs/TEST_REPORT.md`**](docs/TEST_REPORT.md).

| Suite | Suites / Files | Passed | Total Tests |
|---|---:|---:|---:|
| **Backend (Jest + Supertest + PG 16)** | 14 | 14 | **95** |
| **Frontend (Vitest + RTL)** | 6 | 6 | **15** |
| **Total** | **20** | **20** | **110** |

### Application Screenshots
- **3D Stage Microphone Hero (`/`):**
  ![TicketLedger 3D Stage Hero](docs/screenshots/home-hero.png)
- **Events Dashboard & Search (`/events`):**
  ![Events Dashboard and Search](docs/screenshots/events-search.png)
- **Booking Modal & Real-Time Total Preview:**
  ![Book Tickets Modal](docs/screenshots/booking-modal.png)
- **My Bookings 3D Flippable Digital Passes (`/bookings`):**
  ![My Bookings Digital Passes](docs/screenshots/my-bookings.png)
- **Admin Inventory & Seat Replenishment Console (`/admin`):**
  ![Admin Inventory Console](docs/screenshots/admin-console.png)

---

## 6. My AI Usage

### AI Tools Used
- **Antigravity (Google DeepMind agentic coding assistant)** was used throughout the project lifecycle, paired with strict human-led architectural review, Dockerized execution verification, and Red → Green → Refactor Git commit discipline.

### How AI Was Used Across the Workflow
1. **System Architecture & Schema Design**: Used AI to structure the PostgreSQL 16 schema (`UUID`, `NUMERIC`, `CHECK` constraints, B-tree indexes), REST API error/validation contracts, and the canonical `bookings` → `events` pessimistic locking strategy prior to writing implementation code.
2. **Strict Red → Green → Refactor TDD**: Steered AI to write failing unit and Supertest integration tests (`test:` commits) first, verify failures inside Docker against `ticket_booking_test`, implement minimal passing code (`feat:` commits), and refactor duplication (`refactor:` commits) such as extracting `PgEventRepository`'s `UPDATABLE_COLUMNS` table, `BookingService` event guards, and `AlertBanner` UI components.
3. **Concurrency Stress Testing**: Used AI to author `Promise.all` parallel integration tests verifying zero overselling, zero double-cancellations, and deadlock-free mixed `book` + `add-seats` execution against PostgreSQL row locks (`SELECT ... FOR UPDATE`).
4. **Frontend UI & 3D Stage Engineering**: Collaborated with AI to build the React 18 + Tailwind + SCSS (`@use 'sass:color'`) design system, Three.js interactive 3D microphone hero, 3D flippable digital passes, and Vitest/RTL component test coverage.

### Reflection on AI Impact
Treating AI as a disciplined pair programmer inside a strict TDD loop dramatically accelerated boilerplate, test-case enumeration, and multi-layer TypeScript wiring while preserving high code quality. Every AI-generated SQL query, type definition, and component behavior was verified against real Dockerized PostgreSQL 16 and Vite builds—catching subtle issues early (such as PostgreSQL `42P08` parameter type deduction in `ROUND($4::numeric * $3::integer, 2)` and Dart Sass legacy API warnings) rather than shipping unverified code.
