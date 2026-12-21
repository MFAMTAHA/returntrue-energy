const crypto = require("crypto");
const { sendJson, sendDbError, readJsonBody } = require("./_db");

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function b64url(buf) {
  return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64url(s) {
  return Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64");
}
function signToken(payload, secret, now) {
  const body = { ...payload, exp: (now || Date.now()) + TOKEN_TTL_MS };
  const head = b64url(JSON.stringify(body));
  const sig = crypto.createHmac("sha256", secret).update(head).digest();
  return head + "." + b64url(sig);
}
function verifyToken(token, secret, now) {
  if (!token || !secret) return null;
  const parts = String(token).split(".");
  if (parts.length !== 2) return null;
  const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest();
  let given;
  try { given = unb64url(parts[1]); } catch (e) { return null; }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  let payload;
  try { payload = JSON.parse(unb64url(parts[0]).toString("utf8")); } catch (e) { return null; }
  if (!payload || !payload.employee_id || !payload.owner_id) return null;
  if (!payload.exp || payload.exp <= (now || Date.now())) return null;
  return payload;
}
function secretOk() {
  return Boolean(process.env.ADMIN_API_KEY);
}
function passMatches(provided, stored) {
  if (!provided || !stored) return false;
  const a = crypto.createHash("sha256").update(String(provided)).digest();
  const b = crypto.createHash("sha256").update(String(stored)).digest();
  return crypto.timingSafeEqual(a, b);
}
function publicEmployee(e) {
  if (!e) return null;
  const { password, ...rest } = e;
  return rest;
}
const EMP_PAGE_OPTIONS = ["tasks", "overview", "prices", "alerts", "assets", "branches", "reports", "predictions"];
const TYPE_PAGES = {
  maintenance: ["tasks", "alerts", "assets", "predictions"],
  electrician: ["tasks", "alerts", "assets", "predictions"],
  diesel: ["tasks", "alerts", "assets", "predictions"],
  fleet: ["tasks", "assets", "prices", "alerts"],
  supervisor: ["tasks", "overview", "branches", "alerts", "reports"],
  other: ["tasks", "overview"],
};
function empPages(emp) {
  const list = Array.isArray(emp && emp.pages)
    ? emp.pages.filter(p => EMP_PAGE_OPTIONS.includes(p))
    : [...(TYPE_PAGES[emp && emp.type] || TYPE_PAGES.other)];
  return ["tasks", ...[...new Set(list)].filter(p => p !== "tasks")];
}
async function loadOwnerData(pool, emp) {
  const ownerId = emp.owner_id;
  const one = async (sql, params) => (await pool.query(sql, params)).rows;
  let [profile, branches, employees, tasks, devices, readings, alerts, monitored] = await Promise.all([
    one("select * from profiles where id = $1", [ownerId]),
    one("select * from branches where owner_id = $1 order by created_at asc", [ownerId]),
    one("select * from employees where owner_id = $1 order by created_at asc", [ownerId]),
    one("select * from tasks where owner_id = $1 order by created_at asc", [ownerId]),
    one("select * from devices where owner_id = $1 order by created_at asc", [ownerId]),
    one("select * from readings where owner_id = $1 order by recorded_on asc", [ownerId]),
    one("select * from alerts where owner_id = $1 order by created_at asc", [ownerId]),
    one("select * from monitored where owner_id = $1 order by created_at asc", [ownerId]),
  ]);
  try {
    const norm = (v) => String(v == null ? "" : typeof v === "object" ? (v.ar || v.en || "") : v)
      .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase()
      .replace(/\d+(?:\.\d+)?\s*%/g, "#").replace(/\d+(?:\.\d+)?/g, "#")
      .replace(/[^\p{L}\p{N}#]+/gu, " ").replace(/\s+/g, " ").trim();
    const kindOf = (r) => {
      const src = String(r.source_key || "");
      if (src.startsWith("tanklow:")) return "tanklow";
      if (src.startsWith("battery:")) return "battery";
      if (src.startsWith("offline:")) return "offline";
      if (src.startsWith("range:")) return "range";
      if (src.startsWith("spike:")) return "spike";
      const t = norm(r.title);
      if (/مستوي|نزل ل|قرب يخلص|level dropped|running low/.test(t)) return "tanklow";
      if (/بطاريه|battery low/.test(t)) return "battery";
      if (/منقطع|disconnected|offline/.test(t)) return "offline";
      if (/خارج الحدود|out of range/.test(t)) return "range";
      if (/اعلي من متوسطه|above its average/.test(t)) return "spike";
      return "";
    };
    const timeOf = (r) => new Date(r.updated_at || r.resolved_at || r.created_at || 0).getTime() || 0;
    const unionDedupe = (rows, keysOf, scoreOf) => {
      const parent = rows.map((_, i) => i);
      const find = (i) => parent[i] === i ? i : (parent[i] = find(parent[i]));
      const seen = new Map();
      rows.forEach((r, i) => keysOf(r).filter(Boolean).forEach((key) => {
        if (seen.has(key)) parent[find(i)] = find(seen.get(key));
        else seen.set(key, i);
      }));
      const groups = new Map();
      rows.forEach((r, i) => {
        const root = find(i);
        if (!groups.has(root)) groups.set(root, []);
        groups.get(root).push(r);
      });
      return [...groups.values()].filter((g) => g.length > 1).map((group) => {
        const keep = group.slice().sort((a, b) => scoreOf(b) - scoreOf(a) || timeOf(b) - timeOf(a))[0];
        return { keep, remove: group.filter((r) => r !== keep) };
      });
    };
    const alertKeys = (r) => {
      const src = String(r.source_key || "");
      const kind = kindOf(r);
      return [
        src ? "src:" + (src.startsWith("range:") ? src.split(":").slice(0, 3).join(":") : src) : "",
        kind && r.device_id ? "dev:" + kind + ":" + r.device_id : "",
        kind ? "kindtitle:" + kind + ":" + norm(r.title) : "title:" + norm(r.title),
      ];
    };
    for (const g of unionDedupe(alerts, alertKeys, (r) =>
        timeOf(r) + (r.employee_id ? 500 : 0) + (r.source_key ? 250 : 0))) {
      const ids = g.remove.map((r) => r.id);
      await pool.query(
        "update tasks set alert_id = $3 where owner_id = $1 and alert_id = any($2::uuid[])",
        [ownerId, ids, g.keep.id]);
      tasks = tasks.map((r) => ids.includes(r.alert_id) ? { ...r, alert_id: g.keep.id } : r);
      await pool.query("delete from alerts where owner_id = $1 and id = any($2::uuid[])",
        [ownerId, ids]);
      alerts = alerts.filter((r) => !ids.includes(r.id));
    }
    const alertById = new Map(alerts.map((a) => [a.id, a]));
    const taskKeys = (r) => {
      const alert = r.alert_id ? alertById.get(r.alert_id) : null;
      const title = alert ? alert.title : r.title;
      const kind = kindOf(alert || r);
      if (kind) return ["kindtitle:" + kind + ":" + norm(title),
        r.alert_id ? "alert:" + r.alert_id : ""];
      if (r.alert_id) return ["alert:" + r.alert_id];
      return ["manual:" + (r.employee_id || "") + ":" + norm(r.title) + ":" +
        norm(r.description) + ":" + (r.priority || "") + ":" + (r.due_date || "")];
    };
    const openTasks = tasks.filter((r) => r.status !== "done");
    for (const g of unionDedupe(openTasks, taskKeys, (r) =>
        (r.alert_id ? 10000000000000 : 0) + timeOf(r))) {
      const ids = g.remove.map((r) => r.id);
      await pool.query("delete from tasks where owner_id = $1 and id = any($2::uuid[])",
        [ownerId, ids]);
      tasks = tasks.filter((r) => !ids.includes(r.id));
    }
  } catch (e) { }
  return {
    profile: profile[0] || null,
    branches,
    employees: employees.map(publicEmployee),
    tasks: tasks.filter(tk => tk.employee_id === emp.id),
    devices, readings,
    alerts: empPages(emp).includes("alerts") ? alerts.filter(x => x.employee_id === emp.id) : [],
    monitored,
  };
}
async function sessionPayload(pool, emp) {
  const account = await loadOwnerData(pool, emp);
  return { employee: publicEmployee(emp), account };
}
function bearer(req) {
  const h = req.headers.authorization || req.headers.Authorization || "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}
async function authEmployee(pool, req) {
  const payload = verifyToken(bearer(req), process.env.ADMIN_API_KEY);
  if (!payload) return null;
  const { rows } = await pool.query("select * from employees where id = $1", [payload.employee_id]);
  const emp = rows[0];
  if (!emp || emp.active === false || emp.owner_id !== payload.owner_id) return null;
  return emp;
}

async function handleLogin(pool, req, res) {
  try {
    if (!secretOk()) { sendJson(res, 502, { ok: false, error: "not_configured" }); return; }
    if (req.method === "GET") {
      const emp = await authEmployee(pool, req);
      if (!emp) { sendJson(res, 401, { ok: false, error: "invalid_session" }); return; }
      sendJson(res, 200, { ok: true, ...(await sessionPayload(pool, emp)) });
      return;
    }
    if (req.method !== "POST") { sendJson(res, 405, { ok: false, error: "method_not_allowed" }); return; }
    const body = await readJsonBody(req);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    if (!username || !password) { sendJson(res, 401, { ok: false, error: "invalid_credentials" }); return; }
    const { rows } = await pool.query(
      "select * from employees where lower(username) = lower($1)", [username]);
    const emp = rows.find(e => e.active !== false && passMatches(password, e.password));
    if (!emp) { sendJson(res, 401, { ok: false, error: "invalid_credentials" }); return; }
    const token = signToken(
      { employee_id: emp.id, owner_id: emp.owner_id }, process.env.ADMIN_API_KEY);
    sendJson(res, 200, { ok: true, token, ...(await sessionPayload(pool, emp)) });
  } catch (err) {
    sendDbError(res, err);
  }
}

async function handleAction(pool, req, res) {
  try {
    if (!secretOk()) { sendJson(res, 502, { ok: false, error: "not_configured" }); return; }
    if (req.method !== "POST") { sendJson(res, 405, { ok: false, error: "method_not_allowed" }); return; }
    const emp = await authEmployee(pool, req);
    if (!emp) { sendJson(res, 401, { ok: false, error: "invalid_session" }); return; }
    const body = await readJsonBody(req);
    if (body.action === "complete-task") {
      const note = String(body.note || "").trim().slice(0, 500);
      if (!body.taskId || !note) { sendJson(res, 400, { ok: false, error: "invalid_action" }); return; }
      let rows;
      try {
        ({ rows } = await pool.query(
          "update tasks set status = 'done', completion_note = $1, completed_at = now(), completed_by = $5, manager_seen_at = null, updated_at = now() where id = $2 and employee_id = $3 and owner_id = $4 and status <> 'done' returning *",
          [note, body.taskId, emp.id, emp.owner_id, emp.id]));
      } catch (e) {
        ({ rows } = await pool.query(
          "update tasks set status = 'done', completion_note = $1, completed_at = now(), updated_at = now() where id = $2 and employee_id = $3 and owner_id = $4 and status <> 'done' returning *",
          [note, body.taskId, emp.id, emp.owner_id]));
      }
      if (!rows[0]) { sendJson(res, 403, { ok: false, error: "not_your_task" }); return; }
      const task = rows[0];
      let alert = null;
      try {
        const upd = task.alert_id
          ? await pool.query(
            "update alerts set status = 'resolved', resolved_by = $3, resolved_at = now(), manager_seen_at = null where id = $1 and owner_id = $2 and status <> 'resolved' returning *",
            [task.alert_id, emp.owner_id, emp.id])
          : await pool.query(
            "update alerts set status = 'resolved', resolved_by = $3, resolved_at = now(), manager_seen_at = null where owner_id = $1 and employee_id = $2 and status = 'assigned' and title = $4 returning *",
            [emp.owner_id, emp.id, emp.id, task.title]);
        alert = upd.rows[0] || null;
      } catch (e) {
        try {
          const upd = task.alert_id
            ? await pool.query(
              "update alerts set status = 'resolved' where id = $1 and owner_id = $2 and status <> 'resolved' returning *",
              [task.alert_id, emp.owner_id])
            : await pool.query(
              "update alerts set status = 'resolved' where owner_id = $1 and employee_id = $2 and status = 'assigned' and title = $3 returning *",
              [emp.owner_id, emp.id, task.title]);
          alert = upd.rows[0] || null;
        } catch (e2) { alert = null; }
      }
      sendJson(res, 200, { ok: true, task, alert });
      return;
    }
    if (body.action === "resolve-alert") {
      if (!empPages(emp).includes("alerts")) { sendJson(res, 403, { ok: false, error: "not_your_alert" }); return; }
      if (!body.alertId) { sendJson(res, 400, { ok: false, error: "invalid_action" }); return; }
      let rows;
      try {
        ({ rows } = await pool.query(
          "update alerts set status = 'resolved', resolved_by = $4, resolved_at = now(), manager_seen_at = null where id = $1 and employee_id = $2 and owner_id = $3 and status <> 'resolved' returning *",
          [body.alertId, emp.id, emp.owner_id, emp.id]));
      } catch (e) {
        ({ rows } = await pool.query(
          "update alerts set status = 'resolved' where id = $1 and employee_id = $2 and owner_id = $3 and status <> 'resolved' returning *",
          [body.alertId, emp.id, emp.owner_id]));
      }
      if (!rows[0]) { sendJson(res, 403, { ok: false, error: "not_your_alert" }); return; }
      try {
        await pool.query(
          "update tasks set status = 'done', completion_note = coalesce(completion_note, 'تم الانتهاء'), completed_at = now(), completed_by = $3, manager_seen_at = null, updated_at = now() where alert_id = $1 and owner_id = $2 and employee_id = $3 and status <> 'done'",
          [body.alertId, emp.owner_id, emp.id]);
      } catch (e) { }
      sendJson(res, 200, { ok: true, alert: rows[0] });
      return;
    }
    sendJson(res, 400, { ok: false, error: "unknown_action" });
  } catch (err) {
    sendDbError(res, err);
  }
}

module.exports = { signToken, verifyToken, passMatches, publicEmployee, empPages, handleLogin, handleAction, TOKEN_TTL_MS };
