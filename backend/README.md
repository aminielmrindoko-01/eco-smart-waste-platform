# EcoSmart Backend API

Clean-architecture Node.js + Express API with PostgreSQL (Prisma) and JWT auth.

## Architecture

```text
presentation/   Controllers, routes, middleware, validators
application/    Use-case services (Auth, WasteRequest, Assignment, Notification)
domain/         Errors, role constants
infrastructure/ Prisma, JWT, password hashing, repositories
```

## Setup

```bash
# From repo root — start Postgres
docker compose up -d

cd backend
cp .env.example .env
npm install
npx prisma db push
npm run prisma:seed
npm run dev
```

API base: `http://localhost:4000/api`  
Health: `http://localhost:4000/health`

## Roles (API)

| API role | DB role code |
|----------|--------------|
| `citizen` | `citizen` |
| `collector` | `collector` |
| `admin` | `municipal_admin` |

## Endpoints

### Auth
- `POST /api/auth/register` — body: fullName, phone, password, role?, email?
- `POST /api/auth/login` — body: phone or email + password
- `GET /api/auth/me` — Bearer token

### Waste requests
- `POST /api/waste-requests` — citizen
- `GET /api/waste-requests` — citizen (own) / admin & collector (all)
- `GET /api/waste-requests/:id`

### Assignments
- `POST /api/assignments` — admin assigns collector
- `GET /api/assignments/my-tasks` — collector
- `PATCH /api/assignments/:id/accept` — collector
- `PATCH /api/assignments/:id/start` — collector
- `PATCH /api/assignments/:id/complete` — collector (task completion + proof URLs)

### Notifications
- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`

## Demo users (after seed)

Password for all: `Password123!`

- Citizen: `+255700000001` / `citizen@ecosmart.tz`
- Collector: `+255700000002` / `collector@ecosmart.tz`
- Admin: `+255700000003` / `admin@ecosmart.tz`
