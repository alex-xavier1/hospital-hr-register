# Deployment Guide

This app can be deployed as:
- frontend static site (Vite build output)
- backend Node API (Express + Postgres)

## 1) Production architecture

- Frontend: static hosting (Vercel/Netlify/Cloudflare Pages)
- Backend: Render/Railway/Fly.io/VM
- Database: managed Postgres (Render, Railway, Neon, Supabase)

For easiest first launch, you can also host frontend build from backend by serving dist/.

## 2) Environment variables

Backend required:
- DATABASE_URL=postgres://USER:PASSWORD@HOST:5432/DBNAME
- PORT=4000
- JWT_SECRET=<strong-random-secret>
- ADMIN_EMAIL=<initial-admin-email>
- ADMIN_PASSWORD=<initial-admin-password>
- ADMIN_NAME=HR Admin
- ALLOW_SELF_SIGNUP=false
- WATCH_DIRS=./watched-files/local,./watched-files/drive
- WATCH_GLOB=**/*.{xlsx,xls,xlsm}
- UPLOAD_DIR=./uploads
- INACTIVE_EMPLOYEE_WINDOW_MONTHS=2

Frontend optional:
- VITE_API_BASE_URL=https://your-api-domain

## 3) Build and run

Backend:
```bash
cd server
npm install
npm start
```

Frontend:
```bash
npm install
npm run build
npm run preview
```

## 3.1) Run with Docker (recommended for quick sharing)

From project root:

```bash
docker compose up --build
```

Windows one-click alternative:

```bat
start.bat
```

PowerShell smart launcher (checks Docker, waits for health, opens browser):

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

Endpoints:
- Web app: http://localhost:8080
- API/docs: http://localhost:4000 and http://localhost:4000/docs

Notes:
- Uploaded files persist under server/uploads (bind-mounted).
- Watched folders persist under server/watched-files (bind-mounted).
- Default database credentials in docker-compose.yml are for local use only.

## 4) Render (simple option)

### Backend service
- Create new Web Service from repository
- Root directory: server
- Build command: npm install
- Start command: npm start
- Add environment variables listed above
- Attach managed Postgres and set DATABASE_URL

### Frontend service
- Create Static Site from repository root
- Build command: npm install ; npm run build
- Publish directory: dist
- Set VITE_API_BASE_URL to backend URL

## 5) Deep-link routing

Path URLs like /home or /settings/security need SPA fallback.

If frontend is hosted separately (Vercel/Netlify), configure rewrite:
- all non-file paths -> /index.html

If frontend is served by backend, fallback is already implemented in server/src/index.js when dist/index.html exists.

## 6) Production hardening checklist

- Set a strong JWT_SECRET
- Disable self-signup unless needed
- Rotate default admin password after first login
- Restrict CORS to trusted frontend domain(s)
- Run behind HTTPS only
- Enable database backups and retention
- Monitor logs and 5xx alerts
- Add rate limiting and brute-force protection for /api/auth/login

## 7) Optional next upgrades

- Multi-tenant hospital organizations
- SSO (Azure AD / Google Workspace)
- Email notifications for expiring licenses
- Scheduled monthly sync and report export
- CSV/XLSX archival to S3-compatible storage
