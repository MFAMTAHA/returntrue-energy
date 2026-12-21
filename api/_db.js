const { Pool } = require("pg");
const crypto = require("crypto");

let pool = null;

function getPool() {
  if (!process.env.DATABASE_URL) {
    const err = new Error("DATABASE_URL is not configured");
    err.code = "DB_NOT_CONFIGURED";
    throw err;
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)
        ? false
        : { rejectUnauthorized: false },
      max: 3,
    });
  }
  return pool;
}

function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest();
}

function keyMatches(provided, storedHashHex) {
  if (!provided || !storedHashHex) return false;
  const a = sha256(provided);
  let b;
  try {
    b = Buffer.from(String(storedHashHex), "hex");
  } catch (e) {
    return false;
  }
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function adminOk(req) {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) return false;
  const provided = req.headers["x-admin-key"];
  if (!provided) return false;
  const a = sha256(provided);
  const b = sha256(expected);
  return crypto.timingSafeEqual(a, b);
}

function sendJson(res, status, body) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.statusCode = status;
  res.end(JSON.stringify(body));
}

function sendDbError(res, err) {
  sendJson(res, 502, {
    ok: false,
    error: err && err.code === "DB_NOT_CONFIGURED" ? "db_not_configured" : "db_unavailable",
    message: String((err && err.message) || err),
    fetchedAt: new Date().toISOString(),
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

module.exports = { getPool, sha256, keyMatches, adminOk, sendJson, sendDbError, readJsonBody };
