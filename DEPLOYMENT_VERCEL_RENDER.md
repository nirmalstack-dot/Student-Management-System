# EduNexus ERP — Vercel (Frontend) & Render (Backend) Deployment Guide

This monorepo (`npm workspaces`) is configured to deploy the **React + Vite** frontend on **Vercel** and the **Node.js + Express + MongoDB** API on **Render**.

---

## 1. Prerequisites (MongoDB Atlas)

1. Create a free or dedicated cluster on **MongoDB Atlas**.
2. Create a database user with read/write access and whitelist Render/server IP access (or `0.0.0.0/0` with strong credentials + TLS).
3. Copy your connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/edunexus_erp?retryWrites=true&w=majority
   ```

---

## 2. Backend Deployment on Render (`@edunexus/api`)

A ready-to-use Blueprint is provided in [`render.yaml`](file:///./render.yaml).

### Option A — Deploy via Blueprint (`render.yaml`)
1. Push this repository to GitHub.
2. In **Render Dashboard**, choose **New + → Blueprint** and connect your GitHub repository.
3. Render automatically reads `render.yaml` (`buildCommand: npm install`, `startCommand: npm start --workspace=@edunexus/api`, `healthCheckPath: /api/v1/health`).
4. Fill in the prompted environment variables:
   - `MONGODB_URI`: Your MongoDB Atlas URI
   - `CLIENT_URL`: Your deployed Vercel URL (e.g. `https://edunexus-erp.vercel.app`)
5. Deploy and note the live Render URL, e.g. `https://edunexus-api.onrender.com`.

### Option B — Manual Web Service Setup
- **Root Directory:** Leave empty (repository root, required so npm workspaces link `@edunexus/constants`, `@edunexus/shared`, `@edunexus/validators`).
- **Build Command:** `npm install`
- **Start Command:** `npm start --workspace=@edunexus/api`
- **Health Check Path:** `/api/v1/health`
- **Environment Variables:**
  - `NODE_ENV=production`
  - `USE_IN_MEMORY_DB=false`
  - `MONGODB_URI=<your-atlas-uri>`
  - `CLIENT_URL=https://your-vercel-app.vercel.app`
  - `ALLOW_VERCEL_PREVIEWS=true`
  - `JWT_ACCESS_SECRET=<64-char-random-secret>`
  - `JWT_REFRESH_SECRET=<64-char-random-secret>`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAME_SITE=none`
  - `RATE_LIMIT_MAX_REQUESTS=1500`

### Verify Backend Health
```bash
curl https://edunexus-api.onrender.com/api/v1/health
```
Confirm `"database": "connected"` in the JSON response.

### Optional Initial RBAC / Enterprise Setup
- Note: `/api/v1/auth/dev-accounts` automatically returns `[]` when `NODE_ENV=production`.
- Destructive seed `--reset` is blocked in `production`. To initialize default RBAC roles/permissions and indexes on a fresh Atlas database, run from a secure admin shell with your Atlas `MONGODB_URI`:
  ```bash
  npm run init-db
  ```

---

## 3. Frontend Deployment on Vercel (`@edunexus/web`)

A monorepo root [`vercel.json`](file:///./vercel.json) (plus [`apps/web/vercel.json`](file:///./apps/web/vercel.json)) handles SPA route rewrites and security headers.

1. In **Vercel Dashboard**, click **Add New → Project** and import your GitHub repository.
2. Keep **Root Directory** as `.` (repository root — `vercel.json` automatically configures `npm install`, `npm run build --workspace=@edunexus/web`, and `apps/web/dist`).
3. Add **Environment Variables** in Vercel Project Settings:
   - `VITE_API_BASE_URL=https://edunexus-api.onrender.com/api/v1` (replace with your live Render URL + `/api/v1`)
   - `VITE_APP_NAME=EduNexus`
4. Click **Deploy**.
5. Copy your production Vercel domain (e.g. `https://edunexus-erp.vercel.app`) and confirm `CLIENT_URL` on Render matches it exactly (no trailing slash).

---

## 4. Troubleshooting Checklist

- **404 on browser refresh:** Handled automatically via `rewrites` in `vercel.json` routing all paths to `/index.html`.
- **CORS blocked:** Verify Render `CLIENT_URL` contains your exact Vercel `https://...` URL (comma-separated for multiple domains). Trailing slashes are normalized automatically.
- **Cold starts on Render Free tier:** The first request after 15 minutes of inactivity may take ~20–40 seconds while Render wakes up.
- **Auth in cross-origin browsers:** `apiClient` transmits `Authorization: Bearer <token>` and handles refresh rotation via both `httpOnly` cookie and JSON body fallback (`edunexus-refresh-token`).
