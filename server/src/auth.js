import crypto from "node:crypto";
import { pool } from "./db.js";

const SECRET = process.env.JWT_SECRET || "dev-insecure-change-me";
export const ROLES = {
  ADMIN: "hr_admin",
  OPERATOR: "payroll_operator",
  AUDITOR: "auditor",
};

function b64url(input) {
  return Buffer.from(input).toString("base64url");
}

function signRaw(data) {
  return crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
}

export function signToken(payload, expiresInSec = 60 * 60) {
  const header = { alg: "HS256", typ: "JWT" };
  const body = {
    ...payload,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + expiresInSec,
  };
  const encoded = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(body))}`;
  return `${encoded}.${signRaw(encoded)}`;
}

export function verifyToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const [h, p, s] = parts;
  const encoded = `${h}.${p}`;
  const expected = signRaw(encoded);
  if (!crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected))) throw new Error("Invalid signature");
  const payload = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) throw new Error("Token expired");
  return payload;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, original] = String(stored || "").split(":");
  if (!salt || !original) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(original));
}

export async function ensureDefaultAdmin() {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS c FROM users");
  if ((rows[0]?.c || 0) > 0) return;

  const email = (process.env.ADMIN_EMAIL || "admin@hospital.local").toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "Admin@123";
  const name = process.env.ADMIN_NAME || "HR Admin";

  await pool.query(
    `INSERT INTO users (email, name, password_hash, role, active)
     VALUES ($1,$2,$3,$4,true)`,
    [email, name, hashPassword(password), ROLES.ADMIN]
  );

  console.log(`[auth] seeded default admin: ${email}`);
}

export function authRequired(req, res, next) {
  const auth = String(req.headers.authorization || "");
  if (!auth.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
  const token = auth.slice(7).trim();
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Forbidden" });
    next();
  };
}
