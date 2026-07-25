# EcoSmart Database Design

## Overview

PostgreSQL schema for the EcoSmart Waste Management System. Identity is centralized in `users` + `roles`. Role-specific data lives in `citizens` and `collectors`. Operational flow is:

**Citizen → waste_request → assignment → collector → recycling_record → rewards / notifications**

SQL source: [`database/migrations/001_ecosmart_core_schema.sql`](../database/migrations/001_ecosmart_core_schema.sql)

---

## Entity-Relationship Diagram

```mermaid
erDiagram
  ROLES ||--o{ USERS : "has"
  USERS ||--o| CITIZENS : "extends"
  USERS ||--o| COLLECTORS : "extends"
  USERS ||--o{ NOTIFICATIONS : "receives"
  USERS ||--o{ ASSIGNMENTS : "assigned_by"

  LOCATIONS ||--o{ CITIZENS : "home"
  LOCATIONS ||--o{ COLLECTORS : "current"
  LOCATIONS ||--o{ WASTE_REQUESTS : "pickup"
  LOCATIONS ||--o{ RECYCLING_RECORDS : "facility"

  CITIZENS ||--o{ WASTE_REQUESTS : "creates"
  CITIZENS ||--o{ REWARDS : "earns"

  WASTE_REQUESTS ||--o{ ASSIGNMENTS : "assigned_via"
  WASTE_REQUESTS ||--o{ RECYCLING_RECORDS : "results_in"
  WASTE_REQUESTS ||--o{ REWARDS : "may_earn"

  COLLECTORS ||--o{ ASSIGNMENTS : "handles"
  ASSIGNMENTS ||--o{ RECYCLING_RECORDS : "feeds"

  ROLES {
    uuid id PK
    varchar code UK
    varchar name_en
    varchar name_sw
  }

  USERS {
    uuid id PK
    uuid role_id FK
    varchar email UK
    varchar phone UK
    varchar full_name
    enum preferred_lang
    enum status
  }

  CITIZENS {
    uuid id PK
    uuid user_id FK_UK
    uuid home_location_id FK
    int green_points_balance
  }

  COLLECTORS {
    uuid id PK
    uuid user_id FK_UK
    enum collector_type
    uuid current_location_id FK
    enum availability
  }

  LOCATIONS {
    uuid id PK
    enum location_type
    decimal latitude
    decimal longitude
    varchar city
  }

  WASTE_REQUESTS {
    uuid id PK
    varchar request_number UK
    uuid citizen_id FK
    uuid pickup_location_id FK
    enum category
    enum status
  }

  ASSIGNMENTS {
    uuid id PK
    uuid waste_request_id FK
    uuid collector_id FK
    uuid assigned_by FK
    enum method
    enum status
  }

  RECYCLING_RECORDS {
    uuid id PK
    uuid waste_request_id FK
    uuid assignment_id FK
    varchar facility_name
    decimal weight_kg
    enum status
  }

  REWARDS {
    uuid id PK
    uuid citizen_id FK
    uuid waste_request_id FK
    enum txn_type
    int points
  }

  NOTIFICATIONS {
    uuid id PK
    uuid user_id FK
    enum channel
    enum status
  }
```

---

## Relationship Explanation

| From | To | Cardinality | Meaning |
|------|-----|-------------|---------|
| `roles` | `users` | 1 : N | Every user has exactly one primary role |
| `users` | `citizens` | 1 : 0..1 | Citizen profile only if role is citizen |
| `users` | `collectors` | 1 : 0..1 | Collector profile only if role is collector |
| `locations` | `citizens` | 1 : N | Home address / GPS for a citizen |
| `locations` | `collectors` | 1 : N | Latest known collector position |
| `locations` | `waste_requests` | 1 : N | Pickup GPS for each request |
| `locations` | `recycling_records` | 1 : N | Facility geo for intake |
| `citizens` | `waste_requests` | 1 : N | Citizen creates many requests |
| `waste_requests` | `assignments` | 1 : N | History of assignments; only one active |
| `collectors` | `assignments` | 1 : N | Collector handles many tasks |
| `users` | `assignments` | 1 : N | Admin/supervisor who assigned (optional) |
| `waste_requests` | `recycling_records` | 1 : N | Material outcomes after collection |
| `assignments` | `recycling_records` | 1 : N | Optional link to the completing assignment |
| `citizens` | `rewards` | 1 : N | Green points ledger entries |
| `waste_requests` | `rewards` | 1 : N | Points earned for a completed request |
| `users` | `notifications` | 1 : N | In-app / SMS / email / push messages |

### Design choices

1. **Roles table (not enum-only)** — Supports future custom municipal roles without migrations.
2. **Profile tables (`citizens`, `collectors`)** — Keeps `users` lean for auth; role-specific fields stay isolated.
3. **Shared `locations`** — One geo model for homes, pickups, collector GPS, facilities, illegal dumps.
4. **Assignments as a join entity** — Enables reassignment history, scoring, and proof photos without mutating request ownership.
5. **Partial unique index on active assignments** — A request can have only one of `pending|accepted|in_progress` at a time.
6. **Rewards as ledger** — Append-only points transactions; `citizens.green_points_balance` is the cached balance.
7. **Notifications polymorphic link** — `related_type` + `related_id` point at request/assignment/reward without hard FKs.
8. **Bilingual columns** — `name_en` / `name_sw` (and notification titles) support EN + Swahili.
9. **Informal collectors** — `collectors.collector_type = informal` supports Africa/Tanzania integration.

---

## Table Summary

| Table | Purpose |
|-------|---------|
| `roles` | System roles (citizen, collector, supervisor, municipal_admin, recycling_company) |
| `users` | Auth identity: phone/email, password hash, language, status |
| `citizens` | Citizen profile + green points balance |
| `collectors` | Formal/informal collector ops profile |
| `locations` | Reusable GPS + address records |
| `waste_requests` | Pickup requests with category, AI suggestion, quantity, status |
| `assignments` | Smart/manual collector assignment + proof media |
| `recycling_records` | Facility intake, weight, carbon saved |
| `rewards` | Green points earn/redeem ledger |
| `notifications` | Multi-channel notification log (incl. SMS for low connectivity) |

---

## Core Status Flow

```text
waste_requests.status:
  draft → submitted → classified → assigned → en_route → collected
       → in_transit → at_facility → recycled|disposed → closed
  (+ cancelled | rejected)

assignments.status:
  pending → accepted → in_progress → completed
  (+ rejected | reassigned | cancelled)
```

---

## How to apply

```bash
psql -U postgres -d ecosmart -f database/migrations/001_ecosmart_core_schema.sql
```

Or with Docker Compose (when added in Phase 0):

```bash
docker compose exec db psql -U ecosmart -d ecosmart -f /migrations/001_ecosmart_core_schema.sql
```

---

## Next schema increments (not in v001)

- `municipalities`, `zones`, `wards`
- `request_media` (multiple before/after photos)
- `routes` / `route_stops`
- `illegal_dumping_reports`
- `education_content`
- Supervisor / recycling-company profile tables
