# Running the live dashboard (frontend + backend + Postgres)

This project now has two parts:

- **`/` (this folder)** — the React dashboard (Vite). Talks to the backend over HTTP + a live event stream, no more localStorage.
- **`/server`** — a small Node service that watches your Excel workbook (local folder and/or a Drive-synced folder), syncs every sheet into Postgres the moment it changes, and pushes live updates to any open dashboard tab. It also accepts uploads directly from the dashboard UI.

## 1. Database

Create a database (you said Postgres is already installed):

```bash
createdb hospital_hr_register
```

The backend creates its own tables on first boot — no manual migration needed.

## 2. Backend

```bash
cd server
mkdir -p watched-files/local watched-files/drive
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
cd server
New-Item -ItemType Directory -Force watched-files/local, watched-files/drive
Copy-Item .env.example .env
```

Edit `.env`:

```ini
DATABASE_URL=postgres://<user>:<password>@localhost:5432/hospital_hr_register
#WATCH_DIRS=./watched-files,/path/to/your/OneDrive/HR Register
WATCH_DIRS=./watched-files/local,./watched-files/drive

# Auth defaults (used only if users table is empty on first boot)
JWT_SECRET=change-this-in-production
ADMIN_EMAIL=admin@hospital.local
ADMIN_PASSWORD=Admin@123
ADMIN_NAME=HR Admin
ALLOW_SELF_SIGNUP=true
```

### Login credentials

- First boot (empty users table):
	- Email: `admin@hospital.local`
	- Password: `Admin@123`
- If you set `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `server/.env`, those values become the seeded default admin instead.
- Seeding runs only when `users` table is empty. If a user already exists, update/create users via API or clear users in DB for reseeding.
- `ALLOW_SELF_SIGNUP=true` enables the public Signup screen (creates `payroll_operator` users). Set it to `false` to disable self-signup.

### Header mapping and default payroll fields

- Header alias mapping maps uploaded headers to canonical keys.
- Common payroll and attendance fields are built in, including:
	- `id`, `name`, `dept`, `role`
	- `basic`, `hra`, `da`, `allow`, `gross`, `pf`, `tax`, `otherDed`, `deductions`, `net`
	- `totalDays`, `presentDays`, `lopDays`, `paidLeave`, `casualLeave`, `otHours`, `otAmount`
	- `paymentStatus`, `bankAccountMasked`
- These are now stored in dedicated DB columns by default.
- You can still map to custom payroll keys from the UI; custom keys are stored in `payroll_rows.extra_fields` (JSONB).

### Reset credentials when users table is not empty

Use either of these safe options:

- Admin API (when logged in as admin):

```http
POST /api/auth/reset-password
Content-Type: application/json
Authorization: Bearer <admin-token>

