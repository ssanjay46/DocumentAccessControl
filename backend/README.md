# Document Access Control System — Backend API

Standalone Node.js, Express, and MongoDB (Mongoose) backend for the **Document Access Control System** (FSD-16).

- **Backend Repository:** https://github.com/ssanjay46/DocumentAccessControl-Backend
- **Frontend Repository:** https://github.com/ssanjay46/DocumentAccessControl-Frontend

---

## Project Overview

Organizations need to share sensitive documents (policies, reports, guides) without making every uploaded file publicly downloadable. This backend API enforces strict separation between **document discovery** and **document download authorization** through a role-based access request and administrator approval workflow.

### Critical Business Rule (Backend-Enforced Gatekeeper)
> **Only documents with approved access may be downloaded by users.**  
> Standard users can list document metadata (`GET /api/documents`) and submit access requests (`POST /api/requests`), but `GET /api/documents/:id/download` strictly verifies on the backend that the requester is either an `ADMIN` or a `USER` whose `AccessRequest` record has `status === 'APPROVED'`. Any missing, `PENDING`, or `REJECTED` request is rejected with **`403 Forbidden`** before any binary buffer is streamed.

---

## Tech Stack Used

| Layer | Technology |
| :--- | :--- |
| **Runtime & Framework** | Node.js, Express (ES Modules `"type": "module"`) |
| **Database & ODM** | MongoDB, Mongoose |
| **Authentication & Security** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` (10 salt rounds), Role-Based Access Control (RBAC) |
| **File Handling** | Multer (`memoryStorage`, 5 MB max, extension + MIME validation, stored as MongoDB `Buffer`) |
| **CORS & Environment** | `cors` (`exposedHeaders: ['Content-Disposition']`, `credentials: true`), `dotenv` |
| **Deployment** | Render (Backend API), MongoDB Atlas |

---

## User Roles & Permissions

| Capability | `USER` | `ADMIN` |
| :--- | :---: | :---: |
| Register & Log In | ✅ (Forced `USER` role on signup) | ✅ (Seeded via `.env` on startup) |
| List Documents (`GET /api/documents`) | ✅ (With personal `accessStatus`) | ✅ (With `requestCount`) |
| Request / Re-request Document Access | ✅ | ❌ |
| View Own Access Requests (`GET /api/requests/my`) | ✅ | ❌ |
| Upload Documents (`POST /api/documents`) | ❌ | ✅ |
| Delete Documents (`DELETE /api/documents/:id`) | ❌ | ✅ (Cascade-deletes requests) |
| View & Filter All Requests (`GET /api/requests`) | ❌ | ✅ |
| Approve or Reject Requests (`PATCH /api/requests/:id`) | ❌ | ✅ |
| Download Document Binary (`GET /api/documents/:id/download`) | ✅ (Only when `APPROVED`) | ✅ (Always allowed) |

---

## Database Schema / Collections

### 1. `users` (`User` model)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key (auto-generated) |
| `name` | `String` | Required, trimmed, max 100 chars |
| `email` | `String` | Required, unique, lowercase, trimmed, regex validated |
| `passwordHash` | `String` | Required (`bcryptjs` hash, 10 salt rounds) |
| `role` | `String` | Enum: `'USER' \| 'ADMIN'`, default `'USER'` |
| `createdAt` / `updatedAt` | `Date` | Managed automatically via `{ timestamps: true }` |

### 2. `documents` (`Document` model)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key (auto-generated) |
| `title` | `String` | Required, trimmed, max 200 chars |
| `description` | `String` | Default `''`, max 1000 chars |
| `fileName` | `String` | Required original filename |
| `mimeType` | `String` | Required MIME type (PDF, TXT, DOC, DOCX, PNG, JPG/JPEG, CSV, XLSX) |
| `fileSize` | `Number` | Required size in bytes (`min: 1`, max 5 MB) |
| `fileData` | `Buffer` | Required binary payload (`select: false`, excluded from JSON metadata queries) |
| `uploadedBy` | `ObjectId` | Required, ref `'User'` |
| `createdAt` / `updatedAt` | `Date` | Managed automatically via `{ timestamps: true }` |

### 3. `accessrequests` (`AccessRequest` model)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key (auto-generated) |
| `user` | `ObjectId` | Required, ref `'User'` |
| `document` | `ObjectId` | Required, ref `'Document'` |
| `status` | `String` | Enum: `'PENDING' \| 'APPROVED' \| 'REJECTED'`, default `'PENDING'` |
| `createdAt` / `updatedAt` | `Date` | Managed automatically via `{ timestamps: true }` |

- **Unique Compound Index:** `{ user: 1, document: 1 }` (`unique: true`) prevents duplicate access requests by the same user for the same document.

---

## API Endpoints

| Method | Route | Auth / Role Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Verifies Express server and MongoDB connection (`readyState === 1`) |
| `POST` | `/api/auth/register` | Public | Registers a new user (`role: 'USER'`) and returns JWT |
| `POST` | `/api/auth/login` | Public | Authenticates user credentials and returns JWT |
| `GET` | `/api/auth/me` | Authenticated (`USER` / `ADMIN`) | Returns the authenticated user profile |
| `GET` | `/api/auth/admin-test` | `ADMIN` | Verifies JWT and `ADMIN` role guard |
| `GET` | `/api/documents` | Authenticated (`USER` / `ADMIN`) | Lists document metadata without `fileData` |
| `POST` | `/api/documents` | `ADMIN` | Uploads a document (`multipart/form-data`, field `file`, max 5 MB) |
| `GET` | `/api/documents/:id/download` | `ADMIN` or Approved `USER` | Streams binary file with `Content-Disposition`; returns `403` if unapproved |
| `DELETE` | `/api/documents/:id` | `ADMIN` | Deletes a document and cascade-deletes related access requests |
| `POST` | `/api/requests` | `USER` | Creates a `PENDING` request (or resubmits a `REJECTED` request) |
| `GET` | `/api/requests/my` | `USER` | Lists all access requests submitted by the current user |
| `GET` | `/api/requests` | `ADMIN` | Lists all access requests with optional `?status=PENDING\|APPROVED\|REJECTED` filter |
| `PATCH` | `/api/requests/:id` | `ADMIN` | Updates an access request status to `APPROVED` or `REJECTED` |

---

## Local Setup & Run

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (local MongoDB Server or MongoDB Atlas cluster)

### Installation & Configuration
```bash
git clone https://github.com/ssanjay46/DocumentAccessControl-Backend.git
cd DocumentAccessControl-Backend
npm install
cp .env.example .env
```

Update `.env` with your environment settings:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/doc_access_control
JWT_SECRET=your-long-random-secret-key
JWT_EXPIRES_IN=1d
ADMIN_NAME=System Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=Admin@123
FRONTEND_URL=http://localhost:5173
```
*(In production, set `FRONTEND_URL` to comma-separated origins such as `https://your-frontend.vercel.app,http://localhost:5173`.)*

### Start the Server
```bash
# Development mode (auto-reload)
npm run dev

# Production mode
npm start
```
Verify health check at `http://localhost:5000/health`.

### Default Admin Account
Seeded automatically on startup from `.env`:
- **Email:** `admin@example.com`
- **Password:** `Admin@123`

---

## Live Deployment Links

- **Live Frontend URL:** `https://your-frontend.vercel.app`
- **Live Backend URL:** `https://your-backend.onrender.com`
- **Backend Health Check:** `https://your-backend.onrender.com/health`
