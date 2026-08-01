import "dotenv/config";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureSchema } from "./db.js";
import { ensureDefaultAdmin } from "./auth.js";
import { startWatcher } from "./watcher.js";
import { sseHandler } from "./events.js";
import { authRouter } from "./routes/auth.js";
import { employeesRouter } from "./routes/employees.js";
import { auditRouter } from "./routes/audit.js";
import { approvalsRouter } from "./routes/approvals.js";
import { monthsRouter } from "./routes/months.js";
import { licensesRouter } from "./routes/licenses.js";
import { uploadRouter } from "./routes/upload.js";
import { syncRouter } from "./routes/sync.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.resolve(process.env.UPLOAD_DIR || "./uploads")));

app.get("/docs.json", (req, res) => {
  res.json({
    name: "Hospital HR Register API",
    version: "1.0",
    auth: {
      type: "Bearer token",
      login: "POST /api/auth/login",
      signup: "POST /api/auth/signup",
    },
    endpoints: {
      health: ["GET /api/health", "GET /api/events?token=<jwt>"],
      auth: [
        "POST /api/auth/login",
        "POST /api/auth/signup",
        "GET /api/auth/me",
        "PATCH /api/auth/me",
        "POST /api/auth/me/avatar",
        "POST /api/auth/me/password",
      ],
      admin: [
        "GET /api/auth/users",
        "POST /api/auth/users",
        "PATCH /api/auth/users/:id/active",
        "POST /api/auth/reset-password",
        "GET /api/employees",
        "GET /api/employees/:employeeId/history",
        "PATCH /api/employees/:employeeId",
        "GET /api/employees/policy",
        "PATCH /api/employees/policy",
        "POST /api/employees/recompute-active",
      ],
      data: [
        "GET /api/months",
        "GET /api/months/:label/rows",
        "DELETE /api/months/:label",
        "GET /api/licenses",
        "POST /api/licenses",
        "DELETE /api/licenses/:key",
      ],
      uploadsAndSync: [
        "POST /api/upload",
        "GET /api/upload/files",
        "DELETE /api/upload/files/:fileName",
        "GET /api/sync/log",
        "GET /api/sync/header-aliases",
        "POST /api/sync/header-aliases",
        "GET /api/sync/unmapped-headers",
        "GET /api/sync/observed-headers",
        "POST /api/sync/reprocess-uploads",
      ],
      governance: ["GET /api/audit", "GET /api/approvals"],
    },
  });
});

