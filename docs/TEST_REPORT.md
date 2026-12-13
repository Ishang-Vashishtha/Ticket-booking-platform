# Test Execution & Coverage Report

**Execution Environment:** Isolated multi-service Docker Compose (`postgres:16-alpine` + `node:20-alpine`)  
**Backend Target Database:** `ticket_booking_test` (PostgreSQL 16)  
**Frontend Test Environment:** Vitest `v2.1.9` + React Testing Library + `jsdom`  

---

## Executive Summary

| Scope | Test Suites / Files | Passed | Failed | Total Tests | Duration |
|---|---:|---:|---:|---:|---:|
| **Backend** (`npm run test:coverage`) | 14 | 14 | 0 | **95** | 20.652s |
| **Frontend** (`npm test -- --run`) | 7 | 7 | 0 | **16** | 9.34s |
| **Combined Total** | **21** | **21** | **0** | **111** | — |

---

## 1. Backend Test Suite Breakdown (Jest + Supertest + PostgreSQL 16)

Command executed:
```bash
docker-compose run --rm backend npm run test:coverage
```

### Unit Test Suites
| Suite | Scope | Tests | Status |
|---|---|---:|---|
| `tests/unit/AuthService.test.ts` | Registration normalization, role assignment, login, conflict/auth errors | 5 | PASS |
| `tests/unit/BcryptPasswordHasher.test.ts` | Salted bcrypt hashing and verification | 4 | PASS |
| `tests/unit/JwtTokenService.test.ts` | JWT signing, verification, invalid signature, malformed & expired tokens | 4 | PASS |
| `tests/unit/authMiddleware.test.ts` | Bearer token extraction, header validation, `req.user` hydration | 4 | PASS |
| `tests/unit/requireRole.test.ts` | Role-based access control (`401` / `403` / allow) | 3 | PASS |
| `tests/unit/validateUuidParam.test.ts` | Reusable UUID path param validation | 2 | PASS |
| `tests/unit/EventService.test.ts` | Event creation, uniqueness, future-date rules, search, update, `addSeats`, delete | 12 | PASS |
| `tests/unit/BookingService.test.ts` | Transactional booking, seat validation, canonical `bookings -> events` lock order | 10 | PASS |

### Integration & Concurrency Stress Test Suites (`ticket_booking_test`)
| Suite | Scope | Tests | Status |
|---|---|---:|---|
| `tests/integration/migrations.test.ts` | Schema tables (`users`, `events`, `bookings`), constraints, and B-tree indexes | 2 | PASS |
| `tests/integration/seed.test.ts` | Idempotent startup seed (1 admin, 3 users, 5 upcoming events across 4 categories) | 1 | PASS |
| `tests/integration/auth.test.ts` | `POST /api/auth/register` & `POST /api/auth/login` (`201`/`200`/`400`/`401`/`409`) | 11 | PASS |
| `tests/integration/events.test.ts` | `/api/events` CRUD, `/search`, RBAC (`401`/`403`), `ON DELETE RESTRICT` (`409`) | 18 | PASS |
| `tests/integration/bookings.test.ts` | `/book`, `/add-seats`, `/bookings/me`, `/cancel`, price snapshot immutability | 15 | PASS |
| `tests/integration/concurrency.test.ts` | `Promise.all` oversell prevention, single-seat race, double-cancel prevention, mixed races | 4 | PASS |

### Backend Code Coverage (`jest --coverage`)
| Module / Layer | % Stmts | % Branch | % Funcs | % Lines |
|---|---:|---:|---:|---:|
| **All files** | **87.83** | **66.43** | **90.15** | **87.65** |
| `src/controllers` | 100.00 | 50.00 | 100.00 | 100.00 |
| `src/routes` | 100.00 | 100.00 | 100.00 | 100.00 |
| `src/services/impl` | 94.73 | 75.75 | 100.00 | 94.73 |
| `src/repositories/postgres` | 85.82 | 70.00 | 86.84 | 85.24 |
| `src/validators` | 92.30 | 83.33 | 100.00 | 92.30 |
| `src/middlewares` | 90.00 | 72.22 | 100.00 | 89.85 |
| `src/domain/errors` | 95.00 | 0.00 | 85.71 | 95.00 |
| `src/container.ts` | 100.00 | 100.00 | 100.00 | 100.00 |

---

## 2. Frontend Test Suite Breakdown (Vitest + React Testing Library)

Command executed:
```bash
docker-compose run --rm --no-deps frontend npm test -- --run
```

| Test File | Scope | Tests | Status |
|---|---|---:|---|
| `tests/App.test.tsx` | Root brand & 3D stage hero baseline render | 1 | PASS |
| `tests/HomePage.test.tsx` | 3D handheld microphone stage canvas & lighting preset switches | 1 | PASS |
| `tests/apiClient.test.ts` | Bearer token injection, anonymous requests, API error envelope parsing | 3 | PASS |
| `tests/authRoutes.test.tsx` | `AuthContext` state transitions, `ProtectedRoute`, `AdminRoute` RBAC | 5 | PASS |
| `tests/EventsPage.test.tsx` | Event rendering, search filters, disabled Book button states, booking validation & total | 4 | PASS |
| `tests/MyBookingsPage.test.tsx` | Cancel button eligibility (future confirmed only) & UI state update | 1 | PASS |
| `tests/AdminPage.test.tsx` | Create, edit, delete events and inline `+ Add` seat replenishment | 1 | PASS |
