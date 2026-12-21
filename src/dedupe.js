export const textOf = (v) => {
  if (v == null) return "";
  if (typeof v === "object") return String(v.ar || v.en || v.name || "");
  return String(v);
};
export const normText = (v) => textOf(v)
  .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) % 16))
  .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
  .replace(/[\u200b-\u200f\ufeff]/g, "")
  .toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, " ").replace(/\s+/g, " ").trim();
export const normNoNums = (v) => normText(v)
  .replace(/\d+(?:\.\d+)?\s*%/g, "#")
  .replace(/\d+(?:\.\d+)?/g, "#")
  .replace(/\s+/g, " ").trim();
export const timeOf = (r) => {
  const v = r && (r.updated_at || r.resolved_at || r.completed_at || r.created_at || r.createdAt || r.at);
  const ms = v ? new Date(v).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
};
export const alertKindOf = (title, sourceKey) => {
  const src = String(sourceKey || "");
  if (src.startsWith("tanklow:")) return "tanklow";
  if (src.startsWith("battery:")) return "battery";
  if (src.startsWith("offline:")) return "offline";
  if (src.startsWith("range:")) return "range";
  if (src.startsWith("spike:")) return "spike";
  const s = normText(title);
  if (/مستوي|مستوى|نزل ل|قرب يخلص|level dropped|running low/.test(s)) return "tanklow";
  if (/بطاريه|بطارية|battery low/.test(s)) return "battery";
  if (/منقطع|انقطع|disconnected|offline/.test(s)) return "offline";
  if (/خارج الحدود|out of range/.test(s)) return "range";
  if (/اعلي من متوسطه|أعلى من متوسطه|above its average/.test(s)) return "spike";
  return "";
};
export const isAlertLikeTitle = (title, detail) =>
  Boolean(alertKindOf(title)) || /تنبيه|alert/i.test(textOf(title) + " " + textOf(detail));
export const sourceSignature = (sourceKey) => {
  const src = String(sourceKey || "").trim();
  if (!src || src.startsWith("cleared:")) return "";
  const parts = src.split(":");
  if (parts[0] === "range" && parts.length > 3) return parts.slice(0, 3).join(":");
  return src;
};
export const alertSignature = (r) => {
  if (!r) return "";
  const src = sourceSignature(r.source_key || r.sourceKey);
  if (src) return "src:" + src;
  const kind = alertKindOf(r.title, "");
  const device = r.device_id || r.deviceId || "";
  const branch = r.branch_id || r.branchId || r.branch || "";
  if (kind && device) return "dev:" + kind + ":" + device;
  if (kind === "spike") return "spike:" + branch + ":" + normNoNums(r.title);
  const title = normNoNums(r.title);
  if (!title) return r.id ? "id:" + r.id : "";
  return "title:" + kind + ":" + (device || branch || "") + ":" + title;
};
export const alertValueOf = (title) => {
  const s = textOf(title).replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) % 16));
  const pct = s.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pct) return Number(pct[1]);
  const num = s.match(/(\d+(?:\.\d+)?)/);
  return num ? Number(num[1]) : null;
};
const groupByKey = (rows, keyOf) => {
  const groups = new Map();
  rows.forEach((r) => {
    const key = keyOf(r);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  });
  return [...groups.entries()].filter(([, g]) => g.length > 1)
    .map(([key, group]) => ({ key, group }));
};
const pickKeep = (group, scoreOf) => group.slice().sort((a, b) =>
  scoreOf(b) - scoreOf(a) || timeOf(b) - timeOf(a) ||
  String(b.id || "").localeCompare(String(a.id || "")))[0];
export const dedupeGroups = (rows, keyOf, scoreOf) =>
  groupByKey(rows || [], keyOf).map(({ key, group }) => {
    const keep = pickKeep(group, scoreOf || (() => 0));
    return { key, keep, remove: group.filter((r) => r !== keep), group };
  });
