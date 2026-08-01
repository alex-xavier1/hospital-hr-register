import { Router } from "express";
import { pool } from "../db.js";
import { authRequired, hashPassword, requireRole, ROLES, signToken, verifyPassword } from "../auth.js";
import { logAudit } from "../audit.js";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";

export const authRouter = Router();

const avatarDir = path.resolve(process.env.UPLOAD_DIR || "./uploads", "avatars");
fs.mkdirSync(avatarDir, { recursive: true });
const avatarUpload = multer({ dest: avatarDir });

const allowSelfSignup = String(process.env.ALLOW_SELF_SIGNUP || "true").toLowerCase() !== "false";

authRouter.post("/login", async (req, res) => {
  const email = String(req.body?.email || "").toLowerCase().trim();
  const password = String(req.body?.password || "");
  if (!email || !password) return res.status(400).json({ error: "Email and password required" });

  const { rows } = await pool.query(
    `SELECT id, email, name, password_hash, role, active, title, phone, avatar_url, preferences FROM users WHERE email = $1`,
    [email]
  );
  const user = rows[0];
  if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = signToken({ userId: user.id, email: user.email, name: user.name, role: user.role });
  await logAudit({ req: { ...req, user: { userId: user.id, email: user.email, role: user.role } }, action: "auth.login", entity: "user", entityId: String(user.id) });
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      title: user.title || "",
      phone: user.phone || "",
      avatarUrl: user.avatar_url || "",
      preferences: user.preferences || {},
    },
  });
});

authRouter.post("/signup", async (req, res) => {
  if (!allowSelfSignup) return res.status(403).json({ error: "Self signup is disabled" });

  const email = String(req.body?.email || "").toLowerCase().trim();
  const name = String(req.body?.name || "").trim();
  const password = String(req.body?.password || "");

  if (!email || !name || !password) {
    return res.status(400).json({ error: "email, name, password required" });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: "password must be at least 8 characters" });
  }

  const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [email]);
  if (existing.rows[0]) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const { rows } = await pool.query(
    `INSERT INTO users (email, name, password_hash, role, active)
     VALUES ($1,$2,$3,$4,true)
     RETURNING id, email, name, role, title, phone, avatar_url, preferences`,
    [email, name, hashPassword(password), ROLES.OPERATOR]
  );

  const user = rows[0];
  const token = signToken({ userId: user.id, email: user.email, name: user.name, role: user.role });
  await logAudit({ req: { ...req, user: { userId: user.id, email: user.email, role: user.role } }, action: "auth.signup", entity: "user", entityId: String(user.id) });

  res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      title: user.title || "",
      phone: user.phone || "",
      avatarUrl: user.avatar_url || "",
      preferences: user.preferences || {},
    },
  });
});

authRouter.get("/me", authRequired, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, email, name, role, title, phone, avatar_url, preferences FROM users WHERE id = $1`,
    [req.user.userId]
  );
  const user = rows[0];
  if (!user) return res.status(404).json({ error: "User not found" });

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      title: user.title || "",
      phone: user.phone || "",
      avatarUrl: user.avatar_url || "",
      preferences: user.preferences || {},
    },
  });
});

// PATCH /api/auth/me
// body: { name?: string, title?: string, phone?: string, preferences?: object }
authRouter.patch("/me", authRequired, async (req, res) => {
  const name = req.body?.name === undefined ? undefined : String(req.body.name || "").trim();
  const title = req.body?.title === undefined ? undefined : String(req.body.title || "").trim();
  const phone = req.body?.phone === undefined ? undefined : String(req.body.phone || "").trim();
  const preferences = req.body?.preferences;

  if (name !== undefined && !name) {
    return res.status(400).json({ error: "name cannot be empty" });
  }
  if (preferences !== undefined && (typeof preferences !== "object" || Array.isArray(preferences) || preferences === null)) {
    return res.status(400).json({ error: "preferences must be an object" });
  }

  const { rows } = await pool.query(
    `UPDATE users
     SET name = COALESCE($2, name),
         title = COALESCE($3, title),
         phone = COALESCE($4, phone),
         preferences = COALESCE($5::jsonb, preferences),
         updated_at = now()
     WHERE id = $1
     RETURNING id, email, name, role, title, phone, avatar_url, preferences, updated_at`,
    [
      req.user.userId,
      name === undefined ? null : name,
      title === undefined ? null : title,
      phone === undefined ? null : phone,
      preferences === undefined ? null : JSON.stringify(preferences),
    ]
  );

  await logAudit({ req, action: "user.profile.update", entity: "user", entityId: String(req.user.userId) });
  res.json({
    ok: true,
    user: {
      id: rows[0].id,
      email: rows[0].email,
      name: rows[0].name,
      role: rows[0].role,
      title: rows[0].title || "",
      phone: rows[0].phone || "",
      avatarUrl: rows[0].avatar_url || "",
      preferences: rows[0].preferences || {},
    },
  });
});

// POST /api/auth/me/avatar
// multipart/form-data with field "avatar"
authRouter.post("/me/avatar", authRequired, avatarUpload.single("avatar"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "avatar file is required" });
  const ext = path.extname(req.file.originalname || "").toLowerCase();
  if (![".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: "Only jpg, jpeg, png, webp are allowed" });
  }

  const safeName = `user-${req.user.userId}-${Date.now()}${ext || ".png"}`;
  const target = path.resolve(avatarDir, safeName);
  fs.renameSync(req.file.path, target);
  const avatarUrl = `/uploads/avatars/${safeName}`;

  const { rows } = await pool.query(
    `UPDATE users
     SET avatar_url = $2,
         updated_at = now()
     WHERE id = $1
     RETURNING id, email, name, role, title, phone, avatar_url, preferences`,
    [req.user.userId, avatarUrl]
  );

  await logAudit({ req, action: "user.avatar.update", entity: "user", entityId: String(req.user.userId), filePath: target });
  res.json({
    ok: true,
    user: {
      id: rows[0].id,
      email: rows[0].email,
      name: rows[0].name,
      role: rows[0].role,
      title: rows[0].title || "",
      phone: rows[0].phone || "",
      avatarUrl: rows[0].avatar_url || "",
      preferences: rows[0].preferences || {},
    },
  });
});

// POST /api/auth/me/password
// body: { currentPassword: string, newPassword: string }
authRouter.post("/me/password", authRequired, async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "currentPassword and newPassword required" });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: "newPassword must be at least 8 characters" });
  }

  const { rows } = await pool.query(`SELECT id, password_hash FROM users WHERE id = $1`, [req.user.userId]);
  const user = rows[0];
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: "Current password is incorrect" });
  }

  await pool.query(
    `UPDATE users
     SET password_hash = $2,
         updated_at = now()
     WHERE id = $1`,
    [req.user.userId, hashPassword(newPassword)]
  );

  await logAudit({ req, action: "user.password.change", entity: "user", entityId: String(req.user.userId) });
  res.json({ ok: true });
});

authRouter.get("/users", authRequired, requireRole(ROLES.ADMIN), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, email, name, role, active, title, phone, avatar_url, created_at, updated_at FROM users ORDER BY created_at ASC`
  );
  res.json(rows);
});

