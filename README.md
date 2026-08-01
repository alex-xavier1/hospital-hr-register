# Hospital HR Register

Attendance, payroll reconciliation, payslips, anomaly review and
certification tracking for a hospital HR office — built to be uploaded
once a month and reused, not rebuilt from scratch each time.

## Architecture

- **Frontend (`/`)**: React + Vite dashboard for HR operations.
- **Backend (`/server`)**: Express + Postgres sync engine, file watcher, upload pipeline, and live SSE updates.

This split is intentional and recommended for production apps: UI and API evolve independently, and backend data rules stay centralized.

## Getting started

Frontend only:

```bash
npm install
npm run dev       # starts a local dev server at http://localhost:5000
```

Full stack (recommended):

1. Start backend in one terminal:

```bash
cd server
npm install
npm start
```

2. Start frontend in another terminal (project root):

```bash
npm install
npm run dev
```

PowerShell note: if `npm` fails with `PSSecurityException` (`npm.ps1`), use `npm.cmd` instead.

```bash
npm run build      # type-checks and produces a production build in dist/
npm run preview    # serves the production build locally
```

Requires Node.js 18+.

## Deploying for shared use

See [DEPLOYMENT.md](DEPLOYMENT.md) for production deployment options,
environment variables, and a hardening checklist.

## No-Node quick run (Docker)

If someone does not have Node/npm set up, they can still run the app directly:

1. Install Docker Desktop
2. Run [start.ps1](start.ps1) from PowerShell (recommended)
3. Or double-click [start.bat](start.bat)
4. Open [http://localhost:8080](http://localhost:8080)

PowerShell quick command:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

The PowerShell launcher checks Docker availability, starts containers, waits for health, and opens the app/docs automatically.

To stop services, run [stop.bat](stop.bat) or `docker compose down`.

See [requirements.txt](requirements.txt) for runtime prerequisites.

## Maintenance

From `server/`:

```bash
npm run db:clear
```

This clears synced operational data (`months`, `payroll_rows`, `licenses`, `sync_log`, `observed_headers`) while keeping table schema intact.

For re-syncing uploads:

```bash
# API call
curl -X POST http://localhost:4000/api/sync/reprocess-uploads

# browser-friendly run URL
http://localhost:4000/api/sync/reprocess-uploads?run=1
```

## What it does

| Tab | Purpose |
|---|---|
| **Library** | Upload a month's payroll sheet (`.xlsx`/`.csv`). Column headers are matched automatically. Data persists in the browser and is reused by every other tab. |
| **Attendance** | Per-employee Total/Present/LOP days and overtime for a selected month, with month-level summary stats. |
| **Reconcile** | Month-vs-month diff: new joiners, exits, department transfers, and pay-component changes (Basic/HRA/DA/Allowances/Net), with department-wise payroll totals and an Excel export. |
| **Trends** | Net payroll cost and headcount charted across every uploaded month. |
| **Anomalies** | Data-quality flags for a month: duplicate employee IDs, missing deductions, negative net pay, department outliers, attendance inconsistencies. |
| **Payslips** | Pick a month + employee, get a formatted, printable payslip. |
| **Licenses** | Track nursing/medical registrations and certifications with 60-day expiry warnings. |
| **Admin** | Dedicated HR admin area for user lifecycle and governance controls. |

Click **"Load 3 months of sample hospital data"** on the Library tab to
see everything populated at once.

## Project structure

```
src/
├── types/payroll.ts        Domain types shared across the app
├── lib/
│   ├── constants.ts         Design tokens + domain constants (PF rate, departments)
│   ├── format.ts             Currency formatting, slugify
│   ├── storage.ts            Persistence layer (localStorage today; swap for a real API later)
│   ├── excel/                 Header auto-detection + workbook parsing/export
│   └── payroll/                Reconciliation, anomaly detection, license status, attendance→payroll math
├── data/sampleData.ts        Sample hospital dataset used by "Load sample data"
├── hooks/useHrRegister.ts    Central data hook: loads/saves months and licenses
├── components/
│   ├── ui/                    Small shared primitives (Panel, Select, StatusBadge, ...)
│   └── layout/                 Header, TabNav
└── features/                 One folder per tab (library, attendance, reconcile, trends, anomalies, payslips, licenses)
```

Business logic (comparison, anomaly rules, license status) lives in
`src/lib/` as plain, testable TypeScript functions with no React or UI
dependency — the tab components in `src/features/` are thin views over
them.

## Uploading your own sheets

Any `.xlsx`, `.xls` or `.csv` works as long as it has a header row.
Columns are matched by keyword, case-insensitively, so "Employee ID",
"Emp Code" and "EmployeeID" all map to the same field. Recognised
columns:

- **Identity:** Employee ID, Name, Department, Designation
- **Earnings:** Basic, HRA, DA, Allowances, Gross
- **Deductions:** PF, Tax, Other Deductions, Total Deductions, Net Salary
- **Attendance (optional):** Total Days, Present Days, LOP Days, OT Hours, OT Amount

If a column is missing, Gross/Deductions/Net are derived from what's
present. If your headers don't match, extend `HEADER_MAP` in
`src/lib/excel/headerMap.ts`.

## Scope notes

- **Statutory compliance (ESI, TDS slabs, professional tax) is
  intentionally out of scope.** Provident Fund is calculated (12% of
  Basic, capped at a ₹15,000 wage ceiling) as a plain payroll line, not
  validated against a compliance rule set. Add that back as a
  `src/lib/payroll/compliance.ts` module + a Compliance tab if you need it.
- **Data persistence** uses the browser's `localStorage` behind an
  async wrapper (`src/lib/storage.ts`), so every call site is already
  written to work with a real backend — swap the three functions in
  that file for API calls and nothing else needs to change.
- **Tax and OT calculations** in `src/lib/payroll/calc.ts` use
  simplified placeholder rules (flat 5% tax above ₹60,000 gross, OT at
  Basic/208 hours). Replace with your hospital's actual policy before
  relying on this for real pay runs.
