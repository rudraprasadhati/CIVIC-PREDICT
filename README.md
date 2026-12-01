# CivicPredict — Predict. Prevent. Resolve.

**Predictive Municipal Grievance SLA Breach & Proactive Escalation System**  
*Problem Statement: TX-MGT-03 | Bhubaneswar Smart City Corporation (Synthetic Demo)*

CivicPredict is a full-stack municipal grievance management and predictive SLA intelligence platform built with React, Vite, Tailwind CSS, Recharts, Leaflet, Node.js, Express, and MongoDB/Mongoose.

> **Important Disclosure (Simulation & Heuristic Notice):**  
> All seeded grievance records, Bhubaneswar ward locations/coordinates, and historical benchmarks are **synthetic demonstration data**—not live Bhubaneswar Municipal Corporation (BMC) GIS or portal feeds. The predictive risk engine is a transparent, deterministic **heuristic risk estimator (`Heuristic Risk Estimator v1.0 (Non-ML)`)**, not a statistically validated machine learning probability model.

---

## Key Capabilities

1. **Role-Enforced Portals (JWT + bcryptjs):**
   - **Citizen Portal:** Register/login, submit complaints with category/severity/ward/photo, automatic ticket ID (`BMC-YYYY-XXXXXX`), duplicate/repeat detection, live SLA countdowns, audit timeline, reopen resolved complaints, and submit satisfaction feedback.
   - **Department Officer Desk:** View department-scoped tickets, accept assignments, perform validated status transitions with resolution evidence uploads, inspect heuristic SLA breach risk factors, request reassignment with justification, and manage department escalations.
   - **Administrator Command Center:** Live MongoDB-backed KPIs, Recharts analytics, global grievance registry with assignment/reassignment, predictive SLA risk queue, idempotent proactive escalation management, department & officer management, configurable SLA rules & risk weights, Leaflet + OpenStreetMap geographic hotspots, and CSV report export.

2. **Explainable Predictive Risk Engine (`backend/src/services/predictionEngine.js`):**
   Scores active grievances from `0–100` across 6 configurable weighted factors:
   - Remaining SLA Time (`25%`)
   - Historical Category Resolution Time (`20%`)
   - Department Workload (`20%`)
   - Department Historical Breach Rate (`15%`)
   - Complaint Severity (`10%`)
   - Repeat Complaint Indicators (`10%`)

   Classifications: **Low** (`0–29`), **Medium** (`30–49`), **High** (`50–74`), **Critical** (`75–100`).

3. **Proactive Escalation Engine (`backend/src/services/escalationEngine.js`):**
   - Risk `>= 50`: At-Risk Monitoring
   - Risk `>= 75`: Supervisor Review & Notifications
   - Risk `>= 90`: Urgent Administrative Intervention
   - SLA Deadline Elapsed: Marks `slaBreached = true`, transitions to `Escalated`, notifies citizen/officer/admin
   - Repeat Complaints (`>= 2`): Systemic Investigation
   - Enforces unique active escalations per `(grievance, triggerRule)` for idempotent scheduler & manual sweeps.

---

## Project Structure

```text
CIVICPREDICT/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment, DB connector, constants & Bhubaneswar wards
│   │   ├── controllers/     # Auth, Grievance, Officer, Admin, Notification controllers
│   │   ├── middleware/      # JWT auth, RBAC, Multer image upload, centralized error handler
│   │   ├── models/          # User, Department, Grievance, SLAConfiguration, Prediction, Escalation, Notification, Feedback
│   │   ├── routes/          # Express REST API routers
│   │   ├── seed/            # Synthetic Bhubaneswar seed script (125 grievances, 5 depts, 13 users)
│   │   ├── services/        # Prediction engine, Escalation engine, Duplicate detector, Notifications
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/runTests.js    # End-to-end backend integration test suite
│   ├── uploads/
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios client with JWT interceptor
│   │   ├── components/      # BrandLogo, AppShell, ProtectedRoute, Badges, SLACountdown, StateViews
│   │   ├── context/         # AuthContext
│   │   ├── pages/           # Public, Citizen, Officer, Admin, and Shared pages
│   │   └── utils/           # Indian DD/MM/YYYY + IST formatters, risk styles
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Installation & Running Locally

### Prerequisites
- Node.js `v20+` and npm
- MongoDB (local `mongod` or MongoDB Atlas URI) — *or set `USE_IN_MEMORY_DB=true` in `backend/.env` for standalone offline/demo testing via `mongodb-memory-server`.*

### 1. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment Files
Create `backend/.env` from `backend/.env.example`:
```bash
cp backend/.env.example backend/.env
```
Update `MONGODB_URI` and `JWT_SECRET` in `backend/.env`.  
Optionally copy `frontend/.env.example` to `frontend/.env`:
```bash
cp frontend/.env.example frontend/.env
```

### 3. Seed Demo Data
When using a MongoDB server (`MONGODB_URI`):
```bash
cd backend
npm run seed:reset
```
*(If `USE_IN_MEMORY_DB=true` is enabled in `backend/.env`, `server.js` automatically seeds the in-memory database on startup.)*

### 4. Start Backend & Frontend
Terminal 1 (Backend API on `http://localhost:5001`):
```bash
cd backend
npm run dev
```