authRouter.post("/users", authRequired, requireRole(ROLES.ADMIN), async (req, res) => {
  const email = String(req.body?.email || "").toLowerCase().trim();
  const name = String(req.body?.name || "").trim();
  const password = String(req.body?.password || "");
  const role = String(req.body?.role || "").trim();

  if (!email || !name || !password || !role) {
    return res.status(400).json({ error: "email, name, password, role required" });
  }
  if (!Object.values(ROLES).includes(role)) {
    return res.status(400).json({ error: `role must be one of ${Object.values(ROLES).join(", ")}` });
  }

  const { rows } = await pool.query(
    `INSERT INTO users (email, name, password_hash, role, active)
     VALUES ($1,$2,$3,$4,true)
     RETURNING id, email, name, role, active, title, phone, avatar_url, created_at`,
    [email, name, hashPassword(password), role]
  );

  await logAudit({ req, action: "user.create", entity: "user", entityId: String(rows[0].id), details: { email, role } });
  res.status(201).json(rows[0]);
});

// PATCH /api/auth/users/:id/active
// body: { active: boolean }
authRouter.patch("/users/:id/active", authRequired, requireRole(ROLES.ADMIN), async (req, res) => {
  const id = Number(req.params.id);
  const active = req.body?.active;

  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).json({ error: "invalid user id" });
  }
  if (typeof active !== "boolean") {
    return res.status(400).json({ error: "active boolean is required" });
  }

  if (!active && Number(req.user.userId) === id) {
    return res.status(400).json({ error: "You cannot deactivate your own account" });
  }

  if (!active) {
    const existing = await pool.query(`SELECT role FROM users WHERE id = $1`, [id]);
    const targetRole = existing.rows[0]?.role;
    if (!targetRole) {
      return res.status(404).json({ error: "User not found" });
    }
    if (targetRole === ROLES.ADMIN) {
      return res.status(400).json({ error: "Admin accounts cannot be deactivated" });
    }
  }

  const result = await pool.query(
    `UPDATE users
     SET active = $2,
         updated_at = now()
     WHERE id = $1
     RETURNING id, email, name, role, active, created_at, updated_at`,
    [id, active]
  );

  if (!result.rows[0]) return res.status(404).json({ error: "User not found" });

  await logAudit({
    req,
    action: active ? "user.activate" : "user.deactivate",
    entity: "user",
    entityId: String(result.rows[0].id),
    details: { email: result.rows[0].email, active },
  });

  res.json({ ok: true, user: result.rows[0] });
});

// POST /api/auth/reset-password
// body: { email: string, newPassword: string }
authRouter.post("/reset-password", authRequired, requireRole(ROLES.ADMIN), async (req, res) => {
  const email = String(req.body?.email || "").toLowerCase().trim();
  const newPassword = String(req.body?.newPassword || "");

  if (!email || !newPassword) {
    return res.status(400).json({ error: "email and newPassword required" });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: "newPassword must be at least 8 characters" });
  }

  const result = await pool.query(
    `UPDATE users
     SET password_hash = $2,
         active = true,
         updated_at = now()
     WHERE email = $1
     RETURNING id, email, name, role, active, updated_at`,
    [email, hashPassword(newPassword)]
  );

  if (!result.rows[0]) return res.status(404).json({ error: "User not found" });

  await logAudit({
    req,
    action: "user.password.reset",
    entity: "user",
    entityId: String(result.rows[0].id),
    details: { email: result.rows[0].email },
  });

  res.json({ ok: true, user: result.rows[0] });
});
