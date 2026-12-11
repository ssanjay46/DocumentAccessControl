# Entity-Relationship (ER) Diagram — Document Access Control System (FSD-16)

This document defines the database architecture for the **Document Access Control System** (Node.js, Express, MongoDB/Mongoose). You can paste the Mermaid code block below directly into **Mermaid AI**, **Mermaid Live Editor** (`mermaid.live`), or your GitHub `README.md`.

---

## 1. Mermaid ER Diagram Code

```mermaid
erDiagram
    USERS {
        ObjectId _id PK "Unique User Identifier"
        String name "Full name of the user"
        String email UK "Unique, lowercase email address"
        String passwordHash "Bcrypt-hashed password"
        String role "Enum: USER | ADMIN (default: USER)"
        Date createdAt "Account creation timestamp"
        Date updatedAt "Last profile update timestamp"
    }

    DOCUMENTS {
        ObjectId _id PK "Unique Document Identifier"
        String title "Document title"
        String description "Optional metadata description"
        String fileName "Original uploaded file name"
        String mimeType "File MIME type (e.g., application/pdf)"
        Number fileSize "File size in bytes"
        Buffer fileData "Binary file content stored persistently"
        ObjectId uploadedBy FK "References USERS._id (ADMIN)"
        Date createdAt "Upload timestamp"
        Date updatedAt "Last modification timestamp"
    }

    ACCESS_REQUESTS {
        ObjectId _id PK "Unique Request Identifier"
        ObjectId user FK "References USERS._id (USER)"
        ObjectId document FK "References DOCUMENTS._id"
        String status "Enum: PENDING | APPROVED | REJECTED"
        Date createdAt "Request submission timestamp"
        Date updatedAt "Approval or rejection timestamp"
    }

    USERS ||--o{ DOCUMENTS : "uploads (ADMIN)"
    USERS ||--o{ ACCESS_REQUESTS : "submits (USER)"
    DOCUMENTS ||--o{ ACCESS_REQUESTS : "is requested via"
```

---

## 2. Deep Entity Breakdown

### A. `USERS` Collection
Stores all registered accounts and drives both **JWT Authentication** and **Role-Based Access Control (RBAC)**.
* **`_id` (PK):** Auto-generated MongoDB `ObjectId` embedded inside the signed JWT payload.
* **`email` (UK):** Enforced as unique and lowercase to prevent duplicate accounts.
* **`passwordHash`:** Stores only the salted `bcryptjs` hash—plain-text passwords are never persisted.
* **`role`:** Restricted to `'USER'` or `'ADMIN'`. Determines which API routes and frontend dashboards the account can access.

### B. `DOCUMENTS` Collection
Stores uploaded files along with their searchable metadata.
* **`uploadedBy` (FK → `USERS._id`):** Tracks which `ADMIN` uploaded the file.
* **`fileName`, `mimeType`, `fileSize`:** Used by the backend to set proper HTTP `Content-Type` and `Content-Disposition` headers during secure downloads.
* **`fileData` (`Buffer`):** Persists the actual file binary directly in MongoDB so uploaded files survive cloud server restarts.

### C. `ACCESS_REQUESTS` Collection (Junction / Bridge Collection)
Resolves the **Many-to-Many (`M:N`)** relationship between `USERS` and `DOCUMENTS` while enforcing the system's core approval workflow.
* **`user` (FK → `USERS._id`) & `document` (FK → `DOCUMENTS._id`):** Links a specific requester to a specific document.
* **Compound Unique Index (`{ user: 1, document: 1 }`):** Guarantees that a user can have at most **one** active access-request record per document, preventing duplicate requests at the database level.
* **`status`:** Tracks the lifecycle state:
  * `PENDING` — Submitted by a `USER`, awaiting `ADMIN` review.
  * `APPROVED` — Granted by an `ADMIN`; unlocks the download endpoint.
  * `REJECTED` — Denied by an `ADMIN`; blocks downloads.

---

## 3. Relationships & Cardinality

| Relationship | Cardinality | Meaning |
| :--- | :--- | :--- |
| **`USERS` → `DOCUMENTS`** | **One-to-Many (`1:N`)** | One `ADMIN` can upload zero or many documents; each document is uploaded by exactly one `ADMIN`. |
| **`USERS` → `ACCESS_REQUESTS`** | **One-to-Many (`1:N`)** | One `USER` can submit zero or many access requests; each request belongs to exactly one `USER`. |
| **`DOCUMENTS` → `ACCESS_REQUESTS`** | **One-to-Many (`1:N`)** | One document can receive zero or many access requests from different users; each request targets exactly one document. |

---

## 4. How This Schema Enforces the Critical Business Rule

> **Critical Rule:** *Only documents with approved access may be downloaded by users. Any download attempt without approval must be rejected.*

When a `USER` requests `GET /api/documents/:id/download`:
1. The backend extracts `req.user.id` from the verified **JWT**.
2. It queries `ACCESS_REQUESTS` for `{ user: req.user.id, document: req.params.id, status: "APPROVED" }`.
3. If no matching record exists (whether `PENDING`, `REJECTED`, or never requested), the server immediately returns **`403 Forbidden`** and never reads `DOCUMENTS.fileData`.
4. Only when an `APPROVED` record is confirmed does the server stream `fileData` back to the user.