# SupportDesk Pro

> A production-grade, full-stack customer ticket management system built with React, Node.js, and PostgreSQL.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue)
![React](https://img.shields.io/badge/React-18-61dafb)
![Express](https://img.shields.io/badge/Express-4-lightgrey)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Folder Structure](#folder-structure)
- [Database Design](#database-design)
- [REST API](#rest-api)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Future Improvements](#future-improvements)
- [Author](#author)
- [License](#license)

---

## Overview

SupportDesk Pro is a full-stack customer support ticketing platform that allows users to submit and track support tickets, leave comments on tickets, and view a complete audit trail of every action taken. Admins have elevated access to manage all tickets, assign them to support staff, and view organization-wide analytics through a dedicated dashboard.

The project was built as a showcase of production-quality software engineering — clean MVC architecture on the backend, a reusable component system on the frontend, role-based access control throughout, and transactional database operations to guarantee data integrity.

---

## Key Features

### 🔐 Authentication
- User registration with hashed passwords (`bcryptjs`, 10 salt rounds)
- Login with JWT token issuance (configurable expiry via `JWT_EXPIRES_IN`)
- Token stored in `localStorage`; automatically attached to every API request via an Axios interceptor
- Automatic redirect to `/login` on `401` responses (expired or invalid tokens)
- Passwords are **never** returned in any API response

### 🛡️ Authorization & RBAC
- Two roles: `user` and `admin`
- `protect` middleware verifies the Bearer token and hydrates `req.user` from the database on every protected request
- `requireRole(...roles)` middleware guards admin-only endpoints at the route level
- Users can only access, modify, or delete their **own** tickets and comments
- Admins can access and manage **any** ticket, comment, or activity entry

### 🎫 Ticket Management
- Create tickets with title, description, priority (`low` / `medium` / `high`), and optional category
- Default status on creation: `open`
- Update ticket fields (title, description, priority, category)
- Dedicated `PATCH /status` endpoint enforces valid status transitions (`open` → `in_progress` → `closed`)
- Dedicated `PATCH /assign` endpoint (admin only) validates the target user has the `admin` role before assigning
- Delete tickets (owner or admin)
- Paginated ticket list with filtering by `status` and `priority`
- JOIN queries include owner name, email, and assigned admin name in list and detail responses

### 💬 Comments
- Post comments on tickets (ticket owner or any admin)
- Fetch all comments for a ticket, sorted oldest-first
- Each comment response includes `commenter_name` and `commenter_role`
- Comment insert and activity log recorded atomically in a single database transaction

### 📋 Activity Timeline
- Every significant action automatically creates a `ticket_activity` record:

  | Action | Trigger |
  |---|---|
  | `TICKET_CREATED` | New ticket submitted |
  | `TICKET_UPDATED` | Fields edited |
  | `STATUS_CHANGED` | Status updated (includes old and new status in metadata) |
  | `TICKET_ASSIGNED` | Admin assigned to ticket |
  | `TICKET_DELETED` | Ticket deleted (activity record survives deletion via `ON DELETE SET NULL`) |
  | `COMMENT_ADDED` | Comment posted |

- Timeline returned chronologically ascending
- Each entry includes performer name and role via JOIN

### 📊 Admin Dashboard Analytics
- `GET /api/dashboard/summary` returns all counters in a single aggregate query plus three concurrent `GROUP BY` breakdowns:
  - Total, open, in-progress, and closed ticket counts
  - High / medium / low priority counts
  - Tickets created today (UTC date filter)
  - Tickets grouped by status, priority, and category
- `GET /api/dashboard/recent-tickets` returns the 10 most recently created tickets with creator name
- All dashboard endpoints are double-protected: `protect` (JWT) + `requireRole('admin')`

### 🔒 Security
- `helmet` sets security-relevant HTTP headers on every response
- `cors` middleware enabled globally
- All SQL queries use **parameterized statements** — no string interpolation, no SQL injection surface
- UUID format validated on route parameters before hitting the database
- `status` and `assigned_admin` fields are intentionally excluded from the general `PUT /tickets/:id` update path, forcing callers through dedicated, purpose-validated endpoints

### ✅ Validation
- Required fields checked at the controller level before any service call
- Email format validated with a regex on register and login
- Password minimum length enforced (6 characters)
- Priority and status values validated against explicit allow-lists
- UUID format validated for ticket IDs and `assigned_admin` IDs
- `AppError` class carries HTTP status codes consumed by the centralized error handler

---

## Tech Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| React | 18.3.1 | UI framework |
| React Router DOM | 6.26.2 | Client-side routing |
| Axios | 1.7.7 | HTTP client with interceptors |
| Tailwind CSS | 3.4.13 | Utility-first styling |
| Vite | 5.4.8 | Build tool and dev server |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| Node.js | ≥ 18 | Runtime |
| Express | 4.19.2 | HTTP framework |
| bcryptjs | 2.4.3 | Password hashing |
| jsonwebtoken | 9.0.2 | JWT issuance and verification |
| cors | 2.8.5 | Cross-origin resource sharing |
| helmet | 7.1.0 | HTTP security headers |
| morgan | 1.10.0 | Request logging |
| dotenv | 16.4.5 | Environment variable loading |

### Database
| Technology | Version | Purpose |
|---|---|---|
| PostgreSQL | 16 | Primary data store |
| pg (node-postgres) | 8.12.0 | Connection pool and query client |

### Development Tools
| Tool | Purpose |
|---|---|
| nodemon | Auto-restart backend on file changes |
| Postman | API testing collection (Comments & Activity) |

---

## Architecture

```
┌────────────────────────────────────────────────────────┐
│                     React Frontend                     │
│  (Vite · React Router · Axios · Tailwind CSS)          │
│                                                        │
│  AuthContext → axios interceptor → Bearer token        │
└──────────────────────────┬─────────────────────────────┘
                           │ HTTP / REST
                           ▼
┌────────────────────────────────────────────────────────┐
│                   Express REST API                     │
│  helmet · cors · express.json · morgan                 │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│                     Middleware                         │
│  protect (JWT verify + user hydration)                 │
│  requireRole (RBAC guard)                              │
│  validateTicket* (input validation)                    │
│  errorHandler (centralized, status-code-aware)         │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│                    Controllers                         │
│  auth · ticket · comment · activity · dashboard        │
│  (thin layer — delegates all logic to services)        │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│                     Services                           │
│  auth · ticket · comment · activity · dashboard        │
│  (business logic, ownership checks, AppError throws)   │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│              PostgreSQL (via pg Pool)                  │
│  Parameterized queries · withTransaction helper        │
│  4 tables · indexes · triggers · JSONB metadata        │
└────────────────────────────────────────────────────────┘
```

Every mutating ticket operation (create, update, delete, status change, assign, comment) wraps its SQL statements and the accompanying `ticket_activity` insert in a single `withTransaction` call — guaranteeing that either both the data change and the audit entry succeed, or neither does.

---

## Folder Structure

```
supportdesk-pro/                         # Backend root
├── .env.example
├── .gitignore
├── package.json
├── postman/
│   └── SupportDeskPro.postman_collection.json
└── server/
    ├── app.js                           # Express app + middleware + route mounting
    ├── server.js                        # HTTP server startup + graceful shutdown
    ├── config/
    │   └── db.js                        # pg Pool, query(), testConnection(), withTransaction()
    ├── controllers/
    │   ├── activity.controller.js
    │   ├── auth.controller.js
    │   ├── comment.controller.js
    │   ├── dashboard.controller.js
    │   ├── health.controller.js
    │   └── ticket.controller.js
    ├── database/
    │   ├── init.js                      # Runs schema.sql against the configured database
    │   └── schema.sql                   # CREATE TABLE statements, indexes, and triggers
    ├── middleware/
    │   ├── auth.middleware.js           # protect — JWT verification + req.user hydration
    │   ├── error.middleware.js          # Centralized Express error handler
    │   ├── role.middleware.js           # requireRole(...roles) — RBAC guard
    │   └── ticket.middleware.js         # Input validation for ticket routes
    ├── routes/
    │   ├── activity.routes.js
    │   ├── auth.routes.js
    │   ├── comment.routes.js
    │   ├── dashboard.routes.js
    │   ├── health.routes.js
    │   └── ticket.routes.js
    ├── services/
    │   ├── activity.service.js          # recordActivity(), getTicketActivity()
    │   ├── auth.service.js              # registerUser(), loginUser(), AppError class
    │   ├── comment.service.js           # addComment(), getComments()
    │   ├── dashboard.service.js         # getSummary(), getRecentTickets()
    │   └── ticket.service.js            # Full ticket CRUD + business rules
    └── utils/
        ├── asyncHandler.js              # Wraps async route handlers, forwards errors to next()
        ├── jwt.utils.js                 # generateToken(), verifyToken()
        └── password.utils.js            # hashPassword(), comparePassword()

supportdesk-pro-frontend/               # Frontend root
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
└── src/
    ├── App.jsx                          # Route definitions + ProtectedRoute guard
    ├── main.jsx                         # React root + BrowserRouter + AuthProvider
    ├── index.css                        # Tailwind directives + global body styles
    ├── api/
    │   └── axios.js                     # Axios instance + JWT interceptor + 401 redirect
    ├── components/
    │   ├── Button.jsx                   # Variant-aware button (primary/secondary/danger/ghost)
    │   ├── Card.jsx                     # Card + Badge + StatCard + STATUS/PRIORITY_STYLES
    │   ├── Input.jsx                    # Labeled input with inline error display
    │   ├── Navbar.jsx                   # Top bar with user info and logout
    │   └── Sidebar.jsx                  # Role-aware nav links + mobile overlay
    ├── context/
    │   └── AuthContext.jsx              # Auth state, login(), register(), logout()
    ├── layouts/
    │   ├── AuthLayout.jsx               # Centered card layout for auth pages
    │   └── MainLayout.jsx               # Sidebar + Navbar shell with <Outlet />
    └── pages/
        ├── AdminDashboard.jsx           # Analytics cards + breakdown bars + recent tickets
        ├── Dashboard.jsx                # Personal ticket stats + recent ticket links
        ├── Login.jsx
        ├── Register.jsx
        ├── TicketDetails.jsx            # View/edit + status update + assign + comments + timeline
        └── Tickets.jsx                  # Paginated list + status/priority filters + create form
```

---

## Database Design

The schema uses PostgreSQL with the `pgcrypto` extension to generate UUID primary keys via `gen_random_uuid()`.

### Tables

#### `users`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | Primary key, default `gen_random_uuid()` |
| `full_name` | `TEXT` | NOT NULL |
| `email` | `VARCHAR(255)` | NOT NULL, UNIQUE |
| `password` | `TEXT` | NOT NULL (bcrypt hash) |
| `role` | `VARCHAR(20)` | NOT NULL, default `'user'`, CHECK IN (`'user'`, `'admin'`) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` |

**Indexes:** `idx_users_email`

#### `tickets`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | Primary key |
| `title` | `TEXT` | NOT NULL |
| `description` | `TEXT` | NOT NULL |
| `status` | `VARCHAR(20)` | NOT NULL, default `'open'`, CHECK IN (`open`, `in_progress`, `resolved`, `closed`) |
| `priority` | `VARCHAR(10)` | NOT NULL, default `'medium'`, CHECK IN (`low`, `medium`, `high`) |
| `category` | `TEXT` | Nullable |
| `user_id` | `UUID` | FK → `users.id` ON DELETE CASCADE |
| `assigned_admin` | `UUID` | FK → `users.id` ON DELETE SET NULL, nullable |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()`, auto-updated by trigger |

**Indexes:** `idx_tickets_status`, `idx_tickets_user_id`  
**Trigger:** `trg_tickets_updated_at` — sets `updated_at = NOW()` before every `UPDATE`

#### `comments`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | Primary key |
| `ticket_id` | `UUID` | FK → `tickets.id` ON DELETE CASCADE |
| `user_id` | `UUID` | FK → `users.id` ON DELETE CASCADE |
| `comment` | `TEXT` | NOT NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` |

**Indexes:** `idx_comments_ticket_id`, `idx_comments_user_id`

#### `ticket_activity`
| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | Primary key |
| `ticket_id` | `UUID` | FK → `tickets.id` ON DELETE **SET NULL** |
| `action` | `VARCHAR(50)` | NOT NULL |
| `performed_by` | `UUID` | FK → `users.id` ON DELETE **SET NULL** |
| `metadata` | `JSONB` | NOT NULL, default `'{}'` |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, default `NOW()` |

**Indexes:** `idx_ticket_activity_ticket_id`, `idx_ticket_activity_created_at`

> `ON DELETE SET NULL` is intentional — activity history persists even after the associated ticket or user is deleted. Key fields are also captured in `metadata` at write time for permanent historical reference.

### Relationships

```
users ──< tickets (user_id)         one user → many tickets
users ──< tickets (assigned_admin)  one admin → many assigned tickets
tickets ──< comments                one ticket → many comments
users ──< comments                  one user → many comments
tickets ──< ticket_activity         one ticket → many activity entries (survives ticket deletion)
```

---

## REST API

All endpoints return JSON in the shape `{ "success": true|false, "message": "...", "data": ... }`.

### Health

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | None | Server liveness check |

### Authentication

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | None | Create a new user account |
| `POST` | `/api/auth/login` | None | Authenticate and receive a JWT |

**Register request body:**
```json
{
  "full_name": "Jane Doe",
  "email": "jane@example.com",
  "password": "secret123"
}
```

**Login request body:**
```json
{
  "email": "jane@example.com",
  "password": "secret123"
}
```

**Login response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "<jwt>",
    "user": { "id": "...", "full_name": "Jane Doe", "email": "...", "role": "user" }
  }
}
```

### Tickets

All ticket routes require a valid `Authorization: Bearer <token>` header.

| Method | Endpoint | Role | Description |
|---|---|---|---|
| `POST` | `/api/tickets` | User / Admin | Create a new ticket |
| `GET` | `/api/tickets` | User / Admin | List tickets (scoped to own for users, all for admins) |
| `GET` | `/api/tickets/:id` | User / Admin | Get a single ticket (own or any for admin) |
| `PUT` | `/api/tickets/:id` | User / Admin | Update ticket fields (title, description, priority, category) |
| `DELETE` | `/api/tickets/:id` | User / Admin | Delete a ticket |
| `PATCH` | `/api/tickets/:id/status` | User / Admin | Update ticket status |
| `PATCH` | `/api/tickets/:id/assign` | **Admin only** | Assign ticket to an admin user |

**Query parameters for `GET /api/tickets`:**
| Param | Type | Description |
|---|---|---|
| `page` | integer | Page number (default: `1`) |
| `limit` | integer | Results per page (default: `10`, max: `100`) |
| `status` | string | Filter by status (`open`, `in_progress`, `closed`) |
| `priority` | string | Filter by priority (`low`, `medium`, `high`) |

### Comments

| Method | Endpoint | Role | Description |
|---|---|---|---|
| `POST` | `/api/tickets/:ticketId/comments` | User / Admin | Add a comment (ticket owner or any admin) |
| `GET` | `/api/tickets/:ticketId/comments` | User / Admin | Get all comments, sorted oldest-first |

### Activity Timeline

| Method | Endpoint | Role | Description |
|---|---|---|---|
| `GET` | `/api/tickets/:ticketId/activity` | User / Admin | Get full activity history, sorted oldest-first |

### Admin Dashboard

Both endpoints require the `admin` role.

| Method | Endpoint | Role | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/summary` | **Admin only** | Aggregate ticket counters + GROUP BY breakdowns |
| `GET` | `/api/dashboard/recent-tickets` | **Admin only** | 10 most recently created tickets |

**Summary response shape:**
```json
{
  "success": true,
  "data": {
    "totalTickets": 0,
    "openTickets": 0,
    "inProgressTickets": 0,
    "closedTickets": 0,
    "highPriorityTickets": 0,
    "mediumPriorityTickets": 0,
    "lowPriorityTickets": 0,
    "ticketsCreatedToday": 0,
    "ticketsByCategory": [{ "category": "Billing", "count": 4 }],
    "ticketsByStatus": [{ "status": "open", "count": 3 }],
    "ticketsByPriority": [{ "priority": "high", "count": 1 }]
  }
}
```

---

## Installation

### Prerequisites

- Node.js ≥ 18
- PostgreSQL 14+
- npm

---

### 1. Clone the repository

```bash
git clone https://github.com/your-username/supportdesk-pro.git
cd supportdesk-pro
```

---

### 2. Backend setup

```bash
cd supportdesk-pro

# Install dependencies
npm install

# Copy and edit environment variables
cp .env.example .env

# Initialise the database (creates all tables, indexes, and triggers)
npm run db:init

# Start the development server
npm run dev
```

The API will be available at `http://localhost:5000`.

---

### 3. Frontend setup

```bash
cd supportdesk-pro-frontend

# Install dependencies
npm install

# Copy and edit environment variables
cp .env.example .env

# Start the dev server
npm run dev
```

The frontend will be available at `http://localhost:5173`.

---

### 4. Production build (frontend)

```bash
npm run build
# Output in dist/
```

---

## Environment Variables

### Backend — `supportdesk-pro/.env`

```env
# TCP port the Express server listens on
PORT=5000

# Full PostgreSQL connection string
DATABASE_URL=postgresql://user:password@localhost:5432/supportdesk

# Secret used to sign and verify JWTs — use a long random string in production
JWT_SECRET=your_strong_random_secret_here

# Token expiry duration (e.g. 7d, 1d, 12h)
JWT_EXPIRES_IN=7d
```

### Frontend — `supportdesk-pro-frontend/.env`

```env
# Base URL of the backend API (no trailing slash)
VITE_API_BASE_URL=http://localhost:5000/api
```

> **Never commit `.env` files.** Both projects include `.env.example` files with placeholder values for reference.

---

## Testing

### Manual API Testing — Postman

A Postman collection is included at:

```
postman/SupportDeskPro.postman_collection.json
```

**Collection variables to set before running:**

| Variable | Description |
|---|---|
| `baseUrl` | API base URL (default: `http://localhost:5000`) |
| `token` | JWT received from `POST /api/auth/login` |
| `ticketId` | UUID of the ticket to test against |

The collection covers the **Comments & Activity** module:
- `POST /api/tickets/:ticketId/comments` — Add Comment
- `GET /api/tickets/:ticketId/comments` — Get Comments
- `GET /api/tickets/:ticketId/activity` — Get Activity

### Authorization Testing

Verify the following scenarios manually or via Postman:

| Scenario | Expected |
|---|---|
| Request without `Authorization` header | `401 Unauthorized` |
| Request with expired/invalid JWT | `401 Unauthorized` |
| Regular user accessing another user's ticket | `403 Forbidden` |
| Regular user calling `PATCH /assign` | `403 Forbidden` |
| Regular user calling `GET /api/dashboard/summary` | `403 Forbidden` |
| Admin accessing any ticket | `200 OK` |

### Validation Testing

| Scenario | Expected |
|---|---|
| Register with an already-used email | `409 Conflict` |
| Login with incorrect password | `401 Unauthorized` |
| Create ticket without `title` or `description` | `400 Bad Request` |
| Set status to an unlisted value | `400 Bad Request` |
| Assign ticket with a non-admin user ID | `400 Bad Request` |
| Ticket ID param that is not a valid UUID | `400 Bad Request` |

### Database Initialization Testing

```bash
npm run db:init
```

Running this command multiple times is safe — all `CREATE TABLE` and `CREATE INDEX` statements use `IF NOT EXISTS`.

---

## Screenshots

> _Add screenshots by replacing the placeholder paths below with actual images committed to the repository._
![alt text](image-1.png)
![alt text](image.png)
![alt text](image-2.png)
![alt text](image-3.png)
![alt text](image-4.png)
![alt text](image-5.png)
![alt text](image-6.png)
![alt text](image-7.png)
![alt text](image-8.png)
![alt text](image-9.png)

---

## Future Improvements

The following enhancements would fit naturally within the existing architecture:

- **Email notifications** — Send transactional emails (ticket created, status changed, comment added) using Nodemailer or a service like Resend, triggered from the service layer alongside existing activity logging.
- **File attachments** — Allow users to attach files to tickets or comments, stored in S3-compatible object storage, with URLs persisted in the database.
- **Real-time updates** — Add a WebSocket layer (Socket.io) so ticket status changes and new comments appear in the UI without a page refresh.
- **Token refresh** — Implement a `refreshToken` endpoint and a short-lived access token / long-lived refresh token pattern to improve security over the current single-token approach.
- **User management UI** — An admin page to list all users, promote users to admin, and deactivate accounts.
- **Search** — Full-text search across ticket titles and descriptions using PostgreSQL's `tsvector` / `tsquery` capabilities.
- **Rate limiting** — Add `express-rate-limit` to the auth endpoints to prevent brute-force attacks.
- **Automated testing** — Add integration tests for the service layer using Jest and a dedicated test database, alongside React Testing Library tests for key frontend components.
- **Docker Compose** — Bundle the backend, frontend (nginx), and PostgreSQL into a single `docker-compose.yml` for one-command local setup and easier deployment.

---

## Author

Srinithi K
📧 srinithi.karalmarks14@gmail.com 
🐙 [github.com/your-username](https://github.com/Srinithik5)  
💼 [linkedin.com/in/your-profile](www.linkedin.com/in/srinithi-karalmarks-7360623a8)

---

## License

This project is licensed under the [MIT License](LICENSE).

```
MIT License

Copyright (c) 2025 Your Name

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
