const crypto = require("crypto");
const { getPool, sha256, adminOk, sendJson, sendDbError, readJsonBody } = require("./_db");

const CONNECTIONS = ["http", "mqtt", "modbus_gateway", "manual"];
const TYPES = ["meter", "tank", "temp", "diesel", "gps"];

function numOrNull(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

module.exports = async (req, res) => {
  if (!adminOk(req)) {
    sendJson(res, 401, { ok: false, error: "unauthorized", message: "x-admin-key header is missing or wrong" });
    return;
  }
  try {
    const pool = getPool();
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const type = String(body.type || "").trim();
      if (!name || !TYPES.includes(type)) {
        sendJson(res, 400, { ok: false, error: "invalid_device", message: "name and a valid type are required" });
        return;
      }
      const connection = CONNECTIONS.includes(body.connection) ? body.connection : "http";
      const intervalMin = Math.max(1, Math.round(Number(body.interval_min) || 5));
      const multiplier = Number(body.multiplier) || 1;
      const serial = body.serial ? String(body.serial).trim() : "";
      if (serial) {
        const existing = await pool.query(
          "select id, name, type, facility, branch, serial, connection, interval_min, min_value, max_value, multiplier, unit, asset_id, created_at from sensor_devices where lower(serial) = lower($1) order by created_at asc limit 1",
          [serial]);
        if (existing.rows[0]) {
          sendJson(res, 409, { ok: false, error: "duplicate_device", duplicate: true, device: existing.rows[0], deviceId: existing.rows[0].id });
          return;
        }
      }
      const apiKey = crypto.randomBytes(32).toString("hex");
      const { rows } = await pool.query(
        `insert into sensor_devices
           (name, type, facility, branch, serial, connection, api_key_hash,
            interval_min, min_value, max_value, multiplier, unit, asset_id)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         returning id, name, type, facility, branch, serial, connection,
                   interval_min, min_value, max_value, multiplier, unit, asset_id, created_at`,
        [
          name, type,
          body.facility ? String(body.facility) : null,
          body.branch ? String(body.branch) : null,
          serial || null,
          connection,
          sha256(apiKey).toString("hex"),
          intervalMin,
          numOrNull(body.min_value),
          numOrNull(body.max_value),
          multiplier,
          body.unit ? String(body.unit) : null,
          body.asset_id ? String(body.asset_id) : null,
        ]
      );
      sendJson(res, 201, { ok: true, device: rows[0], deviceId: rows[0].id, apiKey });
      return;
    }
    if (req.method === "DELETE") {
      const url = new URL(req.url, "http://localhost");
      let id = url.searchParams.get("id") || url.searchParams.get("deviceId");
      if (!id) {
        const body = await readJsonBody(req).catch(() => ({}));
        id = body.id || body.deviceId;
      }
      if (!id) {
        sendJson(res, 400, { ok: false, error: "missing_id", message: "device id is required" });
        return;
      }
      const { rowCount } = await pool.query("delete from sensor_devices where id = $1", [id]);
      if (!rowCount) {
        sendJson(res, 404, { ok: false, error: "not_found", message: "device not found" });
        return;
      }
      sendJson(res, 200, { ok: true, deleted: id });
      return;
    }
    if (req.method === "GET") {
      const { rows } = await pool.query(
        `select id, name, type, facility, branch, serial, connection,
                interval_min, min_value, max_value, multiplier, unit, asset_id, created_at
           from sensor_devices order by created_at asc`
      );
      sendJson(res, 200, { ok: true, devices: rows });
      return;
    }
    sendJson(res, 405, { ok: false, error: "method_not_allowed" });
  } catch (err) {
    sendDbError(res, err);
  }
};
