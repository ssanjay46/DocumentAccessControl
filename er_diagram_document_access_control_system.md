# Document Access Control Collections and Relationships

The Document Access Control System (FSD-16) stores application data in **3 MongoDB collections** (`users`, `documents`, and `accessrequests`) inside the `doc_access_control` database. This document records every collection, field, index, relationship, and access-control constraint implemented in the backend.

| Collection | Purpose |
| :---- | :---- |
| `users` | User and administrator accounts, authentication credentials, and role-based access permissions. |
| `documents` | Uploaded document metadata, binary file content (`Buffer`), and uploader reference. |
| `accessrequests` | Per-user access requests for specific documents, tracking approval status (`PENDING`, `APPROVED`, `REJECTED`). |

## How to read the model

- A collection is shown in **UPPERCASE** in the Mermaid diagram.
- A **dashed line** (`..`) represents a reference (`ObjectId` foreign key) to another collection.
- `||` means exactly one, and `o{` means zero or more.
- `PK` is the document primary key (`_id`), `FK` is a reference to another collection, and `UK` is a unique key or unique compound-key component.

## Collections

### `users`

| Field | Type | Key | Meaning |
| :---- | :---- | :---- | :---- |
| `_id` | `ObjectId` | PK | User document identifier (embedded in signed JWT payload). |
| `name` | `string` | | Display name (trimmed). |
| `email` | `string` | UK | Unique email address, stored in lowercase and trimmed. |
| `passwordHash` | `string` | | BCrypt password hash (10 salt rounds); never returned to clients. |
| `role` | `string` | | `USER` or `ADMIN` (defaults to `USER`; registration always forces `USER`). |
| `createdAt` | `date` | | Account creation timestamp. |
| `updatedAt` | `date` | | Last-update timestamp. |

### `documents`

| Field | Type | Key | Meaning |
| :---- | :---- | :---- | :---- |
| `_id` | `ObjectId` | PK | Document identifier. |
| `title` | `string` | | Document title (trimmed). |
| `description` | `string` | | Optional document description (defaults to empty string). |
| `fileName` | `string` | | Original uploaded file name. |
| `mimeType` | `string` | | Validated MIME type (e.g., `application/pdf`, `text/plain`). |
| `fileSize` | `number` | | File size in bytes (enforced maximum of 5 MB). |
| `fileData` | `Buffer` | | Raw binary file content stored persistently; excluded from list API responses. |
| `uploadedBy` | `ObjectId` | FK | References `users._id` (must be an `ADMIN` account). |
| `createdAt` | `date` | | Upload timestamp. |
| `updatedAt` | `date` | | Last-update timestamp. |

### `accessrequests`

| Field | Type | Key | Meaning |
| :---- | :---- | :---- | :---- |
| `_id` | `ObjectId` | PK | Access-request identifier. |
| `user` | `ObjectId` | FK, UK | References `users._id`; participates in compound uniqueness with `document`. |
| `document` | `ObjectId` | FK, UK | References `documents._id`; participates in compound uniqueness with `user`. |
| `status` | `string` | | `PENDING`, `APPROVED`, or `REJECTED` (defaults to `PENDING`). |
| `createdAt` | `date` | | Initial request submission timestamp. |
| `updatedAt` | `date` | | Timestamp of the most recent status change (approval, rejection, or re-request). |

A compound unique index on `{ user: 1, document: 1 }` guarantees that one user cannot have duplicate access-request documents for the same document.

## Relationship catalogue

| \# | Relationship | Type | Field or mechanism | Storage |
| :---- | :---- | :---- | :---- | :---- |
| 1 | User (Admin) → uploaded documents | 1:M | `documents.uploadedBy` | Direct `ObjectId` reference to `users._id`. |
| 2 | User → access requests | 1:M | `accessrequests.user` | Direct `ObjectId` reference to `users._id`. |
| 3 | Document → access requests | 1:M | `accessrequests.document` | Direct `ObjectId` reference to `documents._id`. |

Users and documents form a conceptual **many-to-many (`M:N`)** relationship through `accessrequests`: one user can request access to many documents, and one document can be requested by many users. The `accessrequests` collection acts as the junction entity and persists the approval state for each `(user, document)` pair.

## ER diagram

erDiagram
    USERS {
        ObjectId _id PK
        string name
        string email UK "unique, stored lowercase"
        string passwordHash "BCrypt, never returned"
        string role "USER, ADMIN"
        date createdAt
        date updatedAt
    }

    DOCUMENTS {
        ObjectId _id PK
        string title
        string description
        string fileName
        string mimeType "PDF, TXT, DOC, DOCX, PNG, JPG, CSV, XLSX"
        number fileSize "bytes, max 5 MB"
        Buffer fileData "binary content, excluded from list queries"
        ObjectId uploadedBy FK "users._id (ADMIN)"
        date createdAt
        date updatedAt
    }

    ACCESS_REQUESTS {
        ObjectId _id PK
        ObjectId user FK, UK "users._id (compound unique with document)"
        ObjectId document FK, UK "documents._id (compound unique with user)"
        string status "PENDING, APPROVED, REJECTED"
        date createdAt
        date updatedAt
    }

    USERS ||..o{ DOCUMENTS : "1:M uploads (ADMIN)"
    USERS ||..o{ ACCESS_REQUESTS : "1:M submits (USER)"
    DOCUMENTS ||..o{ ACCESS_REQUESTS : "1:M requested via"
```

## Embed-or-reference rationale visible in the model

| Data | Choice | Reason evident from the structure |
| :---- | :---- | :---- |
| Document uploader (`uploadedBy`) | Direct reference | Keeps user identity normalized in `users` and populated on demand (`name`, `email`). |
| Access request links (`user`, `document`) | Separate junction collection | Resolves the `M:N` relationship cleanly without unbounded arrays inside `users` or `documents`, and allows a compound unique index on `{ user: 1, document: 1 }`. |
| Uploaded file binary (`fileData`) | Embedded `Buffer` in `documents` | Guarantees file persistence across stateless free-tier cloud restarts without requiring an external object-storage service; excluded via `.select('-fileData')` on list queries. |

## Important model constraints

- **Critical Business Rule:** A `USER` may download a document (`GET /api/documents/:id/download`) **only** if an `accessrequests` record exists for `{ user, document }` with `status: "APPROVED"`. Any `NONE`, `PENDING`, or `REJECTED` state is rejected with `403 Forbidden`.
- **Compound Uniqueness:** `{ user: 1, document: 1 }` is unique in `accessrequests`, preventing duplicate requests for the same document. If a request is `REJECTED`, re-requesting updates the existing record back to `PENDING`.
- **Privilege Escalation Prevention:** Public registration always assigns `role: "USER"`; the default `ADMIN` account is seeded from environment variables.
- **Cascade Cleanup:** Deleting a document (`DELETE /api/documents/:id`) also deletes all `accessrequests` records referencing that document so no orphaned requests remain.
- **Payload Protection:** `users.passwordHash` and `documents.fileData` are never exposed in standard JSON API responses.