# EcoSmart API Reference

Base URL: `http://localhost:4000/api`  
Auth header: `Authorization: Bearer <token>`

## Authentication

### Register
`POST /auth/register`

```json
{
  "fullName": "Amina Juma",
  "phone": "+255712345678",
  "email": "amina@example.com",
  "password": "Password123!",
  "role": "citizen",
  "preferredLang": "sw"
}
```

Roles: `citizen` | `collector` | `admin`

### Login
`POST /auth/login`

```json
{ "phone": "+255712345678", "password": "Password123!" }
```

### Me
`GET /auth/me`

---

## Waste requests

### Create (citizen)
`POST /waste-requests`

```json
{
  "latitude": -6.7924,
  "longitude": 39.2083,
  "addressLine": "Mwenge, Dar es Salaam",
  "city": "Dar es Salaam",
  "ward": "Mwenge",
  "category": "plastic",
  "quantityEstimate": 5,
  "quantityUnit": "kg",
  "description": "Household plastic bottles",
  "priority": "normal"
}
```

### List
`GET /waste-requests` — citizen sees own; admin/collector see all

### Get one
`GET /waste-requests/:id`

---

## Collectors & assignments

### List collectors (admin)
`GET /collectors`

### Assign collector (admin)
`POST /assignments`

```json
{
  "wasteRequestId": "<uuid>",
  "collectorId": "<uuid>",
  "method": "manual",
  "reason": "Nearest available collector"
}
```

### My tasks (collector)
`GET /assignments/my-tasks`

### Accept / start / complete
- `PATCH /assignments/:id/accept`
- `PATCH /assignments/:id/start`
- `PATCH /assignments/:id/complete`

```json
{
  "proofImageUrl": "https://example.com/proof.jpg",
  "beforeImageUrl": "https://example.com/before.jpg",
  "afterImageUrl": "https://example.com/after.jpg",
  "notes": "Collected and bagged"
}
```

---

## Notifications

- `GET /notifications?unreadOnly=true`
- `PATCH /notifications/:id/read`

Created automatically on request submit, assignment, and task completion (in-app + SMS queue entry).
