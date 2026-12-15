# Document Access Control System — Frontend

Standalone React, Vite, and Tailwind CSS frontend for the **Document Access Control System** (FSD-16).

- **Frontend Repository:** https://github.com/ssanjay46/DocumentAccessControl-Frontend
- **Backend Repository:** https://github.com/ssanjay46/DocumentAccessControl-Backend

---

## Project Overview

This web client provides separate role-based workspaces for **Users** and **Administrators** to manage protected organizational documents. Users can discover files, request access, preview supported formats, and download approved files, while administrators upload documents and approve or reject incoming requests.

### Critical Business Rule (Backend-Enforced Gatekeeper)
> **Only documents with approved access may be downloaded by users.**  
> Even though the frontend disables or hides download buttons until `accessStatus === 'APPROVED'`, protected downloads and inline previews are fetched via Axios with `{ responseType: 'blob' }` and `Authorization: Bearer <token>`. The backend strictly enforces authorization on `GET /api/documents/:id/download` and returns **`403 Forbidden`** for any unapproved user.

---

## Tech Stack Used

| Layer | Technology |
| :--- | :--- |
| **UI Framework** | React 19, Vite |
| **Routing & State** | React Router DOM v7, React Context (`AuthContext`, `ThemeContext`, `ToastContext`) |
| **Styling & Interactions** | Tailwind CSS v4 (`@tailwindcss/vite`), Light/Dark theme persistence, `<ClickSpark />` |
| **HTTP Client** | Axios (JWT request interceptor, `401` auto-logout response interceptor, Blob downloads) |
| **Deployment** | Vercel (`vercel.json` SPA rewrites) |

---

## User Roles & Permissions

| Capability | `USER` | `ADMIN` |
| :--- | :---: | :---: |
| Register & Log In | ✅ (`/register`, `/login`) | ✅ (`/login`, seeded via backend `.env`) |
| Access Dedicated Dashboard | ✅ (`/dashboard`) | ✅ (`/admin`) |
| Browse Documents & View `accessStatus` | ✅ | ✅ |
| Request / Re-request Document Access | ✅ | ❌ |
| Upload Documents (Drag & Drop, max 5 MB) | ❌ | ✅ |
| Delete Documents (With Confirmation Modal) | ❌ | ✅ |
| Filter, Search & Approve/Reject Requests | ❌ | ✅ |
| Inline Preview & Authenticated Blob Download | ✅ (Only when `APPROVED`) | ✅ (Always allowed) |

---

## Frontend Routes & Role-Based Dashboard Behavior

| Route | Access | Description |
| :--- | :--- | :--- |
| `/login` | Public | Email/password sign-in with password visibility toggle; redirects `ADMIN` → `/admin` and `USER` → `/dashboard` |
| `/register` | Public | Standard user registration (`role: 'USER'`); redirects to `/dashboard` |
| `/dashboard` | `ProtectedRoute` (`USER`) | **User Dashboard**: KPI overview cards, search, file-type & status filters, sort dropdown, Table/Card switcher, Request/Re-request actions, inline Preview modal, and authenticated Blob Download |
| `/admin` | `ProtectedRoute` (`ADMIN`) | **Admin Console**: KPI overview cards, Access Requests tab (status filter pills, search, sort, Approve/Reject confirmation dialogs) & Manage Documents tab (drag-and-drop upload with progress bar, preview, download, and confirmed delete) |
| `/` and `*` | Role Redirect | Redirects authenticated users to `/admin` or `/dashboard`, and unauthenticated visitors to `/login` |

---

## Environment Variable (`VITE_API_URL`)

The Axios client (`src/api/axios.js`) reads `import.meta.env.VITE_API_URL` (defaulting to `http://localhost:5000/api` if unset).

1. For local development, set in `frontend/.env`:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
2. For Vercel production deployment, configure `VITE_API_URL` in **Vercel Project Settings → Environment Variables**:
   ```env
   VITE_API_URL=https://your-backend.onrender.com/api
   ```
3. `vercel.json` includes an SPA rewrite (`/(.*) -> /index.html`) so refreshing `/dashboard`, `/admin`, `/login`, or `/register` works without 404 errors.

---

## Local Setup & Run

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- Running instance of the [Backend API](https://github.com/ssanjay46/DocumentAccessControl-Backend)

### Installation & Start
```bash
git clone https://github.com/ssanjay46/DocumentAccessControl-Frontend.git
cd DocumentAccessControl-Frontend
npm install
cp .env.example .env
```

Ensure `.env` points to your running backend:
```env
VITE_API_URL=http://localhost:5000/api
```

Start the development server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### Production Build
```bash
npm run build
```

### Default Admin Login
*(Configured and seeded by the backend `.env`)*
- **Email:** `admin@example.com`
- **Password:** `Admin@123`

---

## Live Deployment Links

- **Live Frontend URL:** `https://your-frontend.vercel.app`
- **Live Backend URL:** `https://your-backend.onrender.com`
- **Backend Health Check:** `https://your-backend.onrender.com/health`