app.get("/docs", (req, res) => {
  res.type("html").send(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Hospital HR Register API Docs</title>
    <style>
      body { margin: 0; background: #f6f9fc; color: #203040; font-family: "Segoe UI", Arial, sans-serif; }
      .wrap { max-width: 1160px; margin: 0 auto; padding: 24px; }
      .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
      h1 { margin: 0; font-size: 42px; line-height: 1; }
      .subtitle { margin-top: 8px; color: #4b6077; }
      .auth-box { border: 1px solid #cde0ef; background: #fff; border-radius: 10px; padding: 10px; min-width: 340px; }
      .label { font-size: 12px; color: #5a738e; margin-bottom: 6px; }
      input, textarea { width: 100%; box-sizing: border-box; border: 1px solid #c8d8e8; border-radius: 8px; padding: 8px 10px; font-family: Consolas, monospace; font-size: 12px; }
      textarea { min-height: 120px; resize: vertical; }
      .group { margin-top: 18px; border: 1px solid #dce7f2; border-radius: 10px; background: #fff; overflow: hidden; }
      .group-head { padding: 12px 14px; font-size: 24px; font-weight: 700; background: #f4f8fc; border-bottom: 1px solid #e2ecf6; }
      details.op { border-bottom: 1px solid #e8eef5; }
      details.op:last-child { border-bottom: 0; }
      summary { list-style: none; cursor: pointer; padding: 10px 12px; display: flex; align-items: center; gap: 8px; }
      summary::-webkit-details-marker { display: none; }
      .method { min-width: 56px; text-align: center; font-size: 12px; font-weight: 700; border-radius: 5px; padding: 2px 6px; color: #fff; }
      .GET { background: #4ea2f5; }
      .POST { background: #3cbf7a; }
      .PATCH { background: #f2a03d; }
      .DELETE { background: #e06d6d; }
      .path { font-family: Consolas, monospace; font-size: 13px; color: #21374a; flex: 1; }
      .desc { font-size: 12px; color: #6b8195; }
      .lock { color: #8092a4; font-size: 12px; }
      .chev { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border: 1px solid #cddbea; border-radius: 6px; color: #46627d; font-size: 13px; background: #fff; transition: transform 140ms ease, background-color 140ms ease; }
      details[open] summary .chev { transform: rotate(180deg); background: #f0f6fc; }
      .op-body { padding: 12px; background: #fbfdff; border-top: 1px solid #e8eef5; }
      .row { display: grid; gap: 10px; }
      .row-2 { grid-template-columns: 1fr; }
      .btn { border: 1px solid #2e8f58; background: #3cbf7a; color: #fff; border-radius: 8px; padding: 8px 12px; cursor: pointer; font-weight: 700; }
      .btn:hover { filter: brightness(0.95); }
      .meta { font-size: 12px; color: #5b7289; }
      .status { margin-top: 8px; font-size: 12px; color: #3b556e; }
      pre { margin: 10px 0 0; background: #0f2233; color: #d8ecff; border-radius: 8px; padding: 10px; white-space: pre-wrap; word-break: break-word; min-height: 100px; }
      @media (min-width: 920px) { .row-2 { grid-template-columns: 1fr 1fr; } }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="head">
        <div>
          <h1>Hospital HR Register API</h1>
          <div class="subtitle">Interactive endpoint explorer with per-API payload and execution.</div>
        </div>
        <div class="auth-box">
          <div class="label">Authorize: Bearer Token</div>
          <input id="token" placeholder="Paste JWT from login response" />
        </div>
      </div>

      <div id="root"></div>
    </div>

    <script>
      const endpoints = [
        { group: "Health", method: "GET", path: "/api/health", description: "Health check", payload: null },
        { group: "Health", method: "GET", path: "/api/events?token=<jwt>", description: "SSE stream", payload: null },

        { group: "Auth", method: "POST", path: "/api/auth/login", description: "Login", payload: { email: "admin@hospital.local", password: "Admin@123" } },
        { group: "Auth", method: "POST", path: "/api/auth/signup", description: "Signup", payload: { name: "Operator One", email: "operator1@hospital.local", password: "Operator@123" } },
        { group: "Auth", method: "GET", path: "/api/auth/me", description: "Current user", payload: null },
        { group: "Auth", method: "PATCH", path: "/api/auth/me", description: "Update profile", payload: { name: "Hospital Admin", title: "HR Lead", phone: "+91-9000000000" } },
        { group: "Auth", method: "POST", path: "/api/auth/me/password", description: "Change password", payload: { currentPassword: "Admin@123", newPassword: "Admin@456" } },

        { group: "Admin", method: "GET", path: "/api/auth/users", description: "List users", payload: null },
        { group: "Admin", method: "POST", path: "/api/auth/users", description: "Create user", payload: { email: "auditor1@hospital.local", name: "Auditor One", password: "Auditor@123", role: "auditor" } },
        { group: "Admin", method: "PATCH", path: "/api/auth/users/2/active", description: "Toggle active", payload: { active: false } },
        { group: "Admin", method: "POST", path: "/api/auth/reset-password", description: "Reset password", payload: { email: "operator1@hospital.local", newPassword: "NewPass@123" } },
        { group: "Admin", method: "GET", path: "/api/employees", description: "List employee master records", payload: null },
        { group: "Admin", method: "GET", path: "/api/employees/E1001/history", description: "Employee monthly timeline", payload: null },
        { group: "Admin", method: "PATCH", path: "/api/employees/E1001", description: "Update employee master fields", payload: { dept: "Nursing", active: true } },
        { group: "Admin", method: "GET", path: "/api/employees/policy", description: "Read inactivity policy", payload: null },
        { group: "Admin", method: "PATCH", path: "/api/employees/policy", description: "Update inactivity policy", payload: { monthsWindow: 2 } },
        { group: "Admin", method: "POST", path: "/api/employees/recompute-active", description: "Recompute employee active flags", payload: {} },

        { group: "Data", method: "GET", path: "/api/months", description: "List months", payload: null },
        { group: "Data", method: "GET", path: "/api/months/August%202026/rows", description: "Month rows", payload: null },
        { group: "Data", method: "DELETE", path: "/api/months/August%202026", description: "Delete month", payload: null },
        { group: "Data", method: "GET", path: "/api/licenses", description: "List licenses", payload: null },
        { group: "Data", method: "POST", path: "/api/licenses", description: "Create or update license", payload: { employeeId: "E1001", employeeName: "Asha", type: "BLS", issueDate: "2026-01-15", expiryDate: "2027-01-15" } },
        { group: "Data", method: "DELETE", path: "/api/licenses/E1001::BLS::2027-01-15", description: "Delete license", payload: null },

        { group: "Uploads", method: "GET", path: "/api/upload/files", description: "Uploaded files", payload: null },
        { group: "Sync", method: "GET", path: "/api/sync/log", description: "Sync log", payload: null },
        { group: "Sync", method: "POST", path: "/api/sync/reprocess-uploads", description: "Reprocess uploads", payload: {} },

        { group: "Mapping", method: "GET", path: "/api/sync/header-aliases", description: "List aliases", payload: null },
        { group: "Mapping", method: "POST", path: "/api/sync/header-aliases", description: "Create alias", payload: { alias: "Present Days", canonicalKey: "presentDays", kind: "month" } },
        { group: "Mapping", method: "GET", path: "/api/sync/unmapped-headers", description: "Unmapped headers", payload: null },
        { group: "Mapping", method: "GET", path: "/api/sync/observed-headers", description: "Observed headers", payload: null },

        { group: "Governance", method: "GET", path: "/api/audit", description: "Audit log", payload: null },
        { group: "Governance", method: "GET", path: "/api/approvals", description: "Approvals", payload: null },
      ];

      const root = document.getElementById("root");
      const tokenInput = document.getElementById("token");

      function grouped() {
        const map = new Map();
        for (const ep of endpoints) {
          if (!map.has(ep.group)) map.set(ep.group, []);
          map.get(ep.group).push(ep);
        }
        return map;
      }

      function pretty(v) {
        if (v === null || v === undefined) return "";
        return JSON.stringify(v, null, 2);
      }

      async function run(endpoint, pathInput, payloadInput, statusEl, responseEl) {
        const method = endpoint.method.toUpperCase();
        const path = pathInput.value.trim();
        if (!path.startsWith("/")) {
          statusEl.textContent = "Path must start with /";
          return;
        }

        const headers = {};
        const token = tokenInput.value.trim();
        if (token) headers.Authorization = "Bearer " + token;

        let body;
        if (method !== "GET" && method !== "DELETE") {
          const raw = payloadInput.value.trim();
          if (raw) {
            try {
              body = JSON.stringify(JSON.parse(raw));
              headers["Content-Type"] = "application/json";
            } catch (err) {
              statusEl.textContent = "Invalid JSON payload";
              responseEl.textContent = String(err && err.message ? err.message : err);
              return;
            }
          }
        }

        statusEl.textContent = "Executing...";
        responseEl.textContent = "";

        try {
          const res = await fetch(window.location.origin + path, { method, headers, body });
          const text = await res.text();
          let out = text;
          try { out = JSON.stringify(JSON.parse(text), null, 2); } catch {}
          statusEl.textContent = "HTTP " + res.status;
          responseEl.textContent = out || "(empty response)";

          if (method === "POST" && path === "/api/auth/login" && res.ok) {
            try {
              const json = JSON.parse(text);
              if (json && json.token) {
                tokenInput.value = json.token;
                statusEl.textContent += " | token captured";
              }
            } catch {}
          }
        } catch (err) {
          statusEl.textContent = "Request failed";
          responseEl.textContent = String(err && err.message ? err.message : err);
        }
      }

      function makeOperation(endpoint, idx) {
        const details = document.createElement("details");
        details.className = "op";

        const summary = document.createElement("summary");
        const method = document.createElement("span");
        method.className = "method " + endpoint.method;
        method.textContent = endpoint.method;

        const path = document.createElement("span");
        path.className = "path";
        path.textContent = endpoint.path;

        const desc = document.createElement("span");
        desc.className = "desc";
        desc.textContent = endpoint.description;

        const lock = document.createElement("span");
        lock.className = "lock";
        lock.textContent = endpoint.path.startsWith("/api/health") ? "public" : "locked";

        const chev = document.createElement("span");
        chev.className = "chev";
        chev.textContent = "▾";
        chev.title = "Expand";

        summary.appendChild(method);
        summary.appendChild(path);
        summary.appendChild(desc);
        summary.appendChild(lock);
        summary.appendChild(chev);
        details.appendChild(summary);

        const body = document.createElement("div");
        body.className = "op-body";

        const row = document.createElement("div");
        row.className = "row row-2";

        const left = document.createElement("div");
        const pathLabel = document.createElement("div");
        pathLabel.className = "label";
        pathLabel.textContent = "Path";
        const pathInput = document.createElement("input");
        pathInput.value = endpoint.path;
        left.appendChild(pathLabel);
        left.appendChild(pathInput);

        const right = document.createElement("div");
        const payloadLabel = document.createElement("div");
        payloadLabel.className = "label";
        payloadLabel.textContent = endpoint.method === "GET" || endpoint.method === "DELETE" ? "Payload not required" : "Sample payload";
        const payloadInput = document.createElement("textarea");
        payloadInput.value = pretty(endpoint.payload);
        if (endpoint.method === "GET" || endpoint.method === "DELETE") {
          payloadInput.disabled = true;
          payloadInput.placeholder = "No payload needed";
        }
        right.appendChild(payloadLabel);
        right.appendChild(payloadInput);

        row.appendChild(left);
        row.appendChild(right);

        const meta = document.createElement("div");
        meta.className = "meta";
        meta.textContent = "Tip: click execute to run this endpoint directly.";

        const btn = document.createElement("button");
        btn.className = "btn";
        btn.textContent = "Execute";

        const status = document.createElement("div");
        status.className = "status";
        status.textContent = "Ready";

        const response = document.createElement("pre");
        response.textContent = "Response appears here";

        btn.addEventListener("click", () => run(endpoint, pathInput, payloadInput, status, response));

        body.appendChild(row);
        body.appendChild(meta);
        body.appendChild(btn);
        body.appendChild(status);
        body.appendChild(response);
        details.appendChild(body);
        return details;
      }

      function render() {
        for (const [name, items] of grouped().entries()) {
          const group = document.createElement("section");
          group.className = "group";

          const head = document.createElement("div");
          head.className = "group-head";
          head.textContent = name;
          group.appendChild(head);

          items.forEach((ep, idx) => group.appendChild(makeOperation(ep, idx)));
          root.appendChild(group);
        }
      }

      render();
    </script>
  </body>
</html>`);
});

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.get("/api/events", sseHandler); // live updates (SSE)
app.use("/api/auth", authRouter);
app.use("/api/employees", employeesRouter);
app.use("/api/audit", auditRouter);
app.use("/api/approvals", approvalsRouter);
app.use("/api/months", monthsRouter);
app.use("/api/licenses", licensesRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/sync", syncRouter);

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const distCandidates = [
  path.resolve(moduleDir, "../../dist"),
  path.resolve(process.cwd(), "../dist"),
  path.resolve(process.cwd(), "dist"),
];
const frontendDist = distCandidates.find((p) => fs.existsSync(path.join(p, "index.html"))) || null;

if (frontendDist) {
  app.use(express.static(frontendDist));
  app.get("*", (req, res, next) => {
    if (
      req.path.startsWith("/api/") ||
      req.path === "/docs" ||
      req.path === "/docs.json" ||
      req.path.startsWith("/uploads/")
    ) {
      return next();
    }
    return res.sendFile(path.join(frontendDist, "index.html"));
  });
}

const PORT = process.env.PORT || 4000;

async function main() {
  await ensureSchema();
  await ensureDefaultAdmin();

  const dirs = (process.env.WATCH_DIRS || "./watched-files")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
  const glob = process.env.WATCH_GLOB || "**/*.{xlsx,xls,xlsm}";
  startWatcher(dirs, glob);

  app.listen(PORT, () => {
    console.log(`[server] Hospital HR Register API listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  if (err?.code === "28P01") {
    console.error("[server] fatal startup error: Postgres authentication failed (code 28P01).");
    console.error("[server] Check DATABASE_URL in server/.env. The user/password in the URL must match your local Postgres credentials.");
    console.error("[server] Example: DATABASE_URL=postgres://postgres:<your_password>@localhost:5432/hospital_hr_register");
  } else {
    console.error("[server] fatal startup error:", err);
  }
  process.exit(1);
});