{
	"email": "admin@hospital.local",
	"newPassword": "Admin@123"
}
```

- CLI script (works even if you are locked out):

```powershell
cd server
npm.cmd run auth:reset-password -- --email admin@hospital.local --password "Admin@123" --yes
```

If user does not exist and you want to create it in one step:

```powershell
npm.cmd run auth:reset-password -- --email admin@hospital.local --password "Admin@123" --role hr_admin --name "HR Admin" --create-if-missing --yes
```

### User profile settings APIs

- `GET /api/auth/me` -> fetch current profile.
- `PATCH /api/auth/me` -> update `name`, `title`, `phone`, `preferences`.
- `POST /api/auth/me/avatar` (multipart field `avatar`) -> upload profile picture (`.jpg`, `.jpeg`, `.png`, `.webp`).
- `POST /api/auth/me/password` -> change own password with current password verification.

Uploaded avatars are served from `/uploads/avatars/...`.

`WATCH_DIRS` accepts a comma-separated list — put **both** a local folder and a Drive-synced folder in there if you use both. Any `.xlsx`/`.xls`/`.xlsm` file saved into either one is picked up automatically (Drive-synced folders show up as ordinary local folders once the desktop client syncs them, so no special integration is needed).

### Why uploaded files go to `uploads/` instead of `watched-files/`

- Uploads from the dashboard are intentionally stored in `UPLOAD_DIR` (default: `./uploads`) and synced immediately.
- Watcher-based auto-sync listens only to `WATCH_DIRS`.
- This separation keeps ad-hoc/manual uploads separate from your long-lived watched source folders.
- If you prefer a single location, set `UPLOAD_DIR` to one of your watched paths (for example `./watched-files/local`).

### Google Drive and Google Sheets integration options

- Current app behavior supports Excel workbooks (`.xlsx/.xls/.xlsm`) on local disk.
- For Google Drive auto-sync: install Google Drive for desktop, keep workbook files in the synced folder, and include that folder in `WATCH_DIRS`.
- For native Google Sheets files (`.gsheet`): they are not directly parseable by this backend.
- If your source is Google Sheets, use one of these patterns:
	- Maintain/export as `.xlsx` into the Drive-synced folder.
	- Use an automation (Apps Script / scheduled export) that writes `.xlsx` files into a watched path.

```bash
npm install
npm start
```

If PowerShell shows `PSSecurityException` for `npm.ps1`, run:

```powershell
npm.cmd install
npm.cmd start
```

You should see:

```
[watcher] watching: ./watched-files, /path/to/your/OneDrive/HR Register
[server] Hospital HR Register API listening on http://localhost:4000
```

Drop your workbook into one of the watched folders (or edit and save it there) — the console logs each sync, e.g. `synced .../register.xlsx: August 2026(48), September 2026(51), Licenses(12)`.

### How syncing works
- **Each sheet name becomes a month** in the dashboard (so name your sheets "August 2026", "September 2026", etc.).
- A sheet named **"Licenses"** or **"Certifications"** is treated as the certification register instead of a month.
- Every sync is a **full replace** for that sheet's month — if you delete or edit rows in Excel and save, the dashboard reflects exactly that, and nothing stale is left behind.
- Every sync is also logged to a `sync_log` table, so you have a full audit trail of what changed and when (`GET /api/sync/log`).

## 3. Frontend

```bash
cp .env.example .env   # VITE_API_BASE_URL=http://localhost:4000
npm install
npm run dev
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

Run backend and frontend in two terminals:

1. Terminal A: `cd server` then `npm start` (or `npm.cmd start` in PowerShell).
2. Terminal B: project root (`/`) then `npm run dev` (or `npm.cmd run dev` in PowerShell).

Open the dashboard — it now loads live data from Postgres via the backend, and shows a small "Synced ..." banner in the top-right the instant a file-watch sync or an upload happens. You can also drag-and-drop a workbook straight into the Library tab; that goes through the same `/api/upload` → parse → Postgres → broadcast path as the file watcher.

Library UX supports:

- Selecting **multiple files** in one pick and syncing all of them together.
- Removing any selected file from the queue **before** sync.
- Viewing files already stored in `server/uploads` and deleting them from the dashboard.

## Everyday use

- **Editing in Excel and saving to the watched folder** → dashboard updates within ~1 second, no upload needed.
- **Uploading from the dashboard** → same result, useful when the file isn't in a watched folder (e.g. someone emailed it to you).
- **Multiple people** → since data lives in Postgres and the API is on the network, anyone who can reach `http://<your-machine>:4000` can point their dashboard at it (set `VITE_API_BASE_URL` accordingly). Today it's scoped to one machine; ask if you want auth/user accounts added for that later.

### Reprocess already-uploaded files

If files are already present in `server/uploads` and you want to re-sync all of them without re-uploading, call:

```powershell
Invoke-RestMethod -Method POST http://localhost:4000/api/sync/reprocess-uploads
```

If you open the URL in a browser, use:

```text
http://localhost:4000/api/sync/reprocess-uploads?run=1
```

(`http://localhost:4000/api/sync/reprocess-uploads` without `?run=1` only returns usage guidance.)

### Maintenance scripts (server)

Run from `server/`:

```powershell
# Clear synced DB entries (keeps schema, clears operational data)
npm.cmd run db:clear

# Add attendance columns/data into January.xlsx and February.xlsx in uploads/
npm.cmd run uploads:add-attendance
```