export const taskKeyOf = (r, alertById) => {
  const alertId = r.alert_id || r.alertId || null;
  const employee = r.employee_id || r.employeeId || "";
  if (alertId) {
    const alert = alertById && alertById.get ? alertById.get(alertId) : null;
    if (alert) return "alertsig:" + alertSignature(alert);
    return "alert:" + alertId;
  }
  if (isAlertLikeTitle(r.title, r.description || r.desc)) {
    const kind = alertKindOf(r.title);
    const device = r.device_id || r.deviceId || "";
    if (kind && device) return "alertsig:dev:" + kind + ":" + device;
    return "alertsig:title:" + kind + "::" + normNoNums(r.title);
  }
  return "manual:" + employee + ":" + normText(r.title) + ":" +
    normText(r.description || r.desc) + ":" + (r.priority || "") + ":" +
    (r.due_date || r.due || "") + ":" + (r.branch_id || r.branch || "");
};
const unionGroups = (rows, keysOf, scoreOf) => {
  const parent = rows.map((_, i) => i);
  const find = (i) => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const seen = new Map();
  rows.forEach((r, i) => {
    keysOf(r).filter(Boolean).forEach((key) => {
      if (seen.has(key)) parent[find(i)] = find(seen.get(key));
      else seen.set(key, i);
    });
  });
  const groups = new Map();
  rows.forEach((r, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(r);
  });
  return [...groups.values()].filter((g) => g.length > 1).map((group) => {
    const keep = pickKeep(group, scoreOf);
    return { key: keysOf(keep)[0] || "", keep, remove: group.filter((r) => r !== keep), group };
  });
};
export const dedupeOpenTasks = (tasks, alerts) => {
  const alertById = new Map((alerts || []).map((a) => [a.id, a]));
  const open = (tasks || []).filter((r) => r.status !== "done");
  return unionGroups(open, (r) => {
    const keys = [taskKeyOf(r, alertById)];
    const alert = (r.alert_id || r.alertId) ? alertById.get(r.alert_id || r.alertId) : null;
    const title = alert ? alert.title : r.title;
    const kind = alertKindOf(title, alert && (alert.source_key || alert.sourceKey));
    if (kind) keys.push("kindtitle:" + kind + ":" + normNoNums(title));
    return keys;
  }, (r) =>
    ((r.alert_id || r.alertId) ? 10000000000000 : 0) + timeOf(r) +
    Math.min(999, textOf(r.description || r.desc).length));
};
export const dedupeAlerts = (alerts) => unionGroups(alerts || [], (r) => {
  const keys = [alertSignature(r)];
  const kind = alertKindOf(r.title, r.source_key || r.sourceKey);
  if (kind) keys.push("kindtitle:" + kind + ":" + normNoNums(r.title));
  return keys;
}, (r) =>
  timeOf(r) + ((r.employee_id || r.employeeId) ? 500 : 0) +
  (sourceSignature(r.source_key || r.sourceKey) ? 250 : 0));
export const dedupeByExact = (rows, keyOf, scoreOf) => dedupeGroups(rows || [], keyOf, scoreOf);
export const branchKeyOf = (r) => {
  const name = normText(r.name);
  if (!name) return "";
  return [name, normText(r.region), normText(r.address),
    normText(r.facility_type || r.type)].join(":");
};
export const employeeKeyOf = (r) => {
  const u = normText(r.username).replace(/\s+/g, "");
  return u ? "user:" + u : "";
};
export const monitoredKeyOf = (r) => {
  const name = normText(r.name);
  if (!name) return "";
  return [r.branch_id || r.branchId || r.fac || "", name, normText(r.unit)].join(":");
};
export const readingKeyOf = (r) => [
  r.branch_id || r.branchId || "", r.device_id || r.deviceId || "",
  r.kind || "", String(r.recorded_on || r.date || "").slice(0, 10),
  Number(r.value),
].join(":");
export const resetKeyOf = (r) => {
  if (r.status && r.status !== "pending") return "";
  const u = normText(r.username).replace(/\s+/g, "");
  return u ? "reset:" + u : "";
};
export const deviceDuplicateGroups = (devices) => {
  const rows = devices || [];
  const parent = rows.map((_, i) => i);
  const find = (i) => parent[i] === i ? i : (parent[i] = find(parent[i]));
  const union = (a, b) => { parent[find(a)] = find(b); };
  const seen = new Map();
  rows.forEach((d, i) => {
    [d.serial ? "serial:" + normText(d.serial).replace(/\s+/g, "") : "",
      (d.remote_id || d.deviceId) ? "remote:" + (d.remote_id || d.deviceId) : ""]
      .filter(Boolean).forEach((key) => {
        if (seen.has(key)) union(i, seen.get(key));
        else seen.set(key, i);
      });
  });
  const groups = new Map();
  rows.forEach((d, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(d);
  });
  return [...groups.values()].filter((g) => g.length > 1).map((group) => {
    const keep = pickKeep(group, (d) =>
      ((d.remote_id || d.deviceId) ? 10000000000000 : 0) +
      (d.last_seen ? new Date(d.last_seen).getTime() || 0 : 0) - timeOf(d));
    return { key: "device:" + keep.id, keep, remove: group.filter((d) => d !== keep), group };
  });
};
