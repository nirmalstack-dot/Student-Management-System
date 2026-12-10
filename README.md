# EduNexus — Enterprise College Management ERP

EduNexus is a full-stack, production-oriented College & Student Management ERP built as an **npm workspaces monorepo** (`apps/web`, `apps/api`, `packages/shared`, `packages/constants`, `packages/validators`) featuring real MongoDB persistence, dynamic RBAC, JWT access + rotated refresh tokens, transaction-safe academic workflows, and a responsive Dark/Light Glassmorphism SaaS interface.

---

## Architecture

- **`apps/web`** — React 19, Vite, Tailwind CSS v4, Framer Motion, Redux Toolkit, React Router v7, React Hook Form + Zod, Recharts, Lucide React.
- **`apps/api`** — Node.js, Express, MongoDB + Mongoose, JWT + Refresh Token Rotation, `bcryptjs`, Zod validation, Helmet, CORS, Rate Limiting, Multer uploads, ExcelJS, PDFKit, QRCode, Swagger UI (`/api/docs`).
- **`packages/constants`** — Shared roles, actions, modules, scopes, attendance/exam/fee statuses, grade scales.
- **`packages/validators`** — Shared Zod schemas for frontend forms and backend API validation.
- **`packages/shared`** — SGPA/CGPA calculators, RBAC permission evaluator, CSV generator, pagination & formatting utilities.

---

## Quick Start

### 1. Environment Setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Configure `MONGODB_URI` (MongoDB Replica Set recommended for transactions) or set `USE_IN_MEMORY_DB=true` for zero-setup local development.

### 2. Install Dependencies

```bash
npm install
```

### 3. Initialize & Seed Database

```bash
npm run init-db
npm run seed
```

### 4. Run Development Servers

```bash
npm run dev
```

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api/v1
- **Swagger Docs:** http://localhost:5000/api/docs

---

## Seeded Role Accounts (Password: `Password@123`)

| Role | Email | Data Scope |
| :--- | :--- | :--- |
| Super Admin | `superadmin@edunexus.edu` | Global platform & all colleges |
| Admin | `admin@edunexus.edu` | Full college operations |
| Sub Admin | `subadmin@edunexus.edu` | Explicitly assigned modules |
| HOD (CSE) | `hod.cse@edunexus.edu` | Department-scoped workflows |
| Staff | `staff.cse@edunexus.edu` | Assigned subjects & classes |
| Student | `student1@edunexus.edu` | Own academic, attendance, results & fees |

---

## Testing & Verification

```bash
# Run backend API, RBAC, and end-to-end business workflow integration tests
npm run test:api

# Run frontend unit tests
npm run test:web

# Build production frontend bundle
npm run build
```