Terminal 2 (Frontend Vite dev server on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

### 5. Run Verification Tests & Production Build
```bash
cd backend && npm test
cd ../frontend && npm run build
```

---

## Demo Login Credentials

All demo accounts share the password **`Password@123`** (quick one-click buttons are also provided on `/login`):

| Role | Name | Email | Password |
|---|---|---|---|
| **Administrator** | Subhashis Mohanty | `admin@civicpredict.in` | `Password@123` |
| **Officer (Roads)** | Er. Pradeep Kumar Pattnaik | `officer.roads@civicpredict.in` | `Password@123` |
| **Officer (Drainage)** | Er. Ananya Dash | `officer.drainage@civicpredict.in` | `Password@123` |
| **Officer (Sanitation)** | Satyajit Behera | `officer.sanitation@civicpredict.in` | `Password@123` |
| **Officer (Water Supply)** | Er. Lipsa Tripathy | `officer.water@civicpredict.in` | `Password@123` |
| **Officer (Lighting)** | Bikram Keshari Swain | `officer.lighting@civicpredict.in` | `Password@123` |
| **Citizen** | Aarav Mishra | `citizen@civicpredict.in` | `Password@123` |

---

## REST API Documentation

### Health & Public Metadata
- `GET /api/health` — API and MongoDB connection status
- `GET /api/public/metadata` — Categories, severities, statuses, Bhubaneswar wards, active departments
- `GET /api/public/landing-summary` — Live database totals for landing page
- `GET /api/public/departments-basic` *(Auth)* — Active departments dropdown list

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new citizen account
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` *(Auth)* — Current user profile
- `PUT /api/auth/profile` *(Auth)* — Update name, phone, ward, address
- `PUT /api/auth/password` *(Auth)* — Change password

### Grievances & Citizen Workflows (`/api/grievances`)
- `GET /api/grievances/citizen/dashboard` *(Citizen)* — Personal KPIs & recent tickets
- `POST /api/grievances/check-duplicates` *(Citizen)* — Preview potential duplicate/repeat complaints
- `POST /api/grievances` *(Citizen, multipart/form-data)* — Submit grievance + optional image (`image`), auto-route, calculate SLA & initial risk
- `GET /api/grievances` *(Auth, RBAC-scoped)* — Search, filter, sort, paginate grievances
- `GET /api/grievances/:id` *(Auth, RBAC-scoped)* — Full ticket, prediction factors, escalations & feedback
- `POST /api/grievances/:id/reopen` *(Citizen owner)* — Reopen resolved/rejected complaint
- `POST /api/grievances/:id/feedback` *(Citizen owner)* — Submit resolution rating & comment

### Officer Workflows (`/api/officer`)
- `GET /api/officer/dashboard` — Department KPIs & urgent risk queue
- `GET /api/officer/risk-monitoring` — Elevated-risk grievances in officer's department
- `GET /api/officer/escalations` — Department escalation queue
- `PATCH /api/officer/escalations/:id` — Update escalation status & add remarks
- `POST /api/officer/grievances/:id/accept` — Accept ticket assignment
- `PATCH /api/officer/grievances/:id/status` *(multipart/form-data)* — Validated status transition + optional `resolutionImage`
- `POST /api/officer/grievances/:id/reassignment-request` — Request reassignment with justification

### Administrator Workflows (`/api/admin`)
- `GET /api/admin/command-center` — Filtered KPIs, Recharts time series, department metrics, operational panels
- `GET /api/admin/analytics/reports` — Category SLA compliance & citizen feedback summary
- `GET /api/admin/geographic` — Filtered map markers & ward density hotspots
- `PATCH /api/admin/grievances/:id/assign` — Assign/reassign department & officer
- `GET /api/admin/predictions` — Heuristic model info, weights & scored risk queue
- `POST /api/admin/predictions/:id/recalculate` — Recalculate single grievance risk
- `GET /api/admin/escalations` — List all escalations
- `POST /api/admin/escalations` — Create manual administrative escalation
- `PATCH /api/admin/escalations/:id` — Update, assign, or resolve/close escalation
- `POST /api/admin/escalations/run-sweep` — Trigger idempotent SLA breach & risk sweep
- `GET /api/admin/departments`, `POST /api/admin/departments`, `PATCH /api/admin/departments/:id`
- `GET /api/admin/officers`, `POST /api/admin/officers`, `PATCH /api/admin/officers/:id`
- `GET /api/admin/sla-configs`, `PATCH /api/admin/sla-configs/global`, `PATCH /api/admin/sla-configs/category/:id`

### Notifications (`/api/notifications`)
- `GET /api/notifications` — List user notifications & unread count
- `PATCH /api/notifications/:id/read` — Mark notification as read
- `PATCH /api/notifications/read-all` — Mark all notifications as read

