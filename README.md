# Parkwise

Parkwise is a parking discovery and reservation prototype. The original responsive HTML/CSS dashboard is preserved and now connects to a Node/Express API backed by MongoDB. Parking records created by the seed script are illustrative development data; availability and bookings are read from MongoDB. Google Maps is optional and requires a browser API key; geolocation requires user permission.

## Features

- Email/password registration and sign-in, bcrypt password hashes, signed JWT in an HttpOnly cookie, role checks, profile update, password change, logout, and auth rate limiting.
- Searchable parking list and administrator-only parking CRUD.
- Optional Google Maps parking markers, directions links, and distance estimates from the user's permitted browser location.
- Booking-specific signed QR codes for reservation entry/exit, with staff verification and single-use check-in/check-out state.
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

Requires Node.js 20+ and MongoDB. Booking transactions require MongoDB running as a replica set (MongoDB Atlas qualifies); a standalone local `mongod` cannot execute multi-document transactions. The server needs a MongoDB connection string and a `JWT_SECRET` containing at least 32 characters.

### Windows PowerShell

Open PowerShell in the project folder (the folder containing `package.json`). Run these commands once to create the local environment file and install dependencies:

```powershell
Copy-Item .env.example .env
npm install
```

Open `.env` and set `MONGODB_URI` to your MongoDB connection string, set `JWT_SECRET` to a unique random value of at least 32 characters, and set a strong `ADMIN_PASSWORD` before seeding. For a quick local run, you can create a secret in the current PowerShell session with:

```powershell
$env:JWT_SECRET = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
```

This `$env:` value lasts only for the current terminal session. For regular use, put a persistent secret in `.env` instead. Then seed the admin account and sample parking data if needed, and start the server:

```powershell
npm run seed
npm run dev
```

Keep the terminal open while using the app. Open `http://localhost:5000` in a browser. On later runs, from the project folder, use `npm run dev` (the `.env` file is loaded automatically). Run `npm run seed` only when you need to create/promote the configured admin and insert sample parking data.

### macOS/Linux

```sh
cp .env.example .env
npm install
# Set MONGODB_URI, a unique JWT_SECRET of at least 32 characters, and ADMIN_PASSWORD in .env.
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
| POST/PUT/DELETE | `/api/parking[/:id]` | Admin | Manage parking locations; include `coordinates: { lat, lng }` for map markers and distance estimates |
| POST | `/api/bookings` | User | Reserve `{parkingId,space,startAt,endAt,vehicleId}` |
| POST | `/api/bookings/:id/generate-qr` | Booking owner | Generate/display QR and booking details using a stored random access token |
| POST | `/api/bookings/verify-entry` | Admin | Verify a QR token and atomically record vehicle entry / Parked status |
| POST | `/api/bookings/verify-exit` | Admin | Verify prior entry, complete the booking, and release its parking hold |
| POST | `/api/bookings/scan` | Admin | Compatibility endpoint accepting `{ qrPayload, action }` |
| GET | `/api/bookings/my`, `/api/bookings/:id` | User/owner (or admin) | Booking history/details |
| PATCH | `/api/bookings/:id/cancel` | Owner | Cancel a future confirmed booking |
| GET/POST | `/api/vehicles/my`, `/api/vehicles` | User | List/add own vehicles |
| PUT/DELETE | `/api/vehicles/:id` | Owner | Edit/delete own vehicle |
| GET | `/api/dashboard` | User | Database-derived user counts |
| GET | `/api/admin/dashboard`, `/users`, `/bookings`, `/parking` | Admin | Admin overview and lists |
| PATCH | `/api/admin/users/:id/role` | Admin | Set User/Admin role |

## Deployment notes

Set `GOOGLE_MAPS_API_KEY` in `.env` to enable the interactive map. Enable the Maps JavaScript API in Google Cloud and restrict the browser key to the app's website origins. The map uses saved coordinates; sample Bengaluru locations have approximate built-in coordinates. The location button asks for browser permission and then displays distances and directions from the user's position.

Confirmed reservations receive a cryptographically random QR token stored on the booking. The token is excluded from booking API listings and only the booking owner can request its QR image. An Admin opens My Reservations and scans via html5-qrcode or pastes the QR text; camera access requires browser permission and a secure context (HTTPS, or localhost). Entry/exit uses conditional MongoDB updates to reject duplicates. Exit completes the booking and removes its parking hold. Install dependencies with `npm install` (or `npm install html5-qrcode` if installing only the scanner package).

The single process serves both the existing frontend and API, with `PORT` and `MONGODB_URI` configurable. For Render, set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and `PORT`; use an Atlas replica set. If hosting the frontend separately on Vercel, configure a same-origin reverse proxy to the API or update the browser API base and CORS/cookie domain settings for the deployed origins. Deployment has not been performed or verified.

## Current limitations

Socket.IO, payment processing, full React migration, automated test suite, and complete CRUD screens are not included. There is no claim of production readiness until integrations and deployment configuration are exercised.
