# Parkwise

Parkwise is a parking discovery and reservation prototype. The original responsive HTML/CSS dashboard is preserved and now connects to a Node/Express API backed by MongoDB. Parking records created by the seed script are illustrative development data; availability and bookings are read from MongoDB. No payment processing, map provider, GPS feed, or Socket.IO service is configured.

## Features

- Email/password registration and sign-in, bcrypt password hashes, signed JWT in an HttpOnly cookie, role checks, profile update, password change, logout, and auth rate limiting.
- Searchable parking list and administrator-only parking CRUD.
- Per-user vehicle CRUD endpoints.
- User-owned booking history and cancellation; server-side price calculation, input validation, and overlap prevention using MongoDB transactions and atomic parking holds.
- Database-derived user dashboard counts and administrator overview, users, bookings, and parking read APIs.
- The existing login/reservation widgets call the API. Reserve uses the first registered vehicle and the next one-hour window; the API rejects a reservation unless the sample space exists in the database.

The current visual dashboard remains a static HTML page, not React. The static parking cards are design examples and are not the source of availability. The browser UI does not yet provide complete vehicle/profile/admin CRUD forms, a date/time/vehicle booking selector, Socket.IO updates, charts, or password reset/Google OAuth. Those APIs or integration points are not claimed as finished features.

## Architecture

- `index.html`, `styles.css`, `app.js`: preserved client UI and small fetch-based API client.
- `server.js`: Express app, middleware, static file serving, MongoDB startup.
- `server/models`: User, Parking, Vehicle, Booking schemas and indexes.
- `server/routes`: auth, user, parking, booking, vehicle, and admin APIs.
- `server/middleware`: JWT/role checks and centralized errors.
- `server/seed.js`: safe, environment-driven admin and sample parking seed.

## Requirements and setup

Requires Node.js 20+ and MongoDB. Booking transactions require MongoDB running as a replica set (MongoDB Atlas qualifies); a standalone local `mongod` cannot execute multi-document transactions.

```sh
cp .env.example .env
# Set a unique random JWT_SECRET and a strong ADMIN_PASSWORD before seeding.
npm install
npm run seed
npm run dev
```

The server listens on `http://localhost:5000` and serves the app and API from the same origin. `GET /api/health` reports API and database readiness. Never commit `.env` or real credentials. The seed will create/promote only the account named by `ADMIN_EMAIL`; it does not create an open admin registration route. The seeded parking data is sample data. No sample user or booking with a hard-coded password is created.

## API

All responses use JSON. Errors use `{ "error": "..." }`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | API/database readiness |
| POST | `/api/auth/register` | Public | Register (name, email, password >= 8) |
| POST | `/api/auth/login` | Public | Sign in |
| POST | `/api/auth/logout` | Public | Clear session cookie |
| GET | `/api/auth/profile`, `/api/users/me` | User | Current profile |
| PUT | `/api/users/me` | User | Update name and phone |
| PUT | `/api/users/change-password` | User | Change password |
| GET | `/api/parking?q=...`, `/api/parking/:id` | Public | Browse open parking locations |
| POST/PUT/DELETE | `/api/parking[/:id]` | Admin | Manage parking locations |
| POST | `/api/bookings` | User | Reserve `{parkingId,space,startAt,endAt,vehicleId}` |
| GET | `/api/bookings/my`, `/api/bookings/:id` | User/owner (or admin) | Booking history/details |
| PATCH | `/api/bookings/:id/cancel` | Owner | Cancel a future confirmed booking |
| GET/POST | `/api/vehicles/my`, `/api/vehicles` | User | List/add own vehicles |
| PUT/DELETE | `/api/vehicles/:id` | Owner | Edit/delete own vehicle |
| GET | `/api/dashboard` | User | Database-derived user counts |
| GET | `/api/admin/dashboard`, `/users`, `/bookings`, `/parking` | Admin | Admin overview and lists |
| PATCH | `/api/admin/users/:id/role` | Admin | Set User/Admin role |

## Deployment notes

The single process serves both the existing frontend and API, with `PORT` and `MONGODB_URI` configurable. For Render, set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and `PORT`; use an Atlas replica set. If hosting the frontend separately on Vercel, configure a same-origin reverse proxy to the API or update the browser API base and CORS/cookie domain settings for the deployed origins. Deployment has not been performed or verified.

## Current limitations

Socket.IO, payment processing, external maps/location services, full React migration, automated test suite, and complete CRUD screens are not included. There is no claim of production readiness until these integrations and deployment configuration are completed and exercised.
