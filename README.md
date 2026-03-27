# ATS — Addis Transport System

## Project Overview
- **Name**: Addis Transport System (ATS)
- **Goal**: AI-powered, offline-capable transport platform for Addis Ababa, Ethiopia
- **Backend**: Node.js equivalent — Hono framework on Cloudflare Workers + D1 SQLite database
- **Frontend**: Single-page app (HTML/Tailwind CSS/JavaScript) fully integrated with REST APIs

---

## 🚀 Live URLs (after deployment)
- **Production**: `https://ats-webapp.pages.dev`
- **API Health**: `GET /api/health`

---

## 🔌 REST API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register passenger or driver |
| POST | `/api/auth/login` | Login and get token |

### Ride Requests
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ride-request` | Create a new ride request |
| GET | `/api/ride-request/:id` | Get ride status by ID |
| PATCH | `/api/ride-request/:id/status` | Update ride status |
| GET | `/api/ride-request?passenger_id=X` | List rides for a passenger |

### Driver APIs
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/driver-status` | Update driver location/availability |
| GET | `/api/driver-nearby` | Fetch all available drivers |
| GET | `/api/driver-status/:id` | Get specific driver status |

### Schedules
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/bus-schedule` | Bus timetables with next departure |
| GET | `/api/train-schedule` | Train timetables with next departure |
| GET | `/api/schedules?type=bus` | All schedules (optional filter) |

### Offline Sync
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sync-offline` | Send queued offline requests |

### Admin / Developer
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/offline-queue` | View all offline queue entries |
| POST | `/api/force-sync` | Re-process all unsynced items |
| GET | `/api/admin/stats` | Dashboard stats |
| GET | `/api/admin/users` | List all registered users |

---

## 🗄️ Database Schema (Cloudflare D1 / SQLite)

### Tables
- **users** — passengers & drivers (user_id, name, phone, password, role)
- **ride_requests** — all rides (ride_id, passenger_id, driver_id, pickup, dropoff, status, fare_estimate)
- **driver_status** — real-time driver info (driver_id, location, availability, last_updated)
- **schedules** — bus & train routes (route_id, transport_type, source, destination, times, fare)
- **offline_queue** — unsynced actions (queue_id, data_type, json_data, synced, timestamp)

---

## 📁 Project Structure
```
ats-webapp/
├── src/
│   ├── index.tsx              # Main Hono app + full frontend HTML
│   ├── renderer.tsx           # Compatibility shim
│   ├── middleware/
│   │   └── db-init.ts         # Auto DB init + seeding middleware
│   └── routes/
│       ├── auth.ts            # Register / Login
│       ├── rides.ts           # Ride request CRUD
│       ├── drivers.ts         # Driver status & nearby
│       ├── schedules.ts       # Bus & train schedules
│       ├── sync.ts            # Offline sync endpoint
│       └── admin.ts           # Queue viewer, force-sync, stats
├── migrations/
│   ├── 0001_initial_schema.sql
│   └── 0002_seed_data.sql
├── dist/                      # Built output (wrangler/vite)
├── ecosystem.config.cjs       # PM2 config
├── wrangler.jsonc             # Cloudflare config
├── vite.config.ts             # Build config
└── package.json
```

---

## 🛠️ Setup & Running

### Local Development
```bash
# 1. Install dependencies
npm install

# 2. Apply D1 migrations locally
npx wrangler d1 migrations apply ats-production --local

# 3. Build
npm run build

# 4. Start (PM2 or direct)
pm2 start ecosystem.config.cjs
# OR directly:
npx wrangler pages dev dist --d1=ats-production --local --ip 0.0.0.0 --port 3000
```

### Deploy to Cloudflare Pages
```bash
# 1. Create D1 database in Cloudflare
npx wrangler d1 create ats-production
# Copy the database_id into wrangler.jsonc

# 2. Apply migrations to production
npx wrangler d1 migrations apply ats-production

# 3. Deploy
npm run build && npx wrangler pages deploy dist --project-name ats-webapp
```

---

## 🔑 Demo Credentials
- **Phone**: `251911123456`
- **Password**: `demo123`

---

## 🌐 Tech Stack
- **Backend**: Hono (TypeScript) on Cloudflare Workers
- **Database**: Cloudflare D1 (SQLite at the edge)
- **Frontend**: HTML + Tailwind CSS + Vanilla JS
- **Build**: Vite + @hono/vite-build
- **Runtime**: Cloudflare Pages

## 📊 Deployment Status
- **Platform**: Cloudflare Pages
- **Status**: ✅ Ready to deploy
- **Last Updated**: 2026-03-27
