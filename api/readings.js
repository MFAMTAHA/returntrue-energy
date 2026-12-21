const { getPool, keyMatches, sendJson, sendDbError, readJsonBody } = require("./_db");

function numOrNull(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

module.exports = async (req, res) => {
  try {
    const pool = getPool();
    if (req.method === "POST") {
      const body = await readJsonBody(req);
      const deviceId = body.deviceId || body.device_id;
      const rawValue = Number(body.value);
      if (!deviceId || !Number.isFinite(rawValue)) {
        sendJson(res, 400, { ok: false, error: "invalid_reading", message: "deviceId and numeric value are required" });
        return;
      }
      const { rows } = await pool.query(
        "select id, api_key_hash, multiplier, min_value, max_value from sensor_devices where id = $1",
        [deviceId]
      );
      const device = rows[0];
      if (!device || !keyMatches(req.headers["x-device-key"], device.api_key_hash)) {
        sendJson(res, 401, { ok: false, error: "unauthorized", message: "x-device-key header is missing or wrong" });
        return;
      }
      const value = rawValue * (Number(device.multiplier) || 1);
      const recordedAt = body.timestamp ? new Date(body.timestamp) : new Date();
      if (Number.isNaN(recordedAt.getTime())) {
        sendJson(res, 400, { ok: false, error: "invalid_timestamp", message: "timestamp is not a valid date" });
        return;
      }
      const battery = numOrNull(body.battery);
      const signal = numOrNull(body.signal);
      const dup = await pool.query(
        `select id, device_id, value, battery, signal, recorded_at
           from sensor_readings
          where device_id = $1 and value = $2
            and battery is not distinct from $3
            and signal is not distinct from $4
            and recorded_at between $5::timestamptz - interval '5 seconds'
                                and $5::timestamptz + interval '5 seconds'
          order by recorded_at desc limit 1`,
        [deviceId, value, battery, signal, recordedAt.toISOString()]);
      const alert =
        (device.min_value !== null && value < Number(device.min_value)) ||
        (device.max_value !== null && value > Number(device.max_value));
      if (dup.rows[0]) {
        sendJson(res, 200, { ok: true, duplicate: true, reading: dup.rows[0], alert });
        return;
      }
      const inserted = await pool.query(
        `insert into sensor_readings (device_id, value, battery, signal, recorded_at)
         values ($1,$2,$3,$4,$5)
         returning id, device_id, value, battery, signal, recorded_at`,
        [deviceId, value, battery, signal, recordedAt.toISOString()]
      );
      sendJson(res, 201, { ok: true, reading: inserted.rows[0], alert });
      return;
    }
    if (req.method === "GET") {
      const url = new URL(req.url, "http://localhost");
      const deviceId = url.searchParams.get("deviceId") || url.searchParams.get("device_id");
      if (deviceId) {
        const { rows } = await pool.query(
          `select id, device_id, value, battery, signal, recorded_at
             from sensor_readings where device_id = $1
             order by recorded_at desc, id desc limit 24`,
          [deviceId]
        );
        sendJson(res, 200, { ok: true, deviceId, readings: rows.reverse() });
        return;
      }
      const { rows } = await pool.query(
        `select distinct on (r.device_id)
                r.id, r.device_id, r.value, r.battery, r.signal, r.recorded_at,
                d.name, d.type, d.facility, d.branch, d.serial, d.connection,
                d.interval_min, d.min_value, d.max_value, d.unit, d.asset_id
           from sensor_readings r join sensor_devices d on d.id = r.device_id
          order by r.device_id, r.recorded_at desc, r.id desc`
      );
      const devices = await pool.query(
        `select id, name, type, facility, branch, serial, connection,
                interval_min, min_value, max_value, multiplier, unit, asset_id, created_at
           from sensor_devices order by created_at asc`
      );
      const seenDevice = new Set();
      const uniqueDevices = devices.rows.filter(d => {
        const key = d.serial ? "serial:" + String(d.serial).trim().toUpperCase() : "id:" + d.id;
        if (seenDevice.has(key)) return false;
        seenDevice.add(key);
        return true;
      });
      sendJson(res, 200, { ok: true, readings: rows, devices: uniqueDevices });
      return;
    }
    sendJson(res, 405, { ok: false, error: "method_not_allowed" });
  } catch (err) {
    sendDbError(res, err);
  }
};
