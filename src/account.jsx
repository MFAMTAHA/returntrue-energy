import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { alertSignature, alertKindOf, alertValueOf, dedupeAlerts, dedupeOpenTasks, normText, normNoNums, taskKeyOf, branchKeyOf, monitoredKeyOf, readingKeyOf } from "./dedupe.js";
import * as C from "./core.js";
import {
  Icon, Dropdown, DatePicker, SevChip, StatusChip, LineChart, Sparkline,
  Delta, Count, Empty, Trunc, NameCell, Wrap, PrimarySub, useApp,
} from "./ui.jsx";
import {
  saveProfileSetup, addBranch, deleteBranch, loadAccount,
  addRow, addRows, updateRow, deleteRow, resolvePasswordResets, employeeActionApi,
} from "./supabase.js";
const { S, t } = C;

export function SetupWizard({ account, onDone }) {
  const meta = account.user.user_metadata || {};
  const [form, setForm] = useState({
    name: (account.profile && account.profile.full_name) || meta.full_name || "",
    company: (account.profile && account.profile.company_name) || meta.company_name || "",
    region: (account.profile && account.profile.region) || "",
    branchName: "", branchRegion: "", address: "", facilityType: "",
  });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const set = (patch) => { setForm(f => ({ ...f, ...patch })); setErr(""); };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.company.trim() || !form.region.trim() || !form.branchName.trim() || !form.branchRegion.trim()) { setErr(t("fillAllFields")); return; }
    setBusy(true);
    try {
      await saveProfileSetup(account.user, { name: form.name.trim(), company: form.company.trim(), region: form.region.trim() });
      const branchRow = { name: form.branchName.trim(), region: form.branchRegion.trim(), address: form.address.trim(), facility_type: form.facilityType.trim() };
      if (!account.branches.some(b => branchKeyOf(b) === branchKeyOf(branchRow))) {
        await addBranch(account.user, { name: branchRow.name, region: branchRow.region, address: branchRow.address, facilityType: branchRow.facility_type });
      }
      onDone(await loadAccount(account.user));
    } catch (ex) { setErr((ex && ex.message) || t("authError")); setBusy(false); }
  };
  return <section className="lg-view">
    <div className="lg-card">
      <h1>{t("setupTitle")}</h1>
      <p className="lg-sub">{t("setupSub")}</p>
      {err && <p className="lg-error" role="alert">{err}</p>}
      <form onSubmit={submit}>
        <label htmlFor="suName">{t("fullName")}</label>
        <input id="suName" type="text" autoComplete="name" value={form.name} onChange={e => set({ name: e.target.value })} />
        <label htmlFor="suCompany">{t("companyName")}</label>
        <input id="suCompany" type="text" autoComplete="organization" value={form.company} onChange={e => set({ company: e.target.value })} />
        <label htmlFor="suRegion">{t("region")}</label>
        <input id="suRegion" type="text" value={form.region} onChange={e => set({ region: e.target.value })} />
        <div className="lg-or"><span>{t("firstBranch")}</span></div>
        <label htmlFor="suBranch">{t("branchName")}</label>
        <input id="suBranch" type="text" value={form.branchName} onChange={e => set({ branchName: e.target.value })} />
        <label htmlFor="suBranchRegion">{t("branchRegion")}</label>
        <input id="suBranchRegion" type="text" value={form.branchRegion} onChange={e => set({ branchRegion: e.target.value })} />
        <label htmlFor="suAddress">{t("branchAddress")}</label>
        <input id="suAddress" type="text" autoComplete="street-address" value={form.address} onChange={e => set({ address: e.target.value })} />
        <label htmlFor="suType">{t("facType")}</label>
        <input id="suType" type="text" placeholder={t("facTypePh")} value={form.facilityType} onChange={e => set({ facilityType: e.target.value })} />
        <button type="submit" className="btn btn-p btn-bl mt" disabled={busy}>{busy ? t("working") : t("finishSetup")}</button>
      </form>
    </div>
  </section>;
}

const acc = () => {
  if (!S.account) return { branches: [], employees: [], tasks: [], devices: [], readings: [], alerts: [], monitored: [], passwordResets: [], profile: null, user: null };
  const a = S.account;
  ["branches", "employees", "tasks", "devices", "readings", "alerts", "monitored", "passwordResets"]
    .forEach(k => { if (!Array.isArray(a[k])) a[k] = []; });
  return a;
};
const branchNameOf = (id) => { const b = acc().branches.find(x => x.id === id); return b ? b.name : t("noBranchYet"); };
const empNameOf = (id) => { const e = acc().employees.find(x => x.id === id); return e ? e.name : t("unassigned"); };
const devById = (id) => acc().devices.find(d => d.id === id);
const devTypeLabel = (k) => t("dev" + String(k || "meter").charAt(0).toUpperCase() + String(k || "meter").slice(1));
const devStatusLabel = (s) => t(s === "online" ? "devOnline" : s === "intermittent" ? "devInter" : "devOffline");
const DEV_UNITS = { meter: "kWh", tank: "%", temp: "°C", diesel: "L/h", gps: "km/h" };
const CONN_LABEL = { http: "connHttp", mqtt: "connMqtt", modbus_gateway: "connModbus", manual: "connManual" };
const companyName = () => (acc().profile && acc().profile.company_name) || "";
const bi = (arText, enText) => C.ar() ? arText : enText;

const isoDay = (d) => C.isoOf(d.getFullYear(), d.getMonth(), d.getDate());
const todayIso = () => isoDay(new Date());
const addDaysIso = (iso, n) => { const d = C.parseIso(iso) || new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const fmtDateTime = (iso) => !iso ? "" : new Date(iso).toLocaleString(C.loc(), { dateStyle: "medium", timeStyle: "short" });

const DIESEL_PRICE = 0.685;
function tariffCost(kwh) {
  let prev = 0, cost = 0;
  for (const [cap, price] of C.TARIFF) {
    const inTier = Math.min(kwh, cap) - prev;
    if (inTier > 0) cost += inTier * price;
    if (kwh <= cap) break;
    prev = cap;
  }
  return cost;
}
const estCost = (kind, value) => kind === "diesel" ? value * DIESEL_PRICE : tariffCost(value);
const readingCost = (r) => r.cost != null && isFinite(+r.cost) ? +r.cost : estCost(r.kind, +r.value || 0);
const isConsumption = (r) => {
  if (!r.device_id) return true;
  const d = devById(r.device_id);
  return !d || d.type === "meter" || d.type === "diesel";
};
const consReadings = () => acc().readings.filter(isConsumption);
const sortReadings = () => acc().readings.sort((x, y) =>
  String(x.recorded_on).localeCompare(String(y.recorded_on)) ||
  String(x.created_at || "").localeCompare(String(y.created_at || "")));

function dailyTotals(rows, kind) {
  const map = {};
  rows.filter(r => r.kind === kind).forEach(r => {
    map[r.recorded_on] = (map[r.recorded_on] || 0) + (+r.value || 0);
  });
  return map;
}
function wasteOf(rows) {
  let waste = 0;
  ["electricity", "diesel"].forEach(kind => {
    const days = Object.values(dailyTotals(rows, kind));
    if (days.length < 2) return;
    const avg = days.reduce((s, v) => s + v, 0) / days.length;
    if (avg <= 0) return;
    const excess = days.reduce((s, v) => s + Math.max(0, v - avg), 0);
    const kindRows = rows.filter(r => r.kind === kind);
    const totalVal = kindRows.reduce((s, r) => s + (+r.value || 0), 0);
    const totalCost = kindRows.reduce((s, r) => s + readingCost(r), 0);
    const unit = totalVal > 0 ? totalCost / totalVal : (kind === "diesel" ? DIESEL_PRICE : 0.15);
    waste += excess * unit;
  });
  return waste;
}
function periodStats(days, offset) {
  const end = addDaysIso(todayIso(), -(offset || 0) * days);
  const start = addDaysIso(end, -(days - 1));
  const rows = consReadings().filter(r => r.recorded_on >= start && r.recorded_on <= end);
  const sum = (kind, fn) => rows.filter(r => r.kind === kind).reduce((s, r) => s + fn(r), 0);
  const elec = sum("electricity", r => +r.value || 0);
  const diesel = sum("diesel", r => +r.value || 0);
  const elecCost = sum("electricity", readingCost);
  const dieselCost = sum("diesel", readingCost);
  const waste = wasteOf(rows);
  return {
    start, end, rows, count: rows.length, elec, diesel, elecCost, dieselCost,
    cost: elecCost + dieselCost, waste, saving: waste * 0.62,
  };
}
function dailySeries(kind, days) {
  const map = dailyTotals(consReadings(), kind);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDaysIso(todayIso(), -i);
    out.push({ date, value: map[date] || 0, has: date in map });
  }
  return out;
}
const pctChange = (cur, prev) => prev > 0 ? (cur - prev) / prev * 100 : NaN;

function deviceReadings(d) {
  return acc().readings.filter(r => r.device_id === d.id)
    .slice().sort((x, y) => String(x.recorded_on).localeCompare(String(y.recorded_on)) ||
      String(x.created_at || "").localeCompare(String(y.created_at || "")));
}
function deviceLastValue(d) {
  const rs = deviceReadings(d);
  if (rs.length) return +rs[rs.length - 1].value;
  const v = parseFloat(String(d.last_reading == null ? "" : d.last_reading).replace(/,/g, ""));
  return isFinite(v) ? v : null;
}
function deviceLastSeen(d) {
  if (d.last_seen) { const ms = new Date(d.last_seen).getTime(); if (isFinite(ms)) return ms; }
  const rs = deviceReadings(d);
  if (rs.length) {
    const last = rs[rs.length - 1];
    const ms = new Date(last.created_at || last.recorded_on).getTime();
    if (isFinite(ms)) return ms;
  }
  return null;
}
function deviceStatus(d) {
  const seen = deviceLastSeen(d);
  if (!seen) return "offline";
  const ageMin = (Date.now() - seen) / 60000;
  if ((d.connection || "manual") === "manual")
    return ageMin <= 2880 ? "online" : ageMin <= 10080 ? "intermittent" : "offline";
  const interval = +d.interval_min || 5;
  return ageMin < interval * 2 ? "online"
    : ageMin < interval * 6 ? "intermittent" : "offline";
}
const DevStatusChip = ({ s }) =>
  <span className={"ch " + (s === "online" ? "ch-green" : s === "intermittent" ? "ch-amber" : "ch-red")}>{devStatusLabel(s)}</span>;

async function saveRow(table, row, editId, stripKeys) {
  const a = acc();
  try {
    return editId ? await updateRow(table, editId, row) : await addRow(table, a.user, row);
  } catch (e) {
    if (stripKeys && stripKeys.length && /column|schema|PGRST204|42703/i.test((e && e.message) || "")) {
      const r = { ...row };
      stripKeys.forEach(k => delete r[k]);
      a.schemaOutdated = true;
      return editId ? await updateRow(table, editId, r) : await addRow(table, a.user, r);
    }
    throw e;
  }
}
const EMP_NEW_COLS = ["username", "password", "pages", "active"];
const DEV_NEW_COLS = ["connection", "interval_min", "min_value", "max_value", "multiplier", "asset_name", "last_seen", "battery", "signal", "remote_id"];

export async function pollAccountLive() {
  const a = acc();
  if (!a || !a.devices || !a.devices.length) return false;
  try {
    const { res, json } = await C.apiFetch("/api/readings");
    if (!res.ok || !json || json.ok === false) return false;
    const readings = Array.isArray(json.readings) ? json.readings : [];
    const remotes = Array.isArray(json.devices) ? json.devices : [];
    let changed = false;
    const latest = {};
    readings.forEach(r => {
      const id = String(r.device_id != null ? r.device_id : r.deviceId || "");
      if (!id) return;
      const ts = new Date(r.recorded_at || r.ts || r.timestamp || 0).getTime() || 0;
      if (!latest[id] || ts >= latest[id].ts) latest[id] = { ...r, ts };
    });
    a.devices = a.devices.map(d => {
      const nameMatches = remotes.filter(sd =>
        sd.name && d.name && String(sd.name).trim() === String(d.name).trim());
      const remote = remotes.find(sd =>
        (d.remote_id && String(sd.id) === String(d.remote_id)) ||
        (d.serial && sd.serial && String(sd.serial).toUpperCase() === String(d.serial).toUpperCase())) ||
        (nameMatches.length === 1 ? nameMatches[0] : null);
      const r = latest[String(d.remote_id || "")] || (remote ? latest[String(remote.id)] : null);
      if (!remote && !r) return d;
      const next = { ...d };
      if (remote && !next.remote_id) next.remote_id = String(remote.id);
      if (r) {
        if (r.value != null && isFinite(+r.value)) next.last_reading = String(+r.value);
        if (r.ts) next.last_seen = new Date(r.ts).toISOString();
        if (r.battery != null && isFinite(+r.battery)) next.battery = +r.battery;
        if (r.signal != null && isFinite(+r.signal)) next.signal = +r.signal;
      }
      if (JSON.stringify([next.remote_id, next.last_reading, next.last_seen, next.battery, next.signal]) !==
          JSON.stringify([d.remote_id, d.last_reading, d.last_seen, d.battery, d.signal])) changed = true;
      return next;
    });
    return changed;
  } catch (e) { return false; }
}

export function accountAlertsList() {
  if (S.employee && !C.empCan("alerts")) return [];
  const a = acc();
  const storedAll = a.alerts.map(x => ({
    id: x.id, stored: true, source_key: x.source_key || null, title: x.title,
    detail: x.detail || "", action: "", asset: branchNameOf(x.branch_id),
    branch_id: x.branch_id, device_id: x.device_id, sev: x.sev || "medium",
    cost: +x.cost || 0, status: x.status || "open", employee_id: x.employee_id,
    created_at: x.created_at, resolved_at: x.resolved_at || null,
  }));
  const dupAlertIds = new Set(dedupeAlerts(storedAll).flatMap(g => g.remove.map(x => x.id)));
  const stored = storedAll.filter(x => !dupAlertIds.has(x.id));
  const gen = [];
  const groups = {};
  consReadings().filter(r => r.recorded_on >= addDaysIso(todayIso(), -29)).forEach(r => {
    const g = (r.branch_id || "all") + "|" + r.kind;
    groups[g] = groups[g] || {};
    groups[g][r.recorded_on] = (groups[g][r.recorded_on] || 0) + (+r.value || 0);
  });
  Object.entries(groups).forEach(([g, days]) => {
    const [branchId, kind] = g.split("|");
    const vals = Object.values(days);
    if (vals.length < 4) return;
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    if (avg <= 0) return;
    const unit = kind === "diesel" ? DIESEL_PRICE : (avg > 0 ? tariffCost(avg) / avg : 0.15);
    Object.entries(days).forEach(([date, v]) => {
      if (v <= avg * 1.4) return;
      const ratio = v / avg;
      const branch = branchId === "all" ? null : branchId;
      const kindLabel = kind === "diesel" ? bi("سولار", "diesel") : bi("كهرباء", "electricity");
      const unitLabel = kind === "diesel" ? bi("لتر", "L") : "kWh";
      gen.push({
        id: "gen-spike-" + g + "-" + date, gen: true,
        source_key: "spike:" + g + ":" + date, cond_at: new Date(date).getTime(), cond_value: v, cond_kind: "spike",
        title: bi(
          "استهلاك " + kindLabel + " يوم " + C.fmtDateShort(date) + " أعلى من متوسطه بـ" + Math.round((ratio - 1) * 100) + "% (" + C.fmt(v) + " " + unitLabel + " مقابل متوسط " + C.fmt(avg) + ")",
          kindLabel + " use on " + C.fmtDateShort(date) + " was " + Math.round((ratio - 1) * 100) + "% above its average (" + C.fmt(v) + " " + unitLabel + " vs " + C.fmt(avg) + " average)"),
        detail: bi("تجاوز واضح للمتوسط اليومي من قراءاتك — ممكن يكون هدر أو تشغيل إضافي غير مسجل.",
          "A clear excess over the daily average from your readings — possible waste or unlogged extra running."),
        action: bi("راجع تشغيل هاد اليوم: أحمال إضافية، تسريب، أو قراءة غلط.",
          "Review that day's running: extra loads, a leak, or a wrong reading."),
        asset: branch ? branchNameOf(branch) : companyName(),
        branch_id: branch, device_id: null,
        sev: ratio >= 2 ? "urgent" : ratio >= 1.7 ? "medium" : "low",
        cost: Math.round((v - avg) * unit), status: "open", employee_id: null,
        created_at: date,
      });
    });
  });
  a.devices.forEach(d => {
    const v = deviceLastValue(d);
    const st = deviceStatus(d);
    const unit = d.unit || DEV_UNITS[d.type] || "";
    if (v != null && ((d.min_value != null && v < +d.min_value) || (d.max_value != null && v > +d.max_value))) {
      const above = d.max_value != null && v > +d.max_value;
      gen.push({
        id: "gen-range-" + d.id, gen: true, source_key: "range:" + d.id + ":" + (above ? "above" : "below"),
        cond_at: deviceLastSeen(d), cond_value: v, cond_kind: above ? "range-above" : "range-below",
        title: bi("قراءة " + d.name + " خارج الحدود: " + C.fmt(v) + " " + unit + " (الحد " + (above ? "الأعلى " : "الأدنى ") + C.fmt(above ? d.max_value : d.min_value) + " " + unit + ")",
          d.name + " reading out of range: " + C.fmt(v) + " " + unit + " (" + (above ? "maximum " : "minimum ") + C.fmt(above ? d.max_value : d.min_value) + " " + unit + ")"),
        detail: bi("آخر قراءة للجهاز برا الحدود المضبوطة له.", "The device's last reading is outside its set limits."),
        action: bi("فحص الجهاز والأصل المرتبط والتأكد إن القراءة صحيحة.", "Inspect the device and its linked asset and verify the reading."),
        asset: d.asset_name || branchNameOf(d.branch_id), branch_id: d.branch_id, device_id: d.id,
        sev: above ? "urgent" : "medium", cost: 0, status: "open", employee_id: null,
        created_at: d.created_at,
      });
    }
    const isLevel = d.type === "tank" || unit === "%" || /خزان|ماء|سولار|ديزل|tank|level/i.test(d.name || "");
    if (isLevel && v != null && v < 40) {
      gen.push({
        id: "gen-tank-" + d.id, gen: true, source_key: "tanklow:" + d.id,
        cond_at: deviceLastSeen(d), cond_value: v, cond_kind: "tanklow",
        title: bi("مستوى " + d.name + " نزل لـ" + Math.round(v) + "% — قرب يخلص السولار",
          d.name + " level dropped to " + Math.round(v) + "% — diesel running low"),
        detail: bi("مستوى الخزان من آخر قراءة مسجلة للجهاز.", "Tank level from the device's last recorded reading."),
        action: bi("اطلب تعبئة قبل ما يوقف التشغيل.", "Order a refill before running stops."),
        asset: d.asset_name || branchNameOf(d.branch_id), branch_id: d.branch_id, device_id: d.id,
        sev: v < 25 ? "urgent" : "medium", cost: 0, status: "open", employee_id: null,
        created_at: d.created_at,
      });
    }
    if (d.battery != null && isFinite(+d.battery) && +d.battery <= 20) {
      gen.push({
        id: "gen-battery-" + d.id, gen: true, source_key: "battery:" + d.id,
        cond_at: deviceLastSeen(d), cond_value: +d.battery, cond_kind: "battery",
        title: bi("بطارية " + d.name + " منخفضة: " + Math.round(+d.battery) + "% — بدّلها قبل ما ينقطع",
          d.name + " battery low: " + Math.round(+d.battery) + "% — replace it before it disconnects"),
        detail: bi("بطارية الجهاز قربت تخلص، وبعدها بتوقف القراءات.", "The device battery is nearly empty; readings will stop after it."),
        action: bi("بدّل البطارية وافحص الجهاز بالموقع.", "Replace the battery and inspect the device on site."),
        asset: d.asset_name || branchNameOf(d.branch_id), branch_id: d.branch_id, device_id: d.id,
        sev: +d.battery <= 10 ? "urgent" : "medium", cost: 0, status: "open", employee_id: null,
        created_at: d.created_at,
      });
    }
    const seen0 = deviceLastSeen(d);
    const createdMs = d.created_at ? new Date(d.created_at).getTime() : null;
    const neverSeenLong = !seen0 && createdMs && (Date.now() - createdMs) / 60000 >= (+d.interval_min || 5) * 6;
    if ((d.connection || "manual") !== "manual" && (st === "offline" && seen0 || neverSeenLong)) {
      const seen = seen0;
      gen.push({
        id: "gen-offline-" + d.id, gen: true, source_key: "offline:" + d.id,
        cond_at: seen || createdMs, cond_value: null, cond_kind: "offline",
        title: bi("الجهاز " + d.name + " منقطع" + (seen ? " — آخر اتصال " + C.agoLabel(Math.round((Date.now() - seen) / 60000)) : " — ما وصلت منه أي قراءة بعد"),
          "Device " + d.name + " is disconnected" + (seen ? " — last contact " + C.agoLabel(Math.round((Date.now() - seen) / 60000)) : " — no reading received yet")),
        detail: bi("الحالة محسوبة من آخر اتصال وفترة الإرسال المضبوطة للجهاز.", "Status is calculated from last contact and the device send interval."),
        action: bi("شيّك كهرباء الجهاز والشبكة ومفتاح الربط.", "Check device power, network and connection key."),
        asset: d.asset_name || branchNameOf(d.branch_id), branch_id: d.branch_id, device_id: d.id,
        sev: "medium", cost: 0, status: "open", employee_id: null, created_at: d.created_at,
      });
    }
  });
  const rank = { urgent: 0, medium: 1, low: 2 };
  const storedBySig = new Map(stored.map(x => [alertSignature(x), x]));
  const seenGen = new Set();
  const genUnique = gen.filter(x => {
    const sig = alertSignature(x);
    if (seenGen.has(sig)) return false;
    seenGen.add(sig);
    return true;
  });
  const fresh = [];
  const mergedStored = stored.map(x => ({ ...x }));
  const mergedBySig = new Map(mergedStored.map(x => [alertSignature(x), x]));
  const suppressedStored = new Set();
  genUnique.forEach(x => {
    const prev = mergedBySig.get(alertSignature(x));
    if (!prev) { fresh.push(x); return; }
    if (prev.status !== "resolved") {
      Object.assign(prev, {
        title: x.title, detail: x.detail || prev.detail, action: x.action || prev.action,
        asset: x.asset || prev.asset, sev: x.sev, cost: x.cost || prev.cost,
        source_key: prev.source_key || x.source_key,
        branch_id: prev.branch_id || x.branch_id, device_id: prev.device_id || x.device_id,
        status: prev.employee_id ? "assigned" : "open",
      });
      return;
    }
    const resolvedMs = prev.resolved_at ? new Date(prev.resolved_at).getTime() : null;
    const condMs = x.cond_at || (x.created_at ? new Date(x.created_at).getTime() : null);
    if (!resolvedMs || condMs == null || condMs <= resolvedMs) return;
    const prevValue = alertValueOf(prev.title);
    let worsened = true;
    if ((x.cond_kind === "tanklow" || x.cond_kind === "battery") &&
        prevValue != null && x.cond_value != null)
      worsened = x.cond_value < prevValue - 0.5;
    else if (x.cond_kind === "range-above" && prevValue != null && x.cond_value != null)
      worsened = x.cond_value > prevValue;
    else if (x.cond_kind === "range-below" && prevValue != null && x.cond_value != null)
      worsened = x.cond_value < prevValue;
    if (!worsened) return;
    suppressedStored.add(prev.id);
    fresh.push(x);
  });
  const all = [...mergedStored.filter(x => !suppressedStored.has(x.id)), ...fresh];
  return (S.employee ? all.filter(x => x.employee_id === S.employee.id) : all)
    .sort((x, y) => ((x.status === "resolved") - (y.status === "resolved")) ||
      (rank[x.sev] - rank[y.sev]) || (y.cost - x.cost));
}
export function accountTasksList() {
  const a = acc();
  const remove = new Set(dedupeOpenTasks(a.tasks, a.alerts).flatMap(g => g.remove.map(x => x.id)));
  return a.tasks.filter(x => !remove.has(x.id));
}
export const accountOpenAlertsCount = () =>
  accountAlertsList().filter(x => x.status !== "resolved").length;

export function accountResetRequests() {
  const a = acc();
  const seen = new Set(), out = [];
  a.passwordResets
    .filter(r => r.status === "pending")
    .slice()
    .sort((x, y) => String(y.created_at || "").localeCompare(String(x.created_at || "")))
    .forEach(r => {
      const key = C.normU(r.username);
      if (!key || seen.has(key)) return;
      const emp = a.employees.find(e => C.normU(e.username) === key);
      if (!emp) return;
      seen.add(key);
      out.push({ ...r, emp });
    });
  return out;
}
export const accountResetCount = () => accountResetRequests().length;

async function persistAlert(alert, patch) {
  const a = acc();
  if (alert.stored) {
    const saved = await updateRow("alerts", alert.id, patch);
    a.alerts = a.alerts.map(x => x.id === alert.id ? saved : x);
    return saved;
  }
  const sig = alertSignature(alert);
  const existing = a.alerts.find(x => alertSignature(x) === sig);
  if (existing) {
    const saved = await updateRow("alerts", existing.id, {
      title: alert.title, detail: alert.detail || existing.detail || null,
      sev: alert.sev || existing.sev, cost: alert.cost || existing.cost || 0,
      source_key: existing.source_key || alert.source_key || null,
      branch_id: existing.branch_id || alert.branch_id || null,
      device_id: existing.device_id || alert.device_id || null, ...patch,
    });
    a.alerts = a.alerts.map(x => x.id === existing.id ? saved : x);
    return saved;
  }
  const saved = await addRow("alerts", a.user, {
    branch_id: alert.branch_id || null, device_id: alert.device_id || null,
    title: alert.title, detail: alert.detail || null, sev: alert.sev,
    cost: alert.cost || 0, source_key: alert.source_key || null, ...patch,
  });
  a.alerts = [...a.alerts, saved];
  return saved;
}

const assignInFlight = new Map();
async function assignAlertTask(alert, employeeId, opts) {
  const flightKey = alertSignature(alert) + ":" + employeeId;
  if (assignInFlight.has(flightKey)) return assignInFlight.get(flightKey);
  const run = assignAlertTaskOnce(alert, employeeId, opts);
  assignInFlight.set(flightKey, run);
  try { return await run; } finally { assignInFlight.delete(flightKey); }
}
async function assignAlertTaskOnce(alert, employeeId, opts) {
  const a = acc();
  const o = opts || {};
  let savedAlert = null;
  try { savedAlert = await persistAlert(alert, { status: "assigned", employee_id: employeeId }); }
  catch (e) { a.schemaOutdated = true; }
  const alertId = savedAlert ? savedAlert.id : (alert.stored ? alert.id : null);
  const alertById = new Map(a.alerts.map(x => [x.id, x]));
  const wantKey = "alertsig:" + alertSignature({ ...alert, id: alertId || alert.id });
  const open = a.tasks.filter(x => x.status !== "done" &&
    ((alertId && x.alert_id === alertId) || taskKeyOf(x, alertById) === wantKey))
    .sort((x, y) => String(y.created_at || "").localeCompare(String(x.created_at || "")));
  const row = {
    title: o.title || alert.title,
    description: o.description != null ? o.description : (alert.detail || null),
    employee_id: employeeId,
    priority: o.priority || alert.sev,
    status: "open",
    branch_id: o.branch_id !== undefined ? o.branch_id : (alert.branch_id || null),
    alert_id: alertId,
  };
  if (o.due_date) row.due_date = o.due_date;
  if (open.length) {
    const tk = open[0];
    const duplicate = tk.employee_id === employeeId;
    const saved = await saveRow("tasks", row, tk.id, ["alert_id"]);
    const extras = open.slice(1);
    for (const x of extras) { try { await deleteRow("tasks", x.id); } catch (e) { } }
    const extraIds = new Set(extras.map(x => x.id));
    a.tasks = a.tasks.filter(x => !extraIds.has(x.id)).map(x => x.id === tk.id ? saved : x);
    return { task: saved, duplicate, transferred: !duplicate };
  }
  if (!row.due_date) row.due_date = null;
  const saved = await saveRow("tasks", row, null, ["alert_id"]);
  a.tasks = [...a.tasks, saved];
  return { task: saved, duplicate: false, transferred: false };
}

const seenLocalKey = "rt-resolved-seen-v1";
const seenLocal = () => { try { return new Set(JSON.parse(localStorage.getItem(seenLocalKey) || "[]")); } catch (e) { return new Set(); } };
export function accountResolvedEvents() {
  const a = acc();
  const seen = seenLocal();
  const taskEvents = a.tasks
    .filter(x => x.status === "done" && x.completed_by && !x.manager_seen_at && !seen.has("t:" + x.id))
    .map(x => ({ id: "t:" + x.id, taskId: x.id, alertId: x.alert_id || null, title: x.title,
      employeeId: x.completed_by, at: x.completed_at || x.updated_at || x.created_at }));
  const linkedAlertIds = new Set(taskEvents.map(e => e.alertId).filter(Boolean));
  const alertEvents = a.alerts
    .filter(x => x.status === "resolved" && x.resolved_by && !x.manager_seen_at && !seen.has("a:" + x.id) && !linkedAlertIds.has(x.id))
    .map(x => ({ id: "a:" + x.id, taskId: null, alertId: x.id, title: x.title,
      employeeId: x.resolved_by, at: x.resolved_at || x.created_at }));
  const seenEvent = new Set();
  return [...taskEvents, ...alertEvents]
    .sort((x, y) => String(y.at || "").localeCompare(String(x.at || "")))
    .filter(e => {
      const key = normNoNums(e.title) + ":" + e.employeeId;
      if (seenEvent.has(key)) return false;
      seenEvent.add(key);
      return true;
    });
}
export async function markAccountResolvedSeen(events) {
  const a = acc();
  const now = new Date().toISOString();
  const seen = seenLocal();
  (events || []).forEach(e => seen.add(e.id));
  try { localStorage.setItem(seenLocalKey, JSON.stringify([...seen].slice(-200))); } catch (e) { }
  for (const e of events || []) {
    try {
      if (e.taskId) {
        const saved = await updateRow("tasks", e.taskId, { manager_seen_at: now });
        a.tasks = a.tasks.map(x => x.id === e.taskId ? saved : x);
      }
      if (e.alertId) {
        const saved = await updateRow("alerts", e.alertId, { manager_seen_at: now });
        a.alerts = a.alerts.map(x => x.id === e.alertId ? saved : x);
      }
    } catch (err) { a.schemaOutdated = true; }
  }
}
export const openAccountTask = (app, id) => openAccTask(app, id);
export const openAccountAlert = (app, id) =>
  app.openModal(<AccAlertModal key={id + "-" + Date.now()} alertId={id} />);

export function SchemaBanner() {
  if (!acc().schemaOutdated) return null;
  return <div className="eb" role="alert">
    <b>{t("schemaOutdatedTitle")}</b>
    <p style={{ margin: "4px 0 0" }}>{t("schemaOutdatedSub")}</p>
  </div>;
}

function EmptyCard({ title, sub, actionLabel, onAction }) {
  return <div className="rg empty-state">
    <b>{title}</b>
    <p className="mu">{sub}</p>
    {actionLabel && <button className="btn btn-p" onClick={onAction}>{actionLabel}</button>}
  </div>;
}

const PRICE_COLORS = {
  brent: "var(--fuel)", wti: "var(--elec)", heatingOil: "var(--gen)",
  rbob: "var(--fleet)", natGas: "var(--sensor)",
};
const priceText = (p) => "$" + C.num(p.price).toFixed(C.num(p.price) < 10 ? 3 : 2);
function AccTicker({ go }) {
  if (!S.prices)
    return <div className="ticker"><span className="tick-src"><b>{t("prices")}</b></span>
      <span className="tick mu">{S.priceError ? t("priceError") : t("priceLoading")}</span></div>;
  const fetched = new Date(S.prices.fetchedAt).toLocaleTimeString(C.loc());
  const items = (dup) => S.prices.prices.map(p =>
    <button type="button" className="tick" key={(dup ? "dup-" : "") + p.id}
      style={{ "--ac": PRICE_COLORS[p.id] || "var(--b)" }}
      aria-hidden={dup || undefined} tabIndex={dup ? -1 : undefined}
      onClick={() => go("prices")}>
      <span className="tname">{t(p.id)}</span>
      <span className="price" dir="ltr">{priceText(p)}</span>
      <span dir="ltr"><Delta pct={p.changePct} goodWhenUp={false} /></span>
    </button>);
  return <div className="ticker">
    <span className="tick-src"><b>{t("prices")}</b>
      <small>{t("source")}: {S.prices.source} · {t("updated")} <span dir="ltr">{fetched}</span></small></span>
    <div className="tick-view"><div className="tick-track">{items(false)}{items(true)}</div></div>
  </div>;
}

function PatBars({ data, labels }) {
  const vals = (data || []).map(C.num);
  const max = Math.max(...vals, 1);
  return <div className="pat-bars">{vals.map((v, i) =>
    <div key={i} className={"pat-col " + (v === max && v > 0 ? "hot" : v < max * 0.6 ? "low" : "")}>
      <i style={{ height: Math.round(v / max * 78) + "px" }} title={C.fmt(v)}></i>
      <small>{labels[i]}</small>
    </div>)}
  </div>;
}

export function AccountOverview() {
  const { go } = useApp();
  const a = acc();
  const cur = periodStats(30, 0), prev = periodStats(30, 1);
  const canAlerts = !S.employee || C.empCan("alerts");
  const alerts = canAlerts ? accountAlertsList().filter(x => x.status !== "resolved") : [];
  const openTasks = accountTasksList().filter(x => x.status !== "done" && (!S.employee || x.employee_id === S.employee.id));
  const todayElec = dailySeries("electricity", 1)[0].value;
  const tanks = a.devices.filter(d => d.type === "tank")
    .map(d => deviceLastValue(d)).filter(v => v != null);
  const tankNow = tanks.length ? Math.round(Math.min(...tanks)) : null;
  const elecSeries = dailySeries("electricity", 14);
  const fuelSeries = dailySeries("diesel", 14);
  const avgLine = (series) => {
    const has = series.filter(x => x.has);
    const avg = has.length ? has.reduce((s, x) => s + x.value, 0) / has.length : 0;
    return series.map(() => Math.round(avg));
  };
  const steps = [
    [t("stepBranch"), a.branches.length > 0, "branches", t("goBranches")],
    [t("stepEmployee"), a.employees.length > 0, "employees", t("goEmployees")],
    [t("stepDevice"), a.devices.length > 0, "sensors", t("goDevices")],
    [t("stepReading"), a.readings.length > 0, "assets", t("goReadings")],
    [t("stepTask"), a.tasks.length > 0, "assign", t("goAssign")],
  ];
  const allDone = steps.every(s => s[1]);
  const weekLabels = C.ar()
    ? ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"]
    : ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
  const weekCost = [0, 0, 0, 0, 0, 0, 0], weekDays = [0, 0, 0, 0, 0, 0, 0];
  const dayCost = {};
  consReadings().forEach(r => { dayCost[r.recorded_on] = (dayCost[r.recorded_on] || 0) + readingCost(r); });
  Object.entries(dayCost).forEach(([date, cost]) => {
    const d = C.parseIso(date); if (!d) return;
    const idx = (d.getDay() + 1) % 7;
    weekCost[idx] += cost; weekDays[idx] += 1;
  });
  const weekAvg = weekCost.map((v, i) => weekDays[i] ? Math.round(v / weekDays[i]) : 0);
  const monthLabels = [], monthCost = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    monthLabels.push(d.toLocaleDateString(C.loc(), { month: "short" }));
    const prefix = C.isoOf(d.getFullYear(), d.getMonth(), 1).slice(0, 7);
    monthCost.push(Math.round(consReadings()
      .filter(r => String(r.recorded_on).startsWith(prefix))
      .reduce((s, r) => s + readingCost(r), 0)));
  }
  const kpis = [
    [t("monthlyCost"), cur.cost, "var(--fleet)", pctChange(cur.cost, prev.cost), false],
    [t("detectedWaste"), cur.waste, "var(--a)", pctChange(cur.waste, prev.waste), false],
    [t("savingYtd"), periodStats(365, 0).saving, "var(--save)", NaN, true],
  ];
  return <>
    <section className="hero-save">
      <div className="hero-main">
        <span className="hero-label">{t("savingThisMonth")}</span>
        <div className="hero-num"><span className="hero-arrow"><Icon name="arrowUp" /></span>
          <Count v={cur.saving} suf={" " + t("jod")} /></div>
        <span className="hero-fac trunc" title={companyName()}>{companyName()}</span>
      </div>
      <div className="hero-live">
        <div className="hl-item"><span className="dot"></span><span>{t("elecNow")}</span>
          <b>{C.fmt(todayElec)} kWh</b></div>
        <div className="hl-item"><span className="dot"></span><span>{t("tankNow")}</span>
          <b>{tankNow != null ? tankNow + "%" : "—"}</b></div>
      </div>
      <div className="hero-actions">
        {(!S.employee || C.empCan("assets")) && <button type="button" className="btn btn-sm btn-add" onClick={() => go("assets")}>{t("goReadings")}</button>}
        {canAlerts && <button type="button" className="btn btn-sm btn-view" onClick={() => go("alerts")}>{t("alerts")} ({alerts.length})</button>}
      </div>
    </section>
    <div className="grid grid-kpi mt">
      {kpis.map((c, i) => <div className="rg kpi" key={i} style={{ "--ac": c[2] }}>
        <div className="k-label" title={c[0]}>{c[0]}</div>
        <div className="k-value"><Count v={c[1]} suf={" " + t("jod")} /></div>
        <div className="k-delta"><Delta pct={c[3]} goodWhenUp={c[4]} /> {isFinite(c[3]) ? t("vsPrev") : ""}</div>
      </div>)}
      {canAlerts && <div className="rg kpi" style={{ "--ac": "var(--r)" }}>
        <div className="k-label">{t("activeAlerts")}</div>
        <div className="k-value"><Count v={alerts.length} /></div>
        <div className="k-delta">{t("today")}</div>
      </div>}
    </div>
    <p className="mu mt" style={{ fontSize: ".88rem" }}>{t("wasteFormulaNote")} {t("savingFormulaNote")}</p>
    {!S.employee && !allDone && <div className="rg mt">
      <h3>{t("nextSteps")}</h3>
      <p className="sub">{a.readings.length ? t("accountReadySub") : t("accountEmptySub")}</p>
      {steps.map(([label, done, page, btn]) => <div key={page + label} className="fx sp mb">
        <span>{done ? "✓ " : ""}{label}</span>
        {done
          ? <span className="ch ch-green">{t("stepDone")}</span>
          : <button className="btn btn-add btn-sm" onClick={() => go(page)}>{btn}</button>}
      </div>)}
    </div>}
    <div className="mt"><AccTicker go={go} /></div>
    <div className="grid grid-2 mt">
      <div className="rg"><h3>{t("elecChart")}</h3><p className="sub">{t("elecSub")}</p>
        <LineChart actual={elecSeries.map(x => x.value)} expected={avgLine(elecSeries)} color="var(--elec)" />
        {!a.readings.length && <button className="btn btn-add btn-sm mt" onClick={() => go("assets")}>{t("goReadings")}</button>}
      </div>
      <div className="rg"><h3>{t("fuelChart")}</h3><p className="sub">{t("fuelSub")}</p>
        <LineChart actual={fuelSeries.map(x => x.value)} expected={avgLine(fuelSeries)} color="var(--fuel)" />
        {!a.readings.length && <button className="btn btn-add btn-sm mt" onClick={() => go("assets")}>{t("goReadings")}</button>}
      </div>
    </div>
    <div className="rg mt"><h3>{t("patTitle")}</h3>
      {a.readings.length ? <>
        <div className="mp-legend pat-legend">
          <span><i style={{ background: "var(--a)" }}></i>{t("patPeak")}</span>
          <span><i style={{ background: "var(--b)" }}></i>{t("patNormal")}</span>
          <span><i style={{ background: "var(--g)" }}></i>{t("patLow")}</span>
        </div>
        <p className="sub">{t("patWeek")} — {t("weekPatternSub")}</p>
        <PatBars data={weekAvg} labels={weekLabels} />
        <p className="sub mt">{t("monthPattern")}</p>
        <PatBars data={monthCost} labels={monthLabels} />
      </> : <div className="empty-state"><b>{t("noReadingsYet")}</b>
        <p className="mu">{t("readingsEmptySub")}</p>
        <button className="btn btn-add btn-sm" onClick={() => go("assets")}>{t("goReadings")}</button></div>}
    </div>
    <div className={"grid mt" + (canAlerts ? " grid-2" : "")}>
      {canAlerts && <div className="rg">
        <div className="fx sp"><h3>{t("latestAlerts")}</h3>
          <button className="btn btn-view btn-sm" onClick={() => go("alerts")}>{t("alerts")}</button></div>
        {alerts.length ? alerts.slice(0, 5).map(x => <div key={x.id} className="fx sp mb">
          <span><SevChip s={x.sev} /> <Trunc text={x.title} cls="cell-trunc" /></span>
          <b>{C.fmt(x.cost)} {t("jod")}</b>
        </div>) : <p className="mu">{t("emptyAlerts")}</p>}
      </div>}
      <div className="rg">
        <div className="fx sp"><h3>{t("latestTasks")}</h3>
          <button className="btn btn-view btn-sm" onClick={() => go(S.employee ? "tasks" : "assign")}>{t(S.employee ? "tasks" : "assign")}</button></div>
        {openTasks.length ? openTasks.slice(0, 5).map(x => <div key={x.id} className="fx sp mb">
          <span><b><Trunc text={x.title} cls="cell-trunc" /></b>
            <span className="mu"> · {empNameOf(x.employee_id)}</span></span>
          <SevChip s={x.priority} />
        </div>) : <p className="mu">{t("noOpenTasksBell")}</p>}
      </div>
    </div>
  </>;
}

function parseCsvReadings(text) {
  const a = acc();
  const lines = String(text || "").replace(/^\ufeff/, "").trim().split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return { rows: [], skipped: 0 };
  const split = (l) => l.split(/[,;\t]/).map(x => x.trim().replace(/^"|"$/g, ""));
  const head = split(lines[0]).map(x => x.toLowerCase());
  const hasHead = head.some(h => ["date", "kind", "value", "electricity_kwh", "diesel_litres", "branch", "cost"].includes(h));
  const idx = (names, fallback) => {
    const i = head.findIndex(h => names.includes(h));
    return i >= 0 ? i : fallback;
  };
  const rows = [];
  let skipped = 0;
  const normName = (s) => String(s || "").trim().toLowerCase()
    .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ");
  const branchByName = (name) => {
    if (!name) return null;
    const n = normName(name);
    const hit = a.branches.find(b => normName(b.name) === n) ||
      a.branches.find(b => normName(b.name).includes(n) || n.includes(normName(b.name)));
    return hit ? hit.id : undefined;
  };
  const normDate = (s) => {
    const v = C.normD(s);
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    const m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (m) return C.isoOf(+m[3], +m[2] - 1, +m[1]);
    return null;
  };
  const kindOf = (s) => {
    const v = String(s || "").trim().toLowerCase();
    if (["electricity", "elec", "kwh", "power"].includes(v) || v.includes("كهرب")) return "electricity";
    if (["diesel", "fuel", "litres", "liters", "l"].includes(v) || v.includes("سولار") || v.includes("ديزل")) return "diesel";
    return null;
  };
  const push = (date, kind, value, cost, branchName) => {
    const branchId = branchByName(branchName);
    if (!date || !kind || !isFinite(value) || value < 0 || branchId === undefined) { skipped++; return; }
    rows.push({
      branch_id: branchId || (a.branches[0] ? a.branches[0].id : null),
      device_id: null, kind, value,
      cost: isFinite(cost) ? cost : Math.round(estCost(kind, value) * 100) / 100,
      recorded_on: date,
    });
  };
  const body = hasHead ? lines.slice(1) : lines;
  const demoFormat = hasHead && head.includes("electricity_kwh");
  body.forEach(l => {
    const p = split(l);
    if (demoFormat) {
      const date = normDate(p[idx(["date"], 0)]);
      const elec = C.parseTypedNum(p[idx(["electricity_kwh"], 1)] || "");
      const diesel = C.parseTypedNum(p[idx(["diesel_litres"], 2)] || "");
      let any = false;
      if (isFinite(elec)) { push(date, "electricity", elec, NaN, ""); any = true; }
      if (isFinite(diesel)) { push(date, "diesel", diesel, NaN, ""); any = true; }
      if (!any) skipped++;
      return;
    }
    const date = normDate(p[hasHead ? idx(["date"], 0) : 0]);
    const kind = kindOf(p[hasHead ? idx(["kind", "type"], 1) : 1]);
    const value = C.parseTypedNum(p[hasHead ? idx(["value"], 2) : 2] || "");
    const cost = C.parseTypedNum(p[hasHead ? idx(["cost"], 3) : 3] || "");
    const branchName = p[hasHead ? idx(["branch"], 4) : 4] || "";
    push(date, kind, value, cost, branchName);
  });
  return { rows, skipped };
}

function CsvImport({ compact }) {
  const app = useApp();
  const a = acc();
  const [csv, setCsv] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const tplUrl = useMemo(() => URL.createObjectURL(new Blob(
    ["date,kind,value,cost,branch\n2026-12-01,electricity,4200,," + (a.branches[0] ? a.branches[0].name : "") +
     "\n2026-12-01,diesel,610,,\n"], { type: "text/csv" })), [a.branches.length]);
  useEffect(() => () => URL.revokeObjectURL(tplUrl), [tplUrl]);
  const doImport = async (text) => {
    if (busy) return;
    const parsed = parseCsvReadings(text);
    const seen = new Set(a.readings.map(readingKeyOf));
    const rows = [];
    let skipped = parsed.skipped;
    parsed.rows.forEach(r => {
      const key = readingKeyOf(r);
      if (seen.has(key)) { skipped++; return; }
      seen.add(key);
      rows.push(r);
    });
    if (!rows.length) {
      const m = parsed.rows.length ? t("duplicateReading") : t("csvImportErr");
      setMsg(m); app.toast(m, parsed.rows.length ? "warn" : "error"); return;
    }
    setBusy(true);
    try {
      const saved = [];
      for (let i = 0; i < rows.length; i += 200) {
        const batch = await addRows("readings", a.user, rows.slice(i, i + 200));
        saved.push(...batch);
        a.readings = [...a.readings, ...batch];
      }
      sortReadings();
      const m = t("csvImported").replace("{n}", saved.length) +
        (skipped ? " " + t("csvSkipped").replace("{n}", skipped) : "");
      setMsg(m); setCsv("");
      app.toast(m, "success"); app.bump();
    } catch (ex) {
      const m = a.schemaOutdated ? t("schemaOutdatedTitle") : ((ex && ex.message) || t("csvImportErr"));
      setMsg(m); app.toast(m, "error");
    }
    setBusy(false);
  };
  return <div>
    <h3>{t("importReadings")}</h3>
    <p className="sub">{t("importReadingsSub")}</p>
    <textarea className="csv" value={csv} onChange={e => setCsv(e.target.value)}
      placeholder={"date,kind,value,cost,branch\n2026-12-01,electricity,4200,,\n2026-12-01,diesel,610,,"}></textarea>
    <div className="fx mt">
      <button type="button" className="btn btn-export" disabled={busy} onClick={() => doImport(csv)}>
        {busy ? t("working") : t("importBtn")}</button>
      <label className="btn btn-view" style={{ margin: 0 }}>CSV
        <input type="file" accept=".csv,text/csv" hidden disabled={busy}
          onChange={e => { const f = e.target.files[0]; if (f) f.text().then(doImport); e.target.value = ""; }} /></label>
      <a className="btn btn-amber" href={tplUrl} download="returntrue-readings-template.csv"
        style={{ textDecoration: "none" }}>{t("csvTemplate")}</a>
    </div>
    {msg && <p className="mu">{msg}</p>}
    {compact ? null : <p className="mu">{t("costAutoNote")}</p>}
  </div>;
}

function ReadingsManager({ go }) {
  const app = useApp();
  const a = acc();
  const [form, setForm] = useState({
    branchId: a.branches[0] ? a.branches[0].id : "", kind: "electricity",
    value: "", cost: "", date: todayIso(), deviceId: "",
  });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const set = (patch) => { setForm(f => ({ ...f, ...patch })); setErr(""); };
  const branchId = a.branches.some(b => b.id === form.branchId)
    ? form.branchId : (a.branches[0] ? a.branches[0].id : "");
  const submit = async (e) => {
    e.preventDefault();
    const value = C.parseTypedNum(form.value);
    if (!branchId) { setErr(t("branchRequiredForReading")); return; }
    if (!isFinite(value) || value < 0) { setErr(t("valueRequired")); return; }
    const costIn = form.cost.trim() ? C.parseTypedNum(form.cost) : NaN;
    const candidate = {
      branch_id: branchId, device_id: form.deviceId || null, kind: form.kind,
      value, recorded_on: form.date || todayIso(),
    };
    if (a.readings.some(r => readingKeyOf(r) === readingKeyOf(candidate))) {
      setErr(t("duplicateReading")); app.toast(t("duplicateReading"), "warn"); return;
    }
    setBusy(true);
    try {
      const saved = await addRow("readings", a.user, {
        branch_id: branchId, device_id: form.deviceId || null, kind: form.kind,
        value, cost: isFinite(costIn) ? costIn : Math.round(estCost(form.kind, value) * 100) / 100,
        recorded_on: form.date || todayIso(),
      });
      a.readings = [...a.readings, saved];
      sortReadings();
      setForm(f => ({ ...f, value: "", cost: "" }));
      app.toast(t("readingSaved"), "success"); app.bump();
    } catch (ex) {
      setErr(a.schemaOutdated ? t("schemaOutdatedSub") : ((ex && ex.message) || t("authError")));
    }
    setBusy(false);
  };
  const remove = async (id) => {
    try {
      await deleteRow("readings", id);
      a.readings = a.readings.filter(r => r.id !== id);
      app.toast(t("readingDeleted"), "delete"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  const latest = a.readings.slice().reverse().slice(0, 50);
  return <div className="rg mt" id="readings">
    <h3>{t("readings")} <span className="ch ch-blue">{a.readings.length}</span></h3>
    <p className="sub">{t("readingsSub")} {t("assetsReadingsNote")}</p>
    {!a.branches.length && <p className="mu">{t("addBranchFirst")}
      {" "}<button type="button" className="lk" onClick={() => go("branches")}>{t("goBranches")}</button></p>}
    {err && <div className="emp-err" role="alert">{err}</div>}
    <form onSubmit={submit}>
      <div className="fg">
        <div><label>{t("branchCol")}</label>
          <Dropdown options={a.branches.length
            ? a.branches.map(b => ({ value: b.id, label: b.name }))
            : [{ value: "", label: t("noBranches") }]}
            value={branchId} onPick={v => set({ branchId: v })} /></div>
        <div><label>{t("readingKind")}</label>
          <Dropdown options={[
            { value: "electricity", label: t("kindElectricity"), cls: "sv0" },
            { value: "diesel", label: t("kindDiesel"), cls: "sv2" },
          ]} value={form.kind} onPick={v => set({ kind: v })} /></div>
        <div><label htmlFor="rdValue">{t("readingValue")} ({form.kind === "diesel" ? bi("لتر", "L") : "kWh"})</label>
          <input id="rdValue" type="text" dir="ltr" inputMode="decimal" value={form.value}
            onChange={e => set({ value: e.target.value })} /></div>
        <div><label htmlFor="rdCost">{t("readingCostOpt")}</label>
          <input id="rdCost" type="text" dir="ltr" inputMode="decimal" value={form.cost}
            onChange={e => set({ cost: e.target.value })} /></div>
        <div><label>{t("readingDate")}</label>
          <DatePicker value={form.date} onChange={v => set({ date: v || todayIso() })} /></div>
        <div><label>{t("readingDeviceOpt")}</label>
          <Dropdown options={[{ value: "", label: t("noDevice") },
            ...a.devices.map(d => ({ value: d.id, label: d.name, sub: devTypeLabel(d.type) }))]}
            value={form.deviceId} onPick={v => set({ deviceId: v })} /></div>
      </div>
      <p className="mu">{t("costAutoNote")}</p>
      <button type="submit" className="btn btn-add" disabled={busy}>
        {busy ? t("working") : t("addReading")}</button>
    </form>
    <div className="mt"><CsvImport /></div>
    {latest.length ? <div className="tw mt"><table>
      <thead><tr><th>{t("dateCol")}</th><th>{t("kindCol")}</th><th>{t("branchCol")}</th>
        <th>{t("deviceCol")}</th><th>{t("valueCol")}</th><th>{t("costCol")}</th><th></th></tr></thead>
      <tbody>{latest.map(r => <tr key={r.id}>
        <td>{C.fmtDateShort(r.recorded_on)}</td>
        <td><span className={"ch " + (r.kind === "diesel" ? "ch-fuel" : "ch-elec")}>
          {r.kind === "diesel" ? t("kindDiesel") : t("kindElectricity")}</span></td>
        <td><Trunc text={branchNameOf(r.branch_id)} cls="cell-trunc-sm" /></td>
        <td>{r.device_id && devById(r.device_id) ? devById(r.device_id).name : "—"}</td>
        <td dir="ltr"><b>{C.fmt(r.value)}</b> {r.kind === "diesel" ? "L" : "kWh"}</td>
        <td>{C.fmt(readingCost(r))} {t("jod")}</td>
        <td><button type="button" className="btn btn-icon btn-icon-danger"
          aria-label={t("deleteReading")} title={t("deleteReading")}
          onClick={() => remove(r.id)}><Icon name="trash" /></button></td>
      </tr>)}</tbody>
    </table></div>
    : <div className="empty-state mt"><b>{t("noReadingsYet")}</b>
        <p className="mu">{t("readingsEmptySub")}</p></div>}
  </div>;
}

function TankSvg({ name, pct }) {
  const uid = "tk" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const p = Math.max(0, Math.min(100, C.num(pct)));
  const fill = p < 25 ? "var(--r)" : p < 55 ? "var(--a)" : "var(--fuel)";
  const fillH = (132 * p / 100).toFixed(1), fillY = (176 - fillH).toFixed(1);
  const outline = "M38 44 L38 176 Q38 184 48 184 L104 184 Q114 184 114 176 L114 44 Q76 30 38 44 Z";
  return <svg className="tk-svg" viewBox="0 0 160 214" role="img" aria-label={name + " " + Math.round(p) + "%"}>
    <defs><clipPath id={uid}><path d={outline} /></clipPath></defs>
    <rect className="tk-plinth" x="30" y="192" width="92" height="10" />
    <g clipPath={"url(#" + uid + ")"}>
      <rect className="tk-shell" x="38" y="28" width="76" height="158" />
      <rect x="38" y={fillY} width="76" height={fillH} fill={fill} opacity="0.88" />
    </g>
    <path className="tk-outline" d={outline} />
    <path className="tk-band" d="M38 86 H114 M38 130 H114" />
    <rect className="tk-hatch" x="66" y="24" width="20" height="9" />
    <path className="tk-ladder" d="M24 52 V184 M33 52 V184 M24 86 H33 M24 120 H33 M24 154 H33" />
    <rect className="tk-gauge-bg" x="124" y="44" width="7" height="132" />
    <rect x="125.5" y={fillY} width="4" height={fillH} fill={fill} />
    <path className="tk-pipe" d="M114 52 L127 52 M114 168 L127 168 M76 184 L76 196 L132 196" />
    <circle className="tk-valve" cx="132" cy="190" r="7" />
    <text className="tk-pct" x="76" y="118" textAnchor="middle">{Math.round(p)}%</text>
  </svg>;
}
function tankDaysLeft(d, pct) {
  const rs = deviceReadings(d).filter(r => isFinite(+r.value));
  if (rs.length < 2 || pct == null) return null;
  const first = rs[0], last = rs[rs.length - 1];
  const days = (new Date(last.recorded_on) - new Date(first.recorded_on)) / 864e5;
  if (days < 1) return null;
  const rate = (+first.value - +last.value) / days;
  if (rate <= 0) return null;
  return Math.max(0, Math.round(pct / rate));
}
const daysText = (n) => n == null ? "—" : C.daysLabel ? C.daysLabel(n) : n + " " + t("daysWord");

export function AccountAssets() {
  const { go } = useApp();
  const a = acc();
  const tanks = a.devices.filter(d => d.type === "tank");
  const gens = a.devices.filter(d => d.type === "diesel");
  const fleet = a.devices.filter(d => d.type === "gps");
  const other = a.devices.filter(d => d.type === "meter" || d.type === "temp");
  const head = (title, count, cls) =>
    <div className="as-head"><h3>{title}</h3><span className={"ch " + (cls || "ch-blue")}>{count}</span></div>;
  const idCell = (d, cls) => <span className="as-id">
    <b className={cls || "as-name"} title={d.name}>{d.name}</b>
    <small className="sub-label">{branchNameOf(d.branch_id)}{d.asset_name ? " · " + d.asset_name : ""}</small></span>;
  const emptySection = (msg) => <div className="empty-state"><p className="mu">{msg}</p>
    {!S.employee && <button className="btn btn-add btn-sm" onClick={() => go("sensors")}>{t("addDevice")}</button>}</div>;
  return <>
    <div className="rg">{head(t("tanks"), tanks.length, "ch-fuel")}
      {tanks.length ? <div className="tk-row">{tanks.map(d => {
        const pct = deviceLastValue(d);
        const days = tankDaysLeft(d, pct);
        return <div className="tk-card" key={d.id}>
          <TankSvg name={d.name} pct={pct || 0} />
          {idCell(d, "tk-name")}
          <span className={"tk-meta " + (pct != null && pct < 25 ? "bad" : "mu")}>
            {t("level")}: <b>{pct != null ? Math.round(pct) + "%" : "—"}</b>
            {" · "}{t("runOut")}: {days != null ? daysText(days) : "—"}
          </span>
          {days == null && <span className="mu" style={{ fontSize: ".82rem" }}>{t("tankDaysUnknown")}</span>}
        </div>;
      })}</div> : emptySection(t("noTanks"))}
    </div>
    <div className="as-split mt">
      <div className="rg">{head(t("generators"), gens.length, "ch-gen")}
        {gens.length ? <div className="as-rows">{gens.map(d => {
          const v = deviceLastValue(d), st = deviceStatus(d);
          return <div className="as-row" key={d.id}>{idCell(d)}
            <span className="as-val"><small>{t("lastReading")}</small>
              <b dir="ltr">{v != null ? C.fmt(v) + " " + (d.unit || DEV_UNITS.diesel) : "—"}</b></span>
            <span className="as-val"><small>{t("lastContact")}</small>
              <b>{deviceLastSeen(d) ? C.agoLabel(Math.round((Date.now() - deviceLastSeen(d)) / 60000)) : t("noContact")}</b></span>
            <span className={"ch " + (st === "online" ? "ch-green" : st === "intermittent" ? "ch-amber" : "ch-red")}>
              {st === "online" ? t("ready") : devStatusLabel(st)}</span></div>;
        })}</div> : emptySection(t("noGenerators"))}
      </div>
      <div className="rg">{head(t("fleet"), fleet.length, "ch-fleet")}
        {fleet.length ? <div className="as-rows">{fleet.map(d => {
          const v = deviceLastValue(d), st = deviceStatus(d);
          return <div className="as-row as-row-3" key={d.id}>{idCell(d)}
            <span className="as-val"><small>{t("lastReading")}</small>
              <b dir="ltr">{v != null ? C.fmt(v) + " " + (d.unit || DEV_UNITS.gps) : "—"}</b></span>
            <span className={"ch " + (st === "online" ? "ch-green" : st === "intermittent" ? "ch-amber" : "ch-red")}>
              {devStatusLabel(st)}</span></div>;
        })}</div> : emptySection(t("noFleet"))}
      </div>
    </div>
    {other.length > 0 && <div className="rg mt">{head(t("otherDevices"), other.length, "ch-sensor")}
      <div className="tw"><table>
        <thead><tr><th>{t("deviceCol")}</th><th>{t("devType")}</th><th>{t("branchCol")}</th>
          <th>{t("statusCol")}</th><th>{t("lastReading")}</th></tr></thead>
        <tbody>{other.map(d => {
          const v = deviceLastValue(d);
          return <tr key={d.id}>
            <td><b>{d.name}</b>{d.serial ? <div className="mu" dir="ltr">{d.serial}</div> : null}</td>
            <td><span className="ch ch-blue">{devTypeLabel(d.type)}</span></td>
            <td>{branchNameOf(d.branch_id)}</td>
            <td><DevStatusChip s={deviceStatus(d)} /></td>
            <td dir="ltr">{v != null ? C.fmt(v) + " " + (d.unit || DEV_UNITS[d.type] || "") : "—"}</td>
          </tr>;
        })}</tbody>
      </table></div>
    </div>}
    {S.employee ? <p className="mu mt">{t("viewOnly")}</p> : <ReadingsManager go={go} />}
  </>;
}

const JORDAN_BORDER = [
  [38.793,33.374], [38.499,33.221], [37.911,32.903], [37.803,32.905], [37.768,32.881], [37.746,32.768],
  [37.572,32.730], [37.488,32.691], [37.426,32.612], [37.356,32.563], [37.248,32.569], [37.200,32.558],
  [37.076,32.436], [37.005,32.426], [36.958,32.439], [36.862,32.316], [36.773,32.323], [36.687,32.336],
  [36.517,32.357], [36.449,32.374], [36.402,32.380], [36.373,32.399], [36.340,32.429], [36.306,32.459],
  [36.244,32.495], [36.205,32.527], [36.182,32.521], [36.122,32.525], [36.079,32.543], [36.062,32.577],
  [36.029,32.598], [36.028,32.634], [36.023,32.657], [35.983,32.660], [35.946,32.685], [35.936,32.720],
  [35.904,32.719], [35.883,32.714], [35.854,32.731], [35.826,32.734], [35.793,32.746], [35.776,32.745],
  [35.745,32.732], [35.720,32.723], [35.694,32.710], [35.673,32.694], [35.666,32.681], [35.644,32.677],
  [35.625,32.678], [35.606,32.676], [35.596,32.668], [35.589,32.651], [35.581,32.647], [35.571,32.647],
  [35.568,32.643], [35.562,32.637], [35.568,32.634], [35.566,32.623], [35.573,32.615], [35.565,32.604],
  [35.580,32.598], [35.575,32.588], [35.574,32.566], [35.578,32.556], [35.570,32.540], [35.560,32.532],
  [35.555,32.520], [35.560,32.508], [35.580,32.487], [35.569,32.479], [35.565,32.475], [35.563,32.465],
  [35.571,32.461], [35.574,32.459], [35.567,32.446], [35.565,32.441], [35.558,32.436], [35.556,32.430],
  [35.562,32.424], [35.552,32.419], [35.557,32.415], [35.558,32.411], [35.561,32.401], [35.551,32.404],
  [35.550,32.393], [35.560,32.388], [35.563,32.365], [35.557,32.321], [35.557,32.299], [35.562,32.274],
  [35.568,32.243], [35.560,32.236], [35.571,32.220], [35.574,32.209], [35.557,32.170], [35.561,32.148],
  [35.546,32.145], [35.535,32.107], [35.548,32.083], [35.520,32.048], [35.524,32.003], [35.542,32.002],
  [35.544,31.971], [35.546,31.927], [35.531,31.889], [35.553,31.872], [35.550,31.830], [35.556,31.761],
  [35.548,31.741], [35.505,31.695], [35.487,31.624], [35.476,31.492], [35.473,31.410], [35.465,31.378],
  [35.450,31.347], [35.426,31.317], [35.405,31.276], [35.399,31.242], [35.410,31.218], [35.442,31.177],
  [35.453,31.159], [35.458,31.127], [35.454,31.098], [35.423,31.042], [35.419,30.948], [35.401,30.932],
  [35.373,30.929], [35.342,30.896], [35.331,30.843], [35.342,30.817], [35.319,30.796], [35.311,30.765],
  [35.295,30.762], [35.288,30.723], [35.277,30.708], [35.267,30.667], [35.233,30.634], [35.206,30.580],
  [35.192,30.497], [35.166,30.447], [35.166,30.417], [35.186,30.343], [35.149,30.288], [35.144,30.161],
  [35.158,30.140], [35.148,30.060], [35.126,30.061], [35.103,30.011], [35.097,29.989], [35.078,29.959],
  [35.081,29.882], [35.031,29.782], [35.012,29.700], [35.022,29.677], [35.019,29.653], [34.978,29.578],
  [34.978,29.539], [34.996,29.527], [34.989,29.507], [34.970,29.469], [34.964,29.449], [34.971,29.411],
  [34.964,29.403], [34.955,29.368], [34.958,29.359], [36.072,29.185], [36.508,29.503], [36.752,29.869],
  [37.500,29.998], [37.667,30.336], [37.996,30.501], [37.766,30.736], [37.744,30.767], [37.002,31.501],
  [37.814,31.706], [37.838,31.695], [37.871,31.725], [39.007,32.001], [39.203,32.155], [39.304,32.229],
  [39.260,32.352], [39.043,32.308], [38.985,32.480], [39.087,32.498],
];
const mapX = (lng) => 28 + (lng - 34.8) * 85.5;
const mapY = (lat) => 18 + (33.55 - lat) * 100;
const CITY_COORDS = [
  [["سحاب", "sahab"], 31.87, 36.00], [["الزرقاء", "zarqa"], 32.07, 36.09],
  [["إربد", "اربد", "irbid"], 32.56, 35.85], [["العقبة", "aqaba"], 29.53, 35.01],
  [["السلط", "salt"], 32.04, 35.73], [["مادبا", "madaba"], 31.72, 35.79],
  [["الكرك", "karak"], 31.18, 35.70], [["معان", "maan"], 30.19, 35.73],
  [["الطفيلة", "tafila"], 30.84, 35.60], [["عجلون", "ajloun"], 32.33, 35.75],
  [["جرش", "jerash"], 32.28, 35.90], [["المفرق", "mafraq"], 32.34, 36.21],
  [["البحر الميت", "dead sea"], 31.50, 35.57], [["البتراء", "وادي موسى", "petra"], 30.32, 35.48],
  [["الرمثا", "ramtha"], 32.56, 36.01], [["الرصيفة", "russeifa"], 32.02, 36.05],
  [["ماركا", "marka"], 31.97, 35.99], [["القويسمة"], 31.92, 35.95],
  [["الجيزة", "jiza"], 31.70, 35.93], [["الموقر"], 31.83, 36.10],
  [["ناعور", "naour"], 31.88, 35.83], [["الفحيص", "fuheis"], 32.02, 35.78],
  [["ماحص"], 32.00, 35.76], [["عمان", "عمّان", "amman"], 31.95, 35.93],
];
const normCity = (s) => String(s || "").toLowerCase()
  .replace(/[\u064b-\u0652]/g, "").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
function branchCoords(b, i) {
  const hay = normCity([b.region, b.name, b.address].filter(Boolean).join(" "));
  for (const [names, lat, lng] of CITY_COORDS)
    if (names.some(n => hay.includes(normCity(n)))) return { lat, lng, known: true };
  return { lat: 31.95 + ((i % 3) - 1) * 0.07, lng: 35.93 + (Math.floor(i / 3) % 3 - 1) * 0.09, known: false };
}
function branchStats(branchId) {
  const rows = consReadings().filter(r => r.branch_id === branchId &&
    r.recorded_on >= addDaysIso(todayIso(), -29));
  return {
    cost: rows.reduce((s, r) => s + readingCost(r), 0),
    waste: wasteOf(rows), count: rows.length,
  };
}
const wasteRatioColor = (cost, waste) => {
  const ratio = cost > 0 ? waste / cost : 0;
  return ratio > 0.15 ? "var(--r)" : ratio > 0.08 ? "var(--a)" : "var(--g)";
};

function AccJordanMap({ branches, active, setActive }) {
  const path = JORDAN_BORDER.map((p, i) =>
    (i ? "L" : "M") + mapX(p[0]).toFixed(1) + " " + mapY(p[1]).toFixed(1)).join(" ") + " Z";
  const nb = (x, y, arT, enT) =>
    <text className="mp-neighbor" x={x} y={y} textAnchor="middle">{C.ar() ? arT : enT}</text>;
  const ax = mapX(35.93), ay = mapY(31.95);
  const seaX = mapX(35.50), seaY = mapY(31.45);
  return <svg className="jordan-map" viewBox="0 0 440 480" role="img" aria-label={t("branchMap")}>
    <defs><clipPath id="joClipAcc"><path d={path} /></clipPath></defs>
    <path className="mp-land" d={path} />
    <g clipPath="url(#joClipAcc)">
      {[35, 36, 37, 38, 39].map(lng =>
        <line key={"lng" + lng} className="mp-grid" x1={mapX(lng)} y1="8" x2={mapX(lng)} y2="472" />)}
      {[30, 31, 32, 33].map(lat =>
        <line key={"lat" + lat} className="mp-grid" x1="8" y1={mapY(lat)} x2="432" y2={mapY(lat)} />)}
    </g>
    <ellipse className="mp-sea" cx={seaX} cy={seaY} rx="5" ry="30"
      transform={"rotate(4 " + seaX + " " + seaY + ")"} />
    <text className="mp-sea-label" x={seaX - 13} y={seaY} textAnchor="middle"
      transform={"rotate(-84 " + (seaX - 13) + " " + seaY + ")"}>
      {C.ar() ? "البحر الميت" : "Dead Sea"}</text>
    {nb(215, 88, "سوريا", "SYRIA")}{nb(408, 72, "العراق", "IRAQ")}
    {nb(338, 372, "السعودية", "SAUDI ARABIA")}{nb(112, 472, "خليج العقبة", "Gulf of Aqaba")}
    <text className="mp-country" x="252" y="302">{C.ar() ? "الأردن" : "JORDAN"}</text>
    <g transform="translate(416 36)">
      <path d="M0 -14 L5 4 L0 0 L-5 4 Z" fill="var(--m)" />
      <text className="mp-north" x="0" y="20" textAnchor="middle">N</text></g>
    <rect className="mp-capital" x={ax - 4} y={ay - 4} width="8" height="8" />
    <text className="mp-capital-label" x={ax - 10} y={ay + 4} textAnchor="end">
      {C.ar() ? "عمّان" : "Amman"}</text>
    {branches.map((b, i) => {
      const { lat, lng } = branchCoords(b, i);
      const st = branchStats(b.id);
      const x = mapX(lng), y = mapY(lat);
      const lx = x + 14, ly = y - 8;
      const color = wasteRatioColor(st.cost, st.waste);
      return <React.Fragment key={b.id}>
        <line className="mp-leader" x1={x} y1={y} x2={lx} y2={ly - 4} />
        <g className={"mp-pin" + (active === b.id ? " active" : "")} tabIndex="0" role="button"
          aria-label={b.name + " — " + C.fmt(st.cost) + " " + t("jod")}
          onMouseEnter={() => setActive(b.id)} onFocus={() => setActive(b.id)}
          onClick={() => setActive(b.id)}
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(b.id); } }}>
          <circle className="pin-halo" cx={x} cy={y} r="14" fill={color} />
          <circle className="pin-dot" cx={x} cy={y} r="7" fill={color} />
        </g>
        <text className="mp-label" x={lx} y={ly} textAnchor="start">
          <title>{b.name}</title>{b.name}</text>
        <text className="mp-value" x={lx} y={ly + 16} textAnchor="start">
          {C.fmt(st.cost)} {t("jod")}</text>
      </React.Fragment>;
    })}
  </svg>;
}

export function AccountBranches() {
  const { toast, bump } = useApp();
  const a = acc();
  const [form, setForm] = useState({ name: "", region: "", address: "", facilityType: "" });
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const sorted = a.branches.map(b => ({ b, st: branchStats(b.id) }))
    .sort((x, y) => y.st.cost - x.st.cost);
  const [active, setActive] = useState(null);
  const activeId = active && a.branches.some(b => b.id === active)
    ? active : (sorted[0] ? sorted[0].b.id : null);
  const maxCost = Math.max(...sorted.map(x => x.st.cost), 1);
  if (!S.account) return null;
  const set = (patch) => { setForm(f => ({ ...f, ...patch })); setErr(""); };
  const reset = () => { setForm({ name: "", region: "", address: "", facilityType: "" }); setEditId(null); };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.region.trim()) { setErr(t("fillAllFields")); return; }
    setBusy(true);
    const row = { name: form.name.trim(), region: form.region.trim(), address: form.address.trim() || null, facility_type: form.facilityType.trim() || null };
    if (a.branches.some(b => b.id !== editId && branchKeyOf(b) === branchKeyOf(row))) {
      setErr(t("duplicateExists")); toast(t("duplicateExists"), "warn"); setBusy(false); return;
    }
    try {
      if (editId) {
        const saved = await updateRow("branches", editId, row);
        a.branches = a.branches.map(b => b.id === editId ? saved : b);
        toast(t("branchSaved"), "success");
      } else {
        const branch = await addBranch(a.user, { name: row.name, region: row.region, address: form.address.trim(), facilityType: form.facilityType.trim() });
        a.branches = [...a.branches, branch];
        toast(t("branchAdded"), "success");
      }
      reset(); bump();
    } catch (ex) { setErr((ex && ex.message) || t("authError")); }
    setBusy(false);
  };
  const remove = async (id) => {
    try {
      await deleteBranch(id);
      a.branches = a.branches.filter(b => b.id !== id);
      a.readings = a.readings.map(r => r.branch_id === id ? { ...r, branch_id: null } : r);
      a.monitored = a.monitored.filter(m => m.branch_id !== id);
      if (editId === id) reset();
      toast(t("branchDeleted"), "delete"); bump();
    } catch (ex) { toast((ex && ex.message) || t("authError"), "error"); }
  };
  return <>
    <div className="branches-layout">
      <div className="rg"><h3>{t("branchMap")}</h3>
        {a.branches.length ? <>
          <AccJordanMap branches={a.branches} active={activeId} setActive={setActive} />
          <div className="mp-legend">
            <span><i style={{ background: "var(--r)" }}></i>{t("wasteHigh")}</span>
            <span><i style={{ background: "var(--a)" }}></i>{t("wasteMed")}</span>
            <span><i style={{ background: "var(--g)" }}></i>{t("wasteLow")}</span>
          </div>
          <p className="mu">{t("mapUnknownNote")}</p>
        </> : <div className="empty-state"><b>{t("noBranches")}</b>
          <p className="mu">{t("noBranchesSub")}</p></div>}
      </div>
      <div className="rg"><h3>{t("branchRank")}</h3>
        <p className="sub">{t("branchRankSub")}</p>
        {sorted.length ? sorted.map(({ b, st }) =>
          <div key={b.id} className={"br-row mb" + (activeId === b.id ? " active" : "")} tabIndex="0"
            onMouseEnter={() => setActive(b.id)} onFocus={() => setActive(b.id)}
            onClick={() => setActive(b.id)}>
            <div className="fx sp">
              <b className="br-name" title={b.name}>
                <Icon name="branches" /><span className="trunc">{b.name}</span></b>
              <span><b>{C.fmt(st.cost)}</b> {t("jod")} · {t("wasteCol")} {C.fmt(st.waste)} {t("jod")}</span>
            </div>
            <div className="bar"><i style={{
              width: Math.min(100, st.cost / maxCost * 100).toFixed(0) + "%",
              background: wasteRatioColor(st.cost, st.waste),
            }}></i></div>
            <small className="mu">{b.region}{st.count ? "" : " · " + t("noReadingsYet")}</small>
          </div>)
        : <p className="mu">{t("noBranchesSub")}</p>}
      </div>
    </div>
    <div className="rg mt">
      <h3>{t("myBranches")}</h3>
      {a.branches.length === 0
        ? <div className="empty-state"><b>{t("noBranches")}</b><p className="mu">{t("noBranchesSub")}</p></div>
        : <div className="tw"><table>
          <thead><tr><th>{t("branchName")}</th><th>{t("regionCol")}</th><th>{t("facType")}</th>
            <th>{t("branchCost30")}</th><th></th></tr></thead>
          <tbody>{a.branches.map(b => <tr key={b.id}>
            <td><b>{b.name}</b>{b.address ? <div className="mu">{b.address}</div> : null}</td>
            <td>{b.region}</td><td>{b.facility_type || "—"}</td>
            <td>{C.fmt(branchStats(b.id).cost)} {t("jod")}</td>
            <td>{!S.employee && <div className="ea">
              <button type="button" className="btn btn-edit btn-sm" onClick={() => { setEditId(b.id); setForm({ name: b.name, region: b.region || "", address: b.address || "", facilityType: b.facility_type || "" }); }}>{t("editBranch")}</button>
              <button type="button" className="btn btn-icon btn-icon-danger" aria-label={t("deleteEmp")} title={t("deleteEmp")} onClick={() => remove(b.id)}><Icon name="trash" /></button>
            </div>}</td>
          </tr>)}</tbody>
        </table></div>}
    </div>
    {!S.employee && <div className="rg mt">
      <h3>{editId ? t("editBranch") : t("addBranch")}</h3>
      {err && <div className="emp-err" role="alert">{err}</div>}
      <form onSubmit={submit}>
        <div className="fg">
          <div><label htmlFor="abName">{t("branchName")}</label>
            <input id="abName" type="text" value={form.name} onChange={e => set({ name: e.target.value })} /></div>
          <div><label htmlFor="abRegion">{t("branchRegion")}</label>
            <input id="abRegion" type="text" value={form.region} onChange={e => set({ region: e.target.value })} /></div>
          <div><label htmlFor="abAddress">{t("branchAddress")}</label>
            <input id="abAddress" type="text" value={form.address} onChange={e => set({ address: e.target.value })} /></div>
          <div><label htmlFor="abType">{t("facType")}</label>
            <input id="abType" type="text" placeholder={t("facTypePh")} value={form.facilityType} onChange={e => set({ facilityType: e.target.value })} /></div>
        </div>
        <div className="fx mt">
          <button type="submit" className="btn btn-add" disabled={busy}>{busy ? t("working") : editId ? t("saveChanges") : t("addBranch")}</button>
          {editId && <button type="button" className="btn btn-cancel" onClick={reset}>{t("cancelBtn")}</button>}
        </div>
      </form>
    </div>}
  </>;
}

function MonForm({ branchId, ed, onDone }) {
  const app = useApp();
  const a = acc();
  const [name, setName] = useState(ed ? ed.name : "");
  const [unit, setUnit] = useState(ed ? (ed.unit || "") : "");
  const [value, setValue] = useState(ed && ed.value != null ? String(ed.value) : "");
  const [threshold, setThreshold] = useState(ed && ed.threshold != null ? String(ed.threshold) : "");
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  const inp = (label, val, set, ref) => <div><label>{label}</label>
    <input type="text" ref={ref} value={val} placeholder={label} onChange={e => set(e.target.value)} /></div>;
  const save = async () => {
    if (!name.trim()) { app.toast(t("monItem"), "warn"); nameRef.current && nameRef.current.focus(); return; }
    const numOrNull = (v) => { const n = C.parseTypedNum(v); return v.trim() && isFinite(n) ? n : null; };
    const row = {
      branch_id: branchId, name: name.trim(), unit: unit.trim() || null,
      value: numOrNull(value), threshold: numOrNull(threshold),
    };
    const existing = a.monitored.find(m => monitoredKeyOf(m) === monitoredKeyOf(row));
    if (existing && ed && existing.id !== ed.id) {
      app.toast(t("duplicateExists"), "warn"); return;
    }
    setBusy(true);
    try {
      if (ed || existing) {
        const targetId = ed ? ed.id : existing.id;
        const saved = await updateRow("monitored", targetId, row);
        a.monitored = a.monitored.map(m => m.id === targetId ? saved : m);
        if (!ed) app.toast(t("duplicateExists"), "warn");
      } else {
        const saved = await addRow("monitored", a.user, row);
        a.monitored = [...a.monitored, saved];
      }
      app.toast(t("monSaved"), "success");
      onDone(); app.bump();
    } catch (ex) {
      app.toast(a.schemaOutdated ? t("schemaOutdatedTitle") : ((ex && ex.message) || t("authError")), "error");
    }
    setBusy(false);
  };
  return <>
    <div className="fg mt">
      {inp(t("monItem"), name, setName, nameRef)}
      {inp(t("unit"), unit, setUnit)}
      {inp(t("curVal"), value, setValue)}
      {inp(t("thresh"), threshold, setThreshold)}
    </div>
    <div className="fx mt">
      <button type="button" className="btn btn-add" disabled={busy} onClick={save}>
        {busy ? t("working") : ed ? t("saveEmp") : t("addItem")}</button>
      {ed ? <button type="button" className="btn btn-cancel" onClick={onDone}>{t("cancelEdit")}</button> : null}
    </div>
  </>;
}

export function AccountFacilities() {
  const { go } = useApp();
  const app = useApp();
  const a = acc();
  const [facName, setFacName] = useState("");
  const [facRegion, setFacRegion] = useState("");
  const [facType, setFacType] = useState("");
  const [selId, setSelId] = useState(null);
  const [monEditId, setMonEditId] = useState(null);
  const nameRef = useRef(null), regionRef = useRef(null);
  const [facBusy, setFacBusy] = useState(false);
  const sel = a.branches.find(b => b.id === selId) || a.branches[0] || null;
  const items = sel ? a.monitored.filter(m => m.branch_id === sel.id) : [];
  const ed = items.find(m => m.id === monEditId) || null;
  const addFac = async () => {
    if (facBusy) return;
    if (!facName.trim()) { app.toast(t("facName"), "warn"); nameRef.current && nameRef.current.focus(); return; }
    if (!facRegion.trim()) { app.toast(t("branchRegion"), "warn"); regionRef.current && regionRef.current.focus(); return; }
    const row = { name: facName.trim(), region: facRegion.trim(), address: "", facility_type: facType.trim() };
    const existing = a.branches.find(b => branchKeyOf(b) === branchKeyOf(row));
    if (existing) {
      setSelId(existing.id);
      app.toast(t("duplicateExists"), "warn"); app.bump(); return;
    }
    setFacBusy(true);
    try {
      const branch = await addBranch(a.user, {
        name: facName.trim(), region: facRegion.trim(), address: "", facilityType: facType.trim(),
      });
      a.branches = [...a.branches, branch];
      setSelId(branch.id); setFacName(""); setFacRegion(""); setFacType("");
      app.toast(t("branchAdded"), "success"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
    setFacBusy(false);
  };
  const delFac = async (id) => {
    try {
      await deleteBranch(id);
      a.branches = a.branches.filter(b => b.id !== id);
      a.monitored = a.monitored.filter(m => m.branch_id !== id);
      if (selId === id) setSelId(null);
      app.toast(t("branchDeleted"), "delete"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  const delMon = async (id) => {
    try {
      await deleteRow("monitored", id);
      a.monitored = a.monitored.filter(m => m.id !== id);
      if (monEditId === id) setMonEditId(null);
      app.toast(t("monDeleted"), "delete"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  return <>
    <div className="rg"><p className="sub">{t("facSub")}</p>
      {a.branches.length ? <div className="tw"><table>
        <thead><tr><th>{t("facName")}</th><th>{t("facType")}</th><th>{t("regionCol")}</th>
          <th>{t("mon")}</th><th>{t("branchCost30")}</th><th></th></tr></thead>
        <tbody>{a.branches.map(b => <tr key={b.id}>
          <td><b><Trunc text={b.name} cls="cell-trunc" /></b></td>
          <td><span className="ch ch-blue">{b.facility_type || "—"}</span></td>
          <td>{b.region}</td>
          <td><b>{a.monitored.filter(m => m.branch_id === b.id).length}</b></td>
          <td>{C.fmt(branchStats(b.id).cost)} {t("jod")}</td>
          <td><div className="ea">
            <button type="button" className="btn btn-view"
              onClick={() => { setSelId(b.id); setMonEditId(null); app.bump(); }}>{t("viewMon")}</button>
            <button type="button" className="btn btn-edit" onClick={() => go("branches")}>{t("viewBranch")}</button>
            <button type="button" className="btn btn-danger" onClick={() => delFac(b.id)}>{t("deleteEmp")}</button>
          </div></td>
        </tr>)}</tbody>
      </table></div>
      : <div className="empty-state"><b>{t("noBranches")}</b><p className="mu">{t("facsEmptySub")}</p></div>}
      <div className="fac-form mt">
        <input ref={nameRef} value={facName} placeholder={t("facName")} onChange={e => setFacName(e.target.value)} />
        <input ref={regionRef} value={facRegion} placeholder={t("branchRegion")} onChange={e => setFacRegion(e.target.value)} />
        <input value={facType} placeholder={t("facTypePh")} onChange={e => setFacType(e.target.value)} />
        <button type="button" className="btn btn-add" disabled={facBusy} onClick={addFac}>{facBusy ? t("working") : t("addFac")}</button>
      </div>
    </div>
    {sel && <div className="rg mt">
      <h3>{t("monitoredFor")} <Trunc text={sel.name} />
        {" "}<span className="ch ch-blue">{sel.facility_type || sel.region}</span></h3>
      {items.length
        ? <div className="tw"><table>
          <thead><tr><th>{t("monItem")}</th><th>{t("curVal")}</th><th>{t("unit")}</th><th>{t("thresh")}</th><th></th></tr></thead>
          <tbody>{items.map(m => <tr key={m.id}>
            <td><b><Trunc text={m.name} cls="cell-trunc" /></b></td>
            <td><b>{m.value != null ? C.fmt(m.value) : "—"}</b></td><td>{m.unit || "—"}</td>
            <td>{m.threshold == null ? "—" : C.fmt(m.threshold)}</td>
            <td><div className="ea">
              <button type="button" className="btn btn-edit" onClick={() => setMonEditId(m.id)}>{t("editEmp")}</button>
              <button type="button" className="btn btn-danger" onClick={() => delMon(m.id)}>{t("deleteEmp")}</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>
        : <Empty msg={t("startAddMon")} />}
      <MonForm key={sel.id + ":" + (ed ? ed.id : "new")} branchId={sel.id} ed={ed}
        onDone={() => setMonEditId(null)} />
    </div>}
  </>;
}

function suggestAccUsername(name, excludeId) {
  const a = acc();
  let base = String(name || "").toLowerCase().replace(/[^a-z ]/g, " ").trim().split(/\s+/)[0] || "emp";
  let candidate = base + "1234", n = 2;
  while (a.employees.some(e => C.normU(e.username) === candidate && e.id !== excludeId)) {
    candidate = base + (1234 + n); n++;
  }
  return candidate;
}

function EmployeeForm({ editId }) {
  const app = useApp();
  const a = acc();
  const existing = editId ? a.employees.find(e => e.id === editId) : null;
  const [form, setForm] = useState(() => existing ? {
    name: existing.name, type: existing.type || "other", specialty: existing.specialty || "",
    branchId: existing.branch_id || "", phone: existing.phone || "",
    username: existing.username || "", password: "", pages: C.cleanPages(existing.pages, existing.type),
    active: existing.active !== false,
  } : {
    name: "", type: "maintenance", specialty: "",
    branchId: a.branches[0] ? a.branches[0].id : "", phone: "",
    username: "", password: "1234", pages: C.defaultPages("maintenance"), active: true,
  });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const autoUser = useRef(false);
  const nameRef = useRef(null);
  useEffect(() => { const id = setTimeout(() => nameRef.current && nameRef.current.focus(), 60); return () => clearTimeout(id); }, []);
  if (editId && !existing) return null;
  const set = (patch) => setForm(f => ({ ...f, ...patch }));
  const onName = (v) => {
    if (!editId && (!form.username || autoUser.current)) {
      autoUser.current = true;
      set({ name: v, username: suggestAccUsername(v, editId) });
    } else set({ name: v });
  };
  const save = async () => {
    if (!form.name.trim()) { setError(t("empNameRequired")); nameRef.current && nameRef.current.focus(); return; }
    const username = C.normU(form.username || suggestAccUsername(form.name, editId));
    if (!username) { setError(t("usernameRequired")); return; }
    if (a.employees.some(e => C.normU(e.username) === username && e.id !== editId)) {
      setError(t("usernameTaken")); return;
    }
    const password = C.normD(form.password);
    if ((!editId && !password) || (password && password.length < 4)) {
      setError(t("passTooShort")); return;
    }
    const row = {
      name: form.name.trim(), type: form.type, specialty: form.specialty.trim() || null,
      phone: form.phone.trim() || null, branch_id: form.branchId || null,
      username, pages: C.cleanPages(form.pages, form.type), active: form.active,
      ...(password ? { password } : {}),
    };
    setBusy(true);
    try {
      const saved = await saveRow("employees", row, editId, EMP_NEW_COLS);
      const merged = { ...saved, username, pages: row.pages, active: row.active, password: password || (existing && existing.password) || saved.password || "" };
      if (editId) a.employees = a.employees.map(e => e.id === editId ? merged : e);
      else a.employees = [...a.employees, merged];
      app.toast(t("empSaved"), "success");
      app.closeModal(); app.bump();
    } catch (ex) { setError((ex && ex.message) || t("authError")); }
    setBusy(false);
  };
  const togglePerm = (pg, on) =>
    set({ pages: on ? [...new Set([...form.pages, pg])] : form.pages.filter(p => p !== pg) });
  return <>
    <h3>{editId ? t("editEmp") + " — " + form.name : t("addEmployee")}</h3>
    {error ? <div className="emp-err" role="alert">{error}</div> : null}
    <label>{t("empName")}</label>
    <input type="text" ref={nameRef} value={form.name} placeholder={t("empName")}
      onChange={e => onName(e.target.value)} />
    <div className="fg">
      <div><label>{t("empType")}</label>
        <Dropdown options={C.EMP_TYPES.map(k => ({ value: k, label: C.empTypeLabel(k) }))}
          value={form.type} onPick={v => set({ type: v, pages: C.defaultPages(v) })} /></div>
      <div><label>{t("branch")}</label>
        <Dropdown options={[{ value: "", label: t("noBranchYet") },
          ...a.branches.map(b => ({ value: b.id, label: b.name }))]}
          value={form.branchId} onPick={v => set({ branchId: v })} /></div>
    </div>
    <label>{t("specialty")}</label>
    <input type="text" value={form.specialty} placeholder={t("specialty")}
      onChange={e => set({ specialty: e.target.value })} />
    <label>{t("phone")}</label>
    <input type="text" dir="ltr" value={form.phone} placeholder="07…"
      onChange={e => set({ phone: e.target.value })} />
    <div className="fg">
      <div><label>{t("empUsername")}</label>
        <input type="text" dir="ltr" value={form.username} placeholder="name1234"
          autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck="false"
          onChange={e => { autoUser.current = false; set({ username: e.target.value }); }} /></div>
      <div><label>{t("empPassword")}</label>
        <div className="pass-wrap">
          <input type={showPw ? "text" : "password"} dir="ltr" value={form.password}
            placeholder={editId ? t("passKeep") : "1234"} autoComplete="off" autoCapitalize="none"
            autoCorrect="off" spellCheck="false"
            onChange={e => set({ password: e.target.value })} />
          <button type="button" className="ib" aria-label={showPw ? t("hidePass") : t("showPass")}
            onClick={() => setShowPw(!showPw)}><Icon name="eye" /></button>
        </div></div>
    </div>
    <label>{t("permissions")}</label>
    <p className="mu" style={{ margin: "0 0 8px", fontSize: ".88rem" }}>{t("permHint")}</p>
    <div className="pm-grid">
      {C.EMP_PAGE_OPTIONS.map(pg => {
        const on = C.cleanPages(form.pages, form.type).includes(pg);
        return <label key={pg} className={"pm-item" + (on ? " on" : "")}>
          <input type="checkbox" checked={on} disabled={pg === "tasks"}
            onChange={e => togglePerm(pg, e.target.checked)} />
          <span>{t(pg)}</span></label>;
      })}
    </div>
    <p className="mu mt">{t("empLoginNote")}</p>
    <div className="fx mt">
      <button type="button" className="btn btn-save" disabled={busy} onClick={save}>
        <Icon name="check" /> {busy ? t("working") : editId ? t("saveEmp") : t("addEmployee")}</button>
      <button type="button" className="btn btn-cancel" onClick={() => app.closeModal()}>{t("cancelBtn")}</button>
    </div>
  </>;
}

export function AccountEmployees() {
  const app = useApp();
  const a = acc();
  const [showPass, setShowPass] = useState(() => new Set());
  const togglePass = (id) => setShowPass(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const counts = (id) => ({
    open: accountTasksList().filter(tk => tk.employee_id === id && tk.status !== "done").length,
    done: accountTasksList().filter(tk => tk.employee_id === id && tk.status === "done").length,
  });
  const setActive = async (emp, active) => {
    try {
      const saved = await saveRow("employees", { active }, emp.id, EMP_NEW_COLS);
      a.employees = a.employees.map(e => e.id === emp.id ? { ...e, ...saved, active } : e);
      app.toast(t(active ? "loginActive" : "loginInactive"), active ? "success" : "warn");
      app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  const remove = async (id) => {
    try {
      await deleteRow("employees", id);
      a.employees = a.employees.filter(e => e.id !== id);
      a.tasks = a.tasks.map(x => x.employee_id === id ? { ...x, employee_id: null } : x);
      app.toast(t("empRemoved"), "delete"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  const openForm = (editId) =>
    app.openModal(<EmployeeForm key={(editId || "new") + "-" + Date.now()} editId={editId || null} />);
  return <>
    <div className="rg"><h3>{t("empList")} ({a.employees.length})</h3>
      {a.employees.length ? <div className="tw"><table className="emp-table">
        <thead><tr><th>{t("empName")}</th><th>{t("empType")}</th><th>{t("branch")}</th>
          <th>{t("usernameCol")}</th><th>{t("passwordCol")}</th><th>{t("permissions")}</th>
          <th className="num-c">{t("openTasks")}</th><th className="num-c">{t("doneTasks")}</th>
          <th></th></tr></thead>
        <tbody>{a.employees.map(e => {
          const c = counts(e.id);
          return <tr key={e.id} className={e.active === false ? "emp-inactive" : ""}>
            <td><b><NameCell name={e.name} /></b>
              {e.specialty ? <div className="mu" style={{ fontSize: ".88rem" }}>
                <Trunc text={e.specialty} cls="cell-trunc-sm" /></div> : null}
              {e.phone ? <div className="mu" dir="ltr" style={{ fontSize: ".85rem" }}>{e.phone}</div> : null}
              <div><span className={"ch " + (e.active === false ? "ch-red" : "ch-green")}>
                {e.active === false ? t("statusInactive") : t("statusActive")}</span></div></td>
            <td><span className="ch ch-blue">{C.empTypeLabel(e.type)}</span></td>
            <td><Trunc text={branchNameOf(e.branch_id)} cls="cell-trunc-sm" /></td>
            <td><code className="cred" dir="ltr">{e.username || "—"}</code></td>
            <td><div className="pw-cell">
              <code className="cred" dir="ltr">{showPass.has(e.id) ? (e.password || "—") : "••••"}</code>
              <button type="button" className="btn pw-eye" onClick={() => togglePass(e.id)}
                aria-label={showPass.has(e.id) ? t("hidePass") : t("showPass")}
                title={showPass.has(e.id) ? t("hidePass") : t("showPass")}><Icon name="eye" /></button>
            </div></td>
            <td><div className="pm-tags">
              {C.cleanPages(e.pages, e.type).map(pg =>
                <span key={pg} className="ch ch-green">{t(pg)}</span>)}
            </div></td>
            <td className="num-c"><b>{c.open}</b></td><td className="num-c"><b>{c.done}</b></td>
            <td><div className="ea">
              <button type="button" className="btn btn-edit" onClick={() => openForm(e.id)}>{t("editEmp")}</button>
              {e.active === false
                ? <button type="button" className="btn btn-save" onClick={() => setActive(e, true)}>{t("activate")}</button>
                : <button type="button" className="btn btn-cancel" onClick={() => setActive(e, false)}>{t("deactivate")}</button>}
              <button type="button" className="btn btn-danger" onClick={() => remove(e.id)}>
                <Icon name="trash" /> {t("deleteEmp")}</button>
            </div></td>
          </tr>;
        })}</tbody></table></div>
        : <Empty msg={t("startAddEmp")} />}
      <p className="mu mt">{t("empLoginNote")}</p>
    </div>
    <button type="button" className="btn btn-add btn-bl mt" onClick={() => openForm(null)}>
      <Icon name="employees" /> {t("addEmployee")}</button>
    <AccountResetRequests />
  </>;
}

function AccountResetRequests() {
  const app = useApp();
  const a = acc();
  const [resetId, setResetId] = useState(null);
  const [newPass, setNewPass] = useState("");
  const [busyId, setBusyId] = useState(null);
  const resets = accountResetRequests();
  const dropLocal = (username) => {
    a.passwordResets = a.passwordResets.filter(r => C.normU(r.username) !== C.normU(username));
  };
  const savePass = async (r) => {
    const pass = C.normD(newPass);
    if (pass.length < 4) { app.toast(t("passTooShort"), "warn"); return; }
    setBusyId(r.id);
    try {
      const saved = await saveRow("employees", { password: pass }, r.emp.id, EMP_NEW_COLS);
      if (!saved || saved.password !== pass) {
        app.toast(t("schemaOutdatedTitle"), "warn");
        setBusyId(null);
        return;
      }
      a.employees = a.employees.map(e => e.id === r.emp.id ? { ...e, password: pass } : e);
      await resolvePasswordResets(r.username, "done");
      dropLocal(r.username);
      setResetId(null); setNewPass("");
      app.toast(t("passResetDone"), "success");
      app.bump();
    } catch (ex) {
      app.toast(a.schemaOutdated ? t("schemaOutdatedTitle") : ((ex && ex.message) || t("authError")), "error");
    }
    setBusyId(null);
  };
  const reject = async (r) => {
    setBusyId(r.id);
    try {
      await resolvePasswordResets(r.username, "rejected");
      dropLocal(r.username);
      if (resetId === r.id) { setResetId(null); setNewPass(""); }
      app.toast(t("reqRejectedToast"), "warn");
      app.bump();
    } catch (ex) {
      app.toast(a.schemaOutdated ? t("schemaOutdatedTitle") : ((ex && ex.message) || t("authError")), "error");
    }
    setBusyId(null);
  };
  return <div className="rg mt" id="resetRequests">
    <h3>{t("resetRequests")} <span className="ch ch-amber">{resets.length}</span></h3>
    {resets.length ? <div className="tw"><table>
      <thead><tr><th>{t("empName")}</th><th>{t("user")}</th><th>{t("phonePlain")}</th>
        <th>{t("requestedAt")}</th><th></th></tr></thead>
      <tbody>{resets.map(r => <tr key={r.id}>
        <td><b><NameCell name={r.emp.name} /></b></td>
        <td dir="ltr"><code>{r.username}</code></td>
        <td dir="ltr">{r.phone || "—"}</td>
        <td>{fmtDateTime(r.created_at)}</td>
        <td>{resetId === r.id
          ? <div className="req-pass">
              <input type="text" dir="ltr" autoComplete="off" autoCapitalize="none"
                autoCorrect="off" spellCheck="false" placeholder={t("newPass")}
                aria-label={t("newPass")} value={newPass} autoFocus
                onChange={e => setNewPass(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") savePass(r); }} />
              <button type="button" className="btn btn-save btn-sm" disabled={busyId === r.id}
                onClick={() => savePass(r)}>{busyId === r.id ? t("working") : t("saveNewPass")}</button>
              <button type="button" className="btn btn-cancel btn-sm"
                onClick={() => { setResetId(null); setNewPass(""); }}>{t("cancelBtn")}</button>
            </div>
          : <div className="ea">
              <button type="button" className="btn btn-edit" disabled={busyId === r.id}
                onClick={() => { setResetId(r.id); setNewPass(""); }}>{t("setNewPass")}</button>
              <button type="button" className="btn btn-danger" disabled={busyId === r.id}
                onClick={() => reject(r)}>{t("rejectReq")}</button>
            </div>}</td>
      </tr>)}</tbody></table></div>
      : <p className="mu">{t("noResetReqs")}</p>}
  </div>;
}

const TaskStatusChip = ({ tk }) => tk.status === "done"
  ? <span className="ch ch-green"><Icon name="check" /> {t("doneStatus")}</span>
  : <span className="ch ch-amber">{t("inProgress")}</span>;

function AccTaskModal({ id }) {
  const app = useApp();
  const a = acc();
  const tk = a.tasks.find(x => x.id === id);
  const [note, setNote] = useState(() => t("doneStatus"));
  const [comment, setComment] = useState("");
  const noteRef = useRef(null);
  if (!tk) return null;
  const done = tk.status === "done";
  const emp = a.employees.find(e => e.id === tk.employee_id);
  const patch = async (p, msg, type) => {
    try {
      let saved;
      if (S.employee) {
        if (p.status !== "done") { app.toast(t("viewOnly"), "warn"); return; }
        const { status, json } = await employeeActionApi(S.empToken,
          { action: "complete-task", taskId: tk.id, note: p.completion_note || t("doneStatus") });
        if (status !== 200 || !json || !json.ok) throw new Error(t("authError"));
        saved = json.task;
        if (json.alert) a.alerts = a.alerts.map(x => x.id === json.alert.id ? json.alert : x);
      } else {
        saved = await updateRow("tasks", tk.id, p);
        if (p.status === "done" && tk.alert_id) {
          const al = a.alerts.find(x => x.id === tk.alert_id);
          if (al && al.status !== "resolved") {
            try { await persistAlert({ ...al, stored: true }, { status: "resolved" }); } catch (e) { }
          }
        }
      }
      a.tasks = a.tasks.map(x => x.id === tk.id ? saved : x);
      app.closeModal(); app.toast(msg, type); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  const confirm = () => {
    const n = note.trim();
    if (!n) {
      app.toast(t("doneNoteRequired"), "warn");
      noteRef.current && noteRef.current.focus();
      return;
    }
    patch({
      status: "done",
      completion_note: comment.trim() ? n + " — " + comment.trim() : n,
      completed_at: new Date().toISOString(),
    }, t("taskDoneToast"), "success");
  };
  const cell = (l, v) => <span key={l}><small>{l}</small><b>{v}</b></span>;
  return <>
    <div className="fx"><SevChip s={tk.priority} /><TaskStatusChip tk={tk} /></div>
    <h3>{tk.title}</h3>
    {tk.description ? <p className="mu">{tk.description}</p> : null}
    <div className="tm">
      {cell(t("assignee"), <NameCell name={empNameOf(tk.employee_id)} />)}
      {emp ? cell(t("empType"), C.empTypeLabel(emp.type)) : null}
      {cell(t("branchCol"), branchNameOf(tk.branch_id))}
      {cell(t("due"), tk.due_date ? C.fmtDateShort(tk.due_date) : t("noDue"))}
      {done && tk.completed_at ? cell(t("completedAt"), <span dir="ltr">{fmtDateTime(tk.completed_at)}</span>) : null}
    </div>
    {done ? <div className="dnb"><span className="dnc"><Icon name="check" /></span>
      <b>{tk.completion_note || t("doneStatus")}</b>
      {tk.completed_at ? <span className="mu">{t("completedAt")}: <span dir="ltr">{fmtDateTime(tk.completed_at)}</span></span> : null}
    </div> : null}
    {!done && (!S.employee || tk.employee_id === S.employee.id) ? <div className="cb">
      <label>{t("completeBox")}
        <input type="text" ref={noteRef} value={note} onChange={e => setNote(e.target.value)} /></label>
      <label>{t("completionComment")}
        <textarea rows="1" value={comment} onChange={e => setComment(e.target.value)}></textarea></label>
      <button type="button" className="btn btn-save" onClick={confirm}>
        <Icon name="check" /> {t("confirmDone")}</button>
    </div> : null}
    {done && !S.employee ? <div className="fx mt">
      <button type="button" className="btn btn-edit btn-sm"
        onClick={() => patch({ status: "open", completion_note: null, completed_at: null }, t("taskReopened"), "info")}>
        {t("reopen")}</button>
    </div> : null}
  </>;
}
const openAccTask = (app, id) =>
  app.openModal(<AccTaskModal key={id + "-" + Date.now()} id={id} />);

export function AccountTasks() {
  const { go } = useApp();
  const app = useApp();
  const a = acc();
  const [form, setForm] = useState({ title: "", desc: "", employeeId: "", priority: "medium", due: "", related: "", asset: "" });
  const [filter, setFilter] = useState("all");
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const titleRef = useRef(null);
  const set = (patch) => { setForm(f => ({ ...f, ...patch })); setErr(""); };
  const employeeId = a.employees.some(e => e.id === form.employeeId)
    ? form.employeeId : (a.employees[0] ? a.employees[0].id : "");
  const openAlerts = accountAlertsList().filter(x => x.status !== "resolved");
  const sevCls = { urgent: "sv1", medium: "sv2", low: "sv3" };
  const alertOpts = openAlerts.length
    ? [{ value: "", label: t("noAlert") },
      ...openAlerts.map(x => ({
        value: String(x.id), cls: sevCls[x.sev] || "sv2",
        label: t(x.sev) + " — " + x.title,
        sub: x.asset + (x.cost ? " · " + C.fmt(x.cost) + " " + t("jod") : ""),
      }))]
    : [{ value: "", label: t("noOpenAlerts") }];
  const pickAlert = (v) => {
    if (!v) {
      set({ related: (form.related || "").startsWith("alert:") ? "" : form.related });
      return;
    }
    const x = openAlerts.find(al => String(al.id) === String(v));
    if (!x) return;
    const desc = [
      x.detail ? t("alertDetail") + ": " + x.detail : "",
      x.action ? t("action") + ": " + x.action : "",
      x.asset ? t("assetCol") + ": " + x.asset : "",
      x.cost ? t("costCol") + ": " + C.fmt(x.cost) + " " + t("jod") : "",
    ].filter(Boolean).join("\n");
    set({ title: x.title, desc, related: "alert:" + x.id });
  };
  const relatedOpts = [{ value: "", label: t("relatedNone") },
    ...a.devices.map(d => ({ value: "device:" + d.id, label: d.name, sub: devTypeLabel(d.type) }))];
  const create = async () => {
    if (!form.title.trim()) {
      app.toast(t("taskTitleRequired"), "warn");
      titleRef.current && titleRef.current.focus();
      return;
    }
    if (!employeeId) { app.toast(t("noEmployees"), "warn"); return; }
    const rel = form.related || "";
    const relAlert = rel.startsWith("alert:")
      ? openAlerts.find(x => x.id === rel.slice(6)) : null;
    const relDevice = (form.asset || "").startsWith("device:") ? devById(form.asset.slice(7)) : null;
    const desc = [form.desc.trim(), relDevice ? relDevice.name : ""]
      .filter(Boolean).join(" — ") || (relAlert ? relAlert.title : "");
    setBusy(true);
    try {
      let out = null;
      if (relAlert) {
        out = await assignAlertTask(relAlert, employeeId, {
          title: form.title.trim(), description: desc || null,
          priority: form.priority, due_date: form.due || null,
          branch_id: relAlert.branch_id || (relDevice && relDevice.branch_id) || null,
        });
      } else {
        const candidate = {
          title: form.title.trim(), description: desc || null,
          employee_id: employeeId, priority: form.priority, status: "open",
          due_date: form.due || null,
          branch_id: (relDevice && relDevice.branch_id) || null,
        };
        const alertById = new Map(a.alerts.map(x => [x.id, x]));
        const dup = a.tasks.some(x => x.status !== "done" &&
          taskKeyOf(x, alertById) === taskKeyOf(candidate, alertById));
        if (dup) {
          app.toast(t("taskAlreadyAssigned"), "warn");
          setBusy(false);
          return;
        }
        const saved = await addRow("tasks", a.user, candidate);
        a.tasks = [...a.tasks, saved];
      }
      setForm({ title: "", desc: "", employeeId, priority: form.priority, due: "", related: "", asset: "" });
      app.toast(t(out && out.duplicate ? "taskAlreadyAssigned"
        : out && out.transferred ? "taskTransferred" : "assigned"),
        out && out.duplicate ? "warn" : "assign");
      app.bump();
    } catch (ex) { setErr((ex && ex.message) || t("authError")); }
    setBusy(false);
  };
  const remove = async (id) => {
    try {
      await deleteRow("tasks", id);
      a.tasks = a.tasks.filter(x => x.id !== id);
      app.toast(t("taskRemoved"), "delete"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  const list = accountTasksList().filter(tk => (!S.employee || tk.employee_id === S.employee.id) &&
    (filter === "all" || tk.status === filter || (filter === "open" && tk.status !== "done")));
  return <>
    {!S.employee && <div className="rg task-form"><h3>{t("createTask")}</h3>
      {err && <div className="emp-err" role="alert">{err}</div>}
      <div className="tf"><label>{t("pickAlert")}</label>
        <Dropdown options={alertOpts}
          value={(form.related || "").startsWith("alert:") ? form.related.slice(6) : ""}
          onPick={pickAlert} /></div>
      <div className="tf"><label>{t("taskTitle")}</label>
        <input type="text" ref={titleRef} value={form.title} placeholder={t("taskTitle")}
          onChange={e => set({ title: e.target.value })} /></div>
      <div className="tf"><label>{t("taskDesc")}</label>
        <textarea rows="2" value={form.desc} placeholder={t("taskDesc")}
          onChange={e => set({ desc: e.target.value })}></textarea></div>
      <div className="fg">
        <div><label>{t("assignee")}</label>
          {a.employees.length
            ? <Dropdown options={a.employees.map(e => ({
                value: e.id, label: e.name,
                sub: C.empTypeLabel(e.type) + " · " + branchNameOf(e.branch_id),
              }))} value={employeeId} onPick={v => set({ employeeId: v })} />
            : <Empty msg={t("startAddEmp")}>
                <button type="button" className="btn btn-add btn-sm"
                  onClick={() => go("employees")}>{t("addEmployee")}</button>
              </Empty>}
        </div>
        <div><label>{t("priority")}</label>
          <Dropdown options={[
            { value: "urgent", label: t("urgent"), cls: "sv1" },
            { value: "medium", label: t("medium"), cls: "sv2" },
            { value: "low", label: t("low"), cls: "sv3" },
          ]} value={form.priority} onPick={v => set({ priority: v })} />
        </div>
      </div>
      <div className="fg">
        <div><label>{t("dueDate")}</label>{" "}
          <DatePicker value={form.due} onChange={v => set({ due: v })} /></div>
        <div><label>{t("related")}</label>
          <Dropdown options={relatedOpts} value={form.asset || ""}
            onPick={v => set({ asset: v })} /></div>
      </div>
      <button type="button" className="btn btn-assign btn-bl"
        disabled={!a.employees.length || busy} onClick={create}>
        <Icon name="tasks" /> {busy ? t("working") : t("assignTask")}</button>
    </div>}
    <div className="rg mt">
      <div className="fx sp">
        <div><h3>{S.employee ? t("tasks") : t("tasksList")} <span className="ch ch-blue">{list.length}</span></h3></div>
        <Dropdown options={[
          { value: "all", label: t("all") },
          { value: "open", label: t("inProgress") },
          { value: "done", label: t("doneStatus") },
        ]} value={filter} onPick={setFilter} />
      </div>
      {list.length ? <div className="tw"><table>
        <thead><tr><th>#</th><th>{t("taskCol")}</th><th>{t("assignee")}</th>
          <th>{t("priority")}</th><th>{t("statusCol")}</th><th>{t("due")}</th><th></th></tr></thead>
        <tbody>{list.map((tk, i) =>
          <tr key={tk.id} className={"task-row-" + (tk.status === "done" ? "done" : (tk.priority || "medium"))}>
            <td>{i + 1}</td>
            <td><b><Trunc text={tk.title} cls="cell-trunc" /></b>
              {tk.description ? <div className="mu"><Trunc text={tk.description} cls="cell-trunc" /></div> : null}</td>
            <td><NameCell name={empNameOf(tk.employee_id)} /></td>
            <td><SevChip s={tk.priority} /></td>
            <td><TaskStatusChip tk={tk} /></td>
            <td>{tk.due_date ? C.fmtDateShort(tk.due_date) : t("noDue")}</td>
            <td><div className="ea">
              <button type="button" className="btn btn-view btn-sm"
                onClick={() => openAccTask(app, tk.id)}>{t("viewTask")}</button>
              {!S.employee && <button type="button" className="btn btn-icon btn-icon-danger"
                aria-label={t("deleteTask")} title={t("deleteTask")}
                onClick={() => remove(tk.id)}><Icon name="trash" /></button>}
            </div></td>
          </tr>)}
        </tbody></table></div>
      : <Empty msg={t("startTasks")} />}
    </div>
  </>;
}

function AccAlertModal({ alertId }) {
  const app = useApp();
  const a = acc();
  const alert = accountAlertsList().find(x => x.id === alertId);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState("");
  if (!alert) return null;
  const owner = a.employees.find(e => e.id === alert.employee_id);
  const assign = async () => {
    if (!pick || busy) return;
    setBusy(true);
    try {
      const out = await assignAlertTask(alert, pick, {});
      app.toast(t(out.duplicate ? "taskAlreadyAssigned"
        : out.transferred ? "taskTransferred" : "alertAssigned"),
        out.duplicate ? "warn" : "assign");
      app.bump();
      app.openModal(<AccAlertModal key={alertId + "-" + Date.now()} alertId={alertId} />);
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
    setBusy(false);
  };
  const setStatus = async (status, msg) => {
    setBusy(true);
    try {
      if (S.employee) {
        if (status !== "resolved" || !alert.stored) { app.toast(t("viewOnly"), "warn"); setBusy(false); return; }
        const out = await employeeActionApi(S.empToken, { action: "resolve-alert", alertId: alert.id });
        if (out.status !== 200 || !out.json || !out.json.ok) throw new Error(t("authError"));
        a.alerts = a.alerts.map(x => x.id === alert.id ? out.json.alert : x);
      } else await persistAlert(alert, { status });
      app.closeModal(); app.toast(msg, "success"); app.bump();
    } catch (ex) {
      app.toast(a.schemaOutdated ? t("schemaOutdatedTitle") : ((ex && ex.message) || t("authError")), "error");
    }
    setBusy(false);
  };
  return <>
    <div className="fx"><SevChip s={alert.sev} /><StatusChip s={alert.status} /></div>
    <h3>{alert.title}</h3>
    <p className="mu">{alert.asset} · {C.fmt(alert.cost)} {t("jod")}</p>
    {alert.detail ? <><h4>{t("cause")}</h4><p className="mu">{alert.detail}</p></> : null}
    {alert.action ? <><h4>{t("action")}</h4><p className="mu">{alert.action}</p></> : null}
    {!S.employee && <><label>{t("assignTo")} — {t("assignee")}</label>
    {owner ? <p className="mu">{t("ownerCol")}: {owner.name}</p> : null}
    {a.employees.length
      ? <>
        <Dropdown
          options={[{ value: "", label: t("chooseEmployee") },
            ...a.employees.map(e => ({
              value: e.id, label: e.name,
              sub: C.empTypeLabel(e.type) + " · " + branchNameOf(e.branch_id),
            }))]}
          value={pick}
          onPick={setPick} />
        <button type="button" className="btn btn-assign btn-bl mt"
          disabled={!pick || busy} onClick={assign}>
          <Icon name="tasks" /> {busy ? t("working") : t("assignTask")}</button>
      </>
      : <p className="mu">{t("noEmployees")}</p>}
    <p className="mu">{t("assignCreatesTask")}</p></>}
    <div className="fx mt">
      {alert.status !== "resolved"
        ? <button type="button" className="btn btn-save" disabled={busy}
            onClick={() => setStatus("resolved", t("alertResolved"))}>{t("resolve")}</button>
        : !S.employee && <button type="button" className="btn btn-edit" disabled={busy}
            onClick={() => setStatus("open", t("alertReopened"))}>{t("reopenAlert")}</button>}
    </div>
  </>;
}

export function AccountAlerts() {
  const { go } = useApp();
  const app = useApp();
  const a = acc();
  const [filter, setFilter] = useState("all");
  const list = accountAlertsList().filter(x => filter === "all" || x.sev === filter);
  return <div className="rg">
    <div className="fx sp"><div><h3>{t("alerts")}</h3></div>
      <Dropdown
        options={[
          { value: "all", label: t("all") + " — " + t("severity"), cls: "sv0" },
          { value: "urgent", label: t("urgent"), cls: "sv1" },
          { value: "medium", label: t("medium"), cls: "sv2" },
          { value: "low", label: t("low"), cls: "sv3" },
        ]}
        value={filter} onPick={setFilter} />
    </div>
    <p className="sub">{t("alertsGuidance")}</p>
    {list.length
      ? <div className="tw"><table>
          <thead><tr><th>{t("severity")}</th><th>{t("alertCol")}</th><th>{t("assetCol")}</th>
            <th>{t("costCol")}</th><th>{t("ownerCol")}</th><th>{t("statusCol")}</th></tr></thead>
          <tbody>{list.map(x =>
            <tr key={x.id} className="alert-row"
              onClick={() => app.openModal(<AccAlertModal key={x.id + "-" + Date.now()} alertId={x.id} />)}>
              <td><SevChip s={x.sev} /></td>
              <td><b><Trunc text={x.title} cls="cell-trunc" /></b></td>
              <td><Wrap text={x.asset} /></td>
              <td>{C.fmt(x.cost)} {t("jod")}</td>
              <td><NameCell name={x.employee_id ? empNameOf(x.employee_id) : t("unassigned")} /></td>
              <td><StatusChip s={x.status} /></td>
            </tr>)}
          </tbody>
        </table></div>
      : <div className="empty-ok"><span className="ps-ico"><Icon name="check" /></span>
          <b>{t("emptyAlerts")}</b>
          {!a.readings.length && <p className="mu">{t("alertsEmptySub")}</p>}
          {!a.readings.length && <button type="button" className="btn btn-add btn-sm mt"
            onClick={() => go("assets")}>{t("goReadings")}</button>}
        </div>}
  </div>;
}

const TYPE_CLS = { meter: "sv0", tank: "sv2", temp: "sv1", diesel: "sv2", gps: "sv3" };
const DEV_PREFIX = { meter: "EM", tank: "TL", temp: "TH", diesel: "DM", gps: "GPS" };
const connLabel = (k) => t(CONN_LABEL[k] || "connManual");

function Battery({ d }) {
  if (d.battery == null) return <span className="mu" title={t("wired")}>—</span>;
  const b = Math.max(0, Math.min(100, C.num(d.battery)));
  const c = b <= 20 ? "var(--r)" : b <= 40 ? "var(--a)" : "var(--g)";
  return <span className="bat-wrap">
    <span className="bar bat"><i style={{ width: b + "%", background: c }}></i></span>
    <b style={{ color: c }}>{Math.round(b)}%</b></span>;
}
function Signal({ d }) {
  if (d.signal == null || !isFinite(+d.signal)) return <span className="mu">—</span>;
  const sig = +d.signal;
  const bars = sig >= -65 ? 4 : sig >= -75 ? 3 : sig >= -88 ? 2 : 1;
  const c = bars >= 3 ? "var(--g)" : bars === 2 ? "var(--a)" : "var(--r)";
  return <span className="sig-wrap">
    <span className="sig" aria-hidden="true">
      {[5, 8, 11, 14].map((h, i) =>
        <i key={i} style={{ height: h + "px", ...(i < bars ? { background: c } : {}) }}></i>)}
    </span>
    <span dir="ltr">{sig} dBm</span></span>;
}

function DeviceKeyPanel({ deviceId, deviceKey, name }) {
  const app = useApp();
  const copy = async (text) => {
    const ok = await C.copyText(text);
    app.toast(ok ? t("copied") : t("copyManual"), ok ? "success" : "warn");
  };
  const curl = C.deviceCurl(deviceId, deviceKey);
  return <>
    <h3>{t("deviceKeyTitle")}</h3>
    <p className="mu">{name} · {t("savedSupabaseOnly")}</p>
    <label>{t("deviceIdLabel")}</label>
    <div className="fx"><code dir="ltr" style={{ wordBreak: "break-all" }}>{deviceId}</code>
      <button type="button" className="btn btn-view btn-sm" onClick={() => copy(deviceId)}>{t("copyBtn")}</button></div>
    {deviceKey ? <>
      <label>{t("deviceKeyLabel")}</label>
      <div className="fx"><code dir="ltr" style={{ wordBreak: "break-all" }}>{deviceKey}</code>
        <button type="button" className="btn btn-view btn-sm" onClick={() => copy(deviceKey)}>{t("copyBtn")}</button></div>
      <p className="mu">{t("keyOnceWarn")}</p>
    </> : null}
    <label>{t("curlExample")}</label>
    <pre dir="ltr" style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: ".82rem" }}>{curl}</pre>
    <div className="fx mt">
      <button type="button" className="btn btn-view" onClick={() => copy(curl)}>{t("copyBtn")}</button>
      <button type="button" className="btn btn-save" onClick={() => app.closeModal()}>{t("closeBtn")}</button>
    </div>
  </>;
}

function DeviceForm({ editId }) {
  const app = useApp();
  const a = acc();
  const existing = editId ? devById(editId) : null;
  const [form, setForm] = useState(() => existing ? {
    name: existing.name, type: existing.type || "meter",
    connection: existing.connection || "manual",
    branchId: existing.branch_id || "", serial: existing.serial || "",
    interval: String(existing.interval_min != null ? existing.interval_min : 5),
    assetName: existing.asset_name || "",
    min: existing.min_value != null ? String(existing.min_value) : "",
    max: existing.max_value != null ? String(existing.max_value) : "",
    scale: String(existing.multiplier != null ? existing.multiplier : 1),
    reading: existing.last_reading || "",
  } : {
    name: "", type: "meter", connection: "http",
    branchId: a.branches[0] ? a.branches[0].id : "", serial: "",
    interval: "5", assetName: "", min: "", max: "", scale: "1", reading: "",
  });
  const [adminKeyIn, setAdminKeyIn] = useState(() => C.getAdminKey());
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  useEffect(() => { nameRef.current && nameRef.current.focus(); }, []);
  if (editId && !existing) return null;
  const set = (patch) => { setForm(f => ({ ...f, ...patch })); setError(""); };
  const numField = (label, key, ph) => <div><label>{label}</label>
    <input type="text" dir="ltr" inputMode="decimal" autoComplete="off"
      placeholder={ph || "0"} value={form[key]} onChange={e => set({ [key]: e.target.value })} /></div>;
  const save = async () => {
    if (busy) return;
    if (!form.name.trim()) { setError(t("devNameRequired")); nameRef.current && nameRef.current.focus(); return; }
    let serial = form.serial.trim().toUpperCase();
    if (serial && a.devices.some(d => (d.serial || "").toUpperCase() === serial && d.id !== editId)) {
      setError(t("serialTaken")); return;
    }
    const interval = C.parseTypedNum(form.interval);
    if (!isFinite(interval) || interval <= 0) { setError(t("intervalBad")); return; }
    const scale = C.parseTypedNum(form.scale);
    if (!isFinite(scale) || scale === 0) { setError(t("scaleBad")); return; }
    const min = form.min.trim() === "" ? null : C.parseTypedNum(form.min);
    const max = form.max.trim() === "" ? null : C.parseTypedNum(form.max);
    if ((min !== null && !isFinite(min)) || (max !== null && !isFinite(max))) { setError(t("rangeBad")); return; }
    if (min !== null && max !== null && min >= max) { setError(t("rangeBad")); return; }
    if (!serial) {
      do { serial = DEV_PREFIX[form.type] + "-" + Math.floor(1000 + Math.random() * 9000); }
      while (a.devices.some(d => d.serial === serial));
    }
    const manual = form.connection === "manual";
    const val = manual ? C.parseTypedNum(form.reading) : NaN;
    const hasVal = manual && isFinite(val);
    const row = {
      name: form.name.trim(), type: form.type, branch_id: form.branchId || null,
      serial, unit: DEV_UNITS[form.type],
      connection: form.connection, interval_min: Math.round(interval),
      min_value: min, max_value: max, multiplier: scale,
      asset_name: form.assetName.trim() || null,
      last_reading: hasVal ? String(val) : (existing ? existing.last_reading : null),
      last_seen: hasVal ? new Date().toISOString() : (existing ? existing.last_seen || null : null),
      status: hasVal ? "online" : "offline",
    };
    setBusy(true);
    try {
      const saved = await saveRow("devices", row, editId, DEV_NEW_COLS);
      const merged = { ...saved, ...row, id: saved.id };
      if (editId) a.devices = a.devices.map(d => d.id === editId ? merged : d);
      else a.devices = [...a.devices, merged];
      if (hasVal && !editId) {
        try {
          const kind = (form.type === "diesel" || form.type === "tank") ? "diesel" : "electricity";
          const reading = await addRow("readings", a.user, {
            branch_id: form.branchId || null, device_id: saved.id, kind,
            value: val, cost: Math.round(estCost(kind, val) * 100) / 100,
            recorded_on: todayIso(),
          });
          if (!a.readings.some(r => readingKeyOf(r) === readingKeyOf(reading)))
            a.readings = [...a.readings, reading];
          sortReadings();
        } catch (e) { }
      }
      if (!editId && adminKeyIn.trim()) {
        C.setAdminKey(adminKeyIn.trim());
        try {
          const remote = await C.createDeviceRemote({
            name: row.name, type: row.type, serial, unit: row.unit,
            connection: row.connection, interval_min: row.interval_min,
            min_value: min, max_value: max, multiplier: scale,
            facility: companyName(), branch: branchNameOf(form.branchId),
            asset_id: row.asset_name,
          });
          try {
            const linked = await saveRow("devices", { remote_id: remote.deviceId }, saved.id, ["remote_id"]);
            a.devices = a.devices.map(d => d.id === saved.id ? { ...d, ...linked, remote_id: remote.deviceId } : d);
          } catch (e) {
            a.devices = a.devices.map(d => d.id === saved.id ? { ...d, remote_id: remote.deviceId } : d);
          }
          app.toast(t("deviceSaved"), "success"); app.bump();
          app.openModal(<DeviceKeyPanel deviceId={remote.deviceId}
            deviceKey={remote.deviceKey} name={row.name} />);
          setBusy(false);
          return;
        } catch (e) {
          app.toast(t("apiNotAvailable"), "warn");
        }
      }
      app.toast(editId ? t("deviceUpdated") : t("deviceSaved"), "success");
      app.closeModal(); app.bump();
    } catch (ex) { setError((ex && ex.message) || t("authError")); }
    setBusy(false);
  };
  return <>
    <h3>{editId ? t("editDevice") + " — " + form.name : t("addDevice")}</h3>
    {error ? <div className="emp-err" role="alert">{error}</div> : null}
    <div><label>{t("devName")}</label>
      <input type="text" ref={nameRef} value={form.name} placeholder={t("devNamePh")}
        onChange={e => set({ name: e.target.value })} /></div>
    <div className="fg">
      <div><label>{t("devType")}</label>
        <Dropdown value={form.type} onPick={v => set({ type: v })}
          options={C.DEV_TYPES.map(k => ({ value: k, label: devTypeLabel(k), cls: TYPE_CLS[k] }))} /></div>
      <div><label>{t("connType")}</label>
        <Dropdown value={form.connection} onPick={v => set({ connection: v })}
          options={(C.DEV_CONN || ["http", "mqtt", "modbus_gateway", "manual"])
            .map(k => ({ value: k, label: connLabel(k) }))} /></div>
    </div>
    <div className="fg">
      <div><label>{t("branchCol")}</label>
        <Dropdown value={form.branchId} onPick={v => set({ branchId: v })}
          options={[{ value: "", label: t("noBranchYet") },
            ...a.branches.map(b => ({ value: b.id, label: b.name }))]} /></div>
      {numField(t("intervalMin"), "interval", "5")}
    </div>
    <div className="fg">
      <div><label>{t("linkedAsset")}</label>
        <input type="text" value={form.assetName} placeholder={t("assetNone")}
          onChange={e => set({ assetName: e.target.value })} /></div>
      <div><label>{t("serial")}</label>
        <input type="text" dir="ltr" value={form.serial} placeholder={t("serialPh")}
          autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          onChange={e => set({ serial: e.target.value })} /></div>
    </div>
    <div className="fg">
      {numField(t("minVal"), "min")}
      {numField(t("maxVal"), "max")}
    </div>
    <div className="fg">
      {numField(t("scaleFactor"), "scale", "1")}
      <div></div>
    </div>
    {form.connection === "manual" ? <>
      <label>{t("lastReading")}</label>
      <div className="dev-read">
        <input type="text" dir="ltr" inputMode="decimal" placeholder="0" value={form.reading}
          onChange={e => set({ reading: e.target.value })} />
        <span className="ch ch-blue" dir="ltr">{DEV_UNITS[form.type]}</span>
      </div>
    </> : <p className="mu">{t("manualReadingOnly")}</p>}
    {!editId ? <div><label>{t("adminKey")}</label>
      <input type="password" dir="ltr" autoComplete="off" value={adminKeyIn}
        placeholder={t("adminKeyPh")} onChange={e => setAdminKeyIn(e.target.value)} />
      <p className="mu">{t("deviceApiSub")}</p></div> : null}
    <div className="fx mt">
      <button type="button" className="btn btn-save" disabled={busy} onClick={save}>
        <Icon name="check" /> {busy ? t("savingDevice") : editId ? t("saveChanges") : t("addDevice")}</button>
      <button type="button" className="btn btn-cancel" disabled={busy}
        onClick={() => app.closeModal()}>{t("cancelBtn")}</button>
    </div>
  </>;
}

function AccDeviceModal({ id }) {
  const app = useApp();
  const a = acc();
  const d = devById(id);
  const [chosen, setChosen] = useState(() => (a.employees[0] || {}).id || "");
  const [maintBusy, setMaintBusy] = useState(false);
  if (!d) return null;
  const st = deviceStatus(d);
  const v = deviceLastValue(d);
  const seen = deviceLastSeen(d);
  const hist = deviceReadings(d).slice(-24).map(r => +r.value);
  const cell = (l, val) => <span key={l}><small>{l}</small><b>{val}</b></span>;
  const assign = async () => {
    if (maintBusy) return;
    if (!a.employees.some(e => e.id === chosen)) { app.toast(t("noEmployees"), "warn"); return; }
    const candidate = {
      title: bi("صيانة جهاز: " + d.name, "Device maintenance: " + d.name),
      description: (d.serial || "") + " — " + branchNameOf(d.branch_id),
      employee_id: chosen,
      priority: st === "offline" ? "urgent" : st === "intermittent" ? "medium" : "low",
      status: "open", branch_id: d.branch_id || null,
    };
    const dup = a.tasks.some(x => x.status !== "done" &&
      normText(x.title) === normText(candidate.title) && x.employee_id === chosen);
    if (dup) { app.toast(t("taskAlreadyAssigned"), "warn"); return; }
    setMaintBusy(true);
    try {
      const task = await addRow("tasks", a.user, candidate);
      a.tasks = [...a.tasks, task];
      app.closeModal(); app.toast(t("taskAssigned"), "assign"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
    setMaintBusy(false);
  };
  return <>
    <div className="fx"><DevStatusChip s={st} />
      <span className="ch ch-blue">{devTypeLabel(d.type)}</span>
      <span className="ch ch-green">{t("realBadge")}</span></div>
    <h3>{d.name}</h3>
    {d.serial ? <p className="mu" dir="ltr">{d.serial}</p> : null}
    <div className="tm">
      {cell(t("locCol"), branchNameOf(d.branch_id))}
      {cell(t("lastReading"), <span dir="ltr">{v != null ? C.fmt(v) + " " + (d.unit || DEV_UNITS[d.type] || "") : "—"}</span>)}
      {cell(t("lastContact"), seen ? C.agoLabel(Math.round((Date.now() - seen) / 60000)) : t("noContact"))}
      {cell(t("battery"), d.battery == null ? t("wired") : Math.round(Math.max(0, Math.min(100, C.num(d.battery)))) + "%")}
      {cell(t("signal"), <span dir="ltr">{d.signal != null ? d.signal + " dBm" : "—"}</span>)}
      {cell(t("connType"), connLabel(d.connection || "manual"))}
      {cell(t("intervalMin"), C.fmt(d.interval_min != null ? d.interval_min : 5))}
      {d.asset_name ? cell(t("linkedAsset"), d.asset_name) : null}
      {(d.min_value != null || d.max_value != null)
        ? cell(t("deviceRangeNote"), <span dir="ltr">{d.min_value != null ? d.min_value : "—"} … {d.max_value != null ? d.max_value : "—"}</span>)
        : null}
    </div>
    <h4 className="nt-h">{t("recentReadings")} <span className="mu" dir="ltr">({d.unit || DEV_UNITS[d.type] || ""})</span></h4>
    <Sparkline data={hist}
      color={st === "offline" ? "var(--r)" : st === "intermittent" ? "var(--a)" : "var(--g)"} />
    <label>{t("assignee")}</label>
    {a.employees.length
      ? <Dropdown value={chosen} onPick={setChosen}
          options={a.employees.map(e => ({
            value: e.id, label: e.name,
            sub: C.empTypeLabel(e.type) + " · " + branchNameOf(e.branch_id),
          }))} />
      : <p className="mu">{t("noEmployees")}</p>}
    <p className="mu">{t("maintAssignNote")}</p>
    <div className="fx mt">
      <button type="button" className="btn btn-assign" disabled={!a.employees.length || maintBusy} onClick={assign}>
        <Icon name="tasks" /> {t("assignMaint")}</button>
      <button type="button" className="btn btn-edit"
        onClick={() => app.openModal(<DeviceForm key={d.id + "-" + Date.now()} editId={d.id} />)}>
        {t("editDevice")}</button>
    </div>
  </>;
}

export function AccountDevices() {
  const { go } = useApp();
  const app = useApp();
  const a = acc();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const all = a.devices.map(d => ({ d, st: deviceStatus(d) }));
  const q = query.trim().toLowerCase();
  const list = all.filter(({ d, st }) =>
    (statusFilter === "all" || st === statusFilter) &&
    (typeFilter === "all" || d.type === typeFilter) &&
    (!q || d.name.toLowerCase().includes(q) || (d.serial || "").toLowerCase().includes(q) ||
      branchNameOf(d.branch_id).toLowerCase().includes(q) ||
      (d.asset_name || "").toLowerCase().includes(q)));
  const count = (fn) => all.filter(fn).length;
  const cards = [
    [t("devTotal"), all.length, "var(--sensor)"],
    [t("devOnline"), count(x => x.st === "online"), "var(--g)"],
    [t("devInter"), count(x => x.st === "intermittent"), "var(--a)"],
    [t("devOffline"), count(x => x.st === "offline"), "var(--r)"],
    [t("devLowBat"), count(x => x.d.battery != null && x.d.battery <= 20), "var(--r)"],
  ];
  const openAdd = () => app.openModal(<DeviceForm key={"new-" + Date.now()} editId={null} />);
  const remove = async (e, id) => {
    e.stopPropagation();
    try {
      await deleteRow("devices", id);
      a.devices = a.devices.filter(d => d.id !== id);
      a.readings = a.readings.map(r => r.device_id === id ? { ...r, device_id: null } : r);
      app.toast(t("deviceRemoved"), "delete"); app.bump();
    } catch (ex) { app.toast((ex && ex.message) || t("authError"), "error"); }
  };
  return <>
    <div className="grid grid-kpi sensor-sum">
      {cards.map((c, i) => <div className="rg kpi" key={i} style={{ "--ac": c[2] }}>
        <div className="k-label">{c[0]}</div><div className="k-value">{C.fmt(c[1])}</div>
        <div className="k-delta mu"></div></div>)}
    </div>
    <div className="rg mt">
      <div className="fx sp">
        <div><h3>{t("sensors")}</h3><p className="sub">{list.length} / {all.length}</p></div>
        <button type="button" className="btn btn-add" onClick={openAdd}>
          <Icon name="sensors" /> {t("addDevice")}</button>
      </div>
      {!a.branches.length && <p className="mu">{t("addBranchFirst")}
        {" "}<button type="button" className="lk" onClick={() => go("branches")}>{t("goBranches")}</button></p>}
      <div className="sensor-tools">
        <input type="search" value={query} placeholder={t("searchDevice")}
          aria-label={t("searchDevice")} onChange={e => setQuery(e.target.value)} />
        <Dropdown value={statusFilter} onPick={setStatusFilter}
          options={[{ value: "all", label: t("allStatus"), cls: "sv0" },
            { value: "online", label: t("devOnline"), cls: "sv3" },
            { value: "intermittent", label: t("devInter"), cls: "sv2" },
            { value: "offline", label: t("devOffline"), cls: "sv1" }]} />
        <Dropdown value={typeFilter} onPick={setTypeFilter}
          options={[{ value: "all", label: t("allTypes"), cls: "sv0" },
            ...C.DEV_TYPES.map(k => ({ value: k, label: devTypeLabel(k), cls: TYPE_CLS[k] }))]} />
      </div>
      {list.length
        ? <div className="tw"><table className="sensor-table">
          <thead><tr><th>{t("deviceCol")}</th><th>{t("devType")}</th><th>{t("locCol")}</th>
            <th>{t("statusCol")}</th><th>{t("lastReading")}</th><th>{t("lastContact")}</th>
            <th>{t("battery")}</th><th>{t("signal")}</th><th></th></tr></thead>
          <tbody>{list.map(({ d, st }) => {
            const v = deviceLastValue(d);
            const seen = deviceLastSeen(d);
            return <tr className="alert-row" key={d.id}
              onClick={() => app.openModal(<AccDeviceModal key={d.id + "-" + Date.now()} id={d.id} />)}>
              <td><b><Wrap text={d.name} /></b>
                <div className="mu" dir="ltr" style={{ fontSize: ".85rem" }}>{d.serial || ""}</div></td>
              <td><span className="ch ch-blue">{devTypeLabel(d.type)}</span></td>
              <td><PrimarySub main={branchNameOf(d.branch_id)} sub={d.asset_name || connLabel(d.connection || "manual")} /></td>
              <td><DevStatusChip s={st} /></td>
              <td><b dir="ltr">{v != null ? C.fmt(v) + " " + (d.unit || DEV_UNITS[d.type] || "") : "—"}</b></td>
              <td>{seen ? C.agoLabel(Math.round((Date.now() - seen) / 60000)) : t("noContact")}</td>
              <td><Battery d={d} /></td>
              <td><Signal d={d} /></td>
              <td><button type="button" className="btn btn-icon btn-icon-danger"
                aria-label={t("deleteEmp")} title={t("deleteEmp")}
                onClick={e => remove(e, d.id)}><Icon name="trash" /></button></td>
            </tr>;
          })}</tbody>
        </table></div>
        : (all.length
          ? <p className="mu">{t("noDevices")}</p>
          : <Empty msg={t("startAddDev")}>
              <button type="button" className="btn btn-add btn-sm" onClick={openAdd}>{t("addDevice")}</button>
            </Empty>)}
    </div>
  </>;
}

function reportAccountData(period) {
  const days = period === "d7" ? 7 : period === "d90" ? 90 : 30;
  const st = periodStats(days, 0);
  const a = acc();
  const alerts = accountAlertsList().filter(x => x.status !== "resolved")
    .slice(0, 5);
  const assetRows = (types) => a.devices.filter(d => types.includes(d.type)).map(d => {
    const v = deviceLastValue(d);
    const st2 = deviceStatus(d);
    return {
      name: d.name + (d.asset_name ? " — " + d.asset_name : ""),
      details: (v != null ? C.fmt(v) + " " + (d.unit || DEV_UNITS[d.type] || "") : "—") +
        " · " + branchNameOf(d.branch_id),
      status: devStatusLabel(st2),
      pct: d.type === "tank" && v != null ? Math.max(0, Math.min(100, v)) : null,
    };
  });
  return {
    period, days, st, alerts,
    company: companyName(),
    issued: new Date().toLocaleDateString(C.loc(), { dateStyle: "long" }),
    kpis: [
      { label: t("monthlyCost"), value: Math.round(st.cost), unit: t("jod"), color: "#2C5A79" },
      { label: t("detectedWaste"), value: Math.round(st.waste), unit: t("jod"), color: "#B9821E" },
      { label: t("expectedSaving"), value: Math.round(st.saving), unit: t("jod"), color: "#2F9155" },
      { label: t("activeAlerts"), value: accountOpenAlertsCount(), unit: t("alertUnit"), color: "#C03221" },
    ],
    groups: [
      { title: t("tanks"), color: "#1F7A6D", rows: assetRows(["tank"]) },
      { title: t("generators"), color: "#264653", rows: assetRows(["diesel"]) },
      { title: t("fleet"), color: "#3E6E8E", rows: assetRows(["gps"]) },
    ],
  };
}

function drawAccountReportCanvas(d) {
  const W = 1240, H = 1754, M = 70, R = W - M, L = M, CW = W - 2 * M;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  const F = (w, s) => w + " " + s + "px \"Alexandria\",\"Helvetica Neue\",Helvetica,Arial,\"Segoe UI\",Tahoma,\"Noto Sans Arabic\",sans-serif";
  const rtl = C.ar();
  const rr = (x, y, w, h) => { c.beginPath(); c.rect(x, y, w, h); };
  const tx = (txt, x, y) => { c.direction = rtl ? "rtl" : "ltr"; c.textAlign = rtl ? "right" : "left"; c.fillText(txt, x, y); };
  const txEnd = (txt, x, y) => { c.direction = rtl ? "rtl" : "ltr"; c.textAlign = rtl ? "left" : "right"; c.fillText(txt, x, y); };
  const txC = (txt, x, y) => { c.direction = rtl ? "rtl" : "ltr"; c.textAlign = "center"; c.fillText(txt, x, y); };
  const wrap = (txt, maxW) => {
    const words = String(txt).split(/\s+/), lines = []; let line = "";
    words.forEach(w => {
      const test = line ? line + " " + w : w;
      if (c.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  };
  const section = (y, title) => {
    c.fillStyle = "#2A9D8F"; c.fillRect(rtl ? R - 6 : L, y, 6, 34);
    c.fillStyle = "#111827"; c.font = F(700, 31); tx(title, rtl ? R - 20 : L + 20, y + 27);
    return y + 52;
  };
  const tableHead = (y, cols) => {
    c.fillStyle = "#264653"; rr(L, y, CW, 54); c.fill();
    c.fillStyle = "#FFFFFF"; c.font = F(700, 25);
    cols.forEach(col => {
      if (col.c) txC(col.h, col.x + col.w / 2, y + 37);
      else tx(col.h, rtl ? col.x + col.w - 18 : col.x + 18, y + 37);
    });
    return y + 54;
  };
  const rowLine = (y, h, i) => {
    if (i % 2) { c.fillStyle = "#F3F4F6"; c.fillRect(L, y, CW, h); }
    c.strokeStyle = "#E5E7EB"; c.lineWidth = 1; c.beginPath();
    c.moveTo(L, y + h); c.lineTo(R, y + h); c.stroke();
  };
  const SEV_STYLE = { urgent: ["#FBE9E7", "#C03221"], medium: ["#FBF0D9", "#8A5A00"], low: ["#E3F2E7", "#2F9155"] };

  c.fillStyle = "#FFFFFF"; c.fillRect(0, 0, W, H);
  c.fillStyle = "#264653"; c.fillRect(0, 0, W, 158);
  c.fillStyle = "#2A9D8F"; c.fillRect(0, 158, W, 6);
  c.fillStyle = "#FFFFFF"; c.font = F(700, 42); tx(t("repTitle"), rtl ? R : L, 74);
  c.fillStyle = "#C7D8DC"; c.font = F(400, 25);
  tx(t("companyName") + ": " + d.company + " · " + t("period") + ": " + t(d.period), rtl ? R : L, 122);
  c.direction = "ltr"; c.textAlign = rtl ? "left" : "right";
  const lx = rtl ? L : R - 56;
  c.fillStyle = "#31404F"; rr(lx, 28, 56, 56); c.fill();
  c.strokeStyle = "#E5E7EB"; c.lineWidth = 3; c.beginPath();
  c.moveTo(lx + 28, 36); c.bezierCurveTo(lx + 35, 45, lx + 40, 50, lx + 40, 58);
  c.arc(lx + 28, 58, 12, 0, Math.PI); c.bezierCurveTo(lx + 16, 50, lx + 21, 45, lx + 28, 36); c.stroke();
  c.fillStyle = "#2A9D8F"; c.beginPath();
  c.moveTo(lx + 31, 48); c.lineTo(lx + 23, 62); c.lineTo(lx + 28, 62); c.lineTo(lx + 26, 71);
  c.lineTo(lx + 35, 58); c.lineTo(lx + 30, 58); c.closePath(); c.fill();
  c.fillStyle = "#FFFFFF"; c.font = F(700, 30); c.fillText("ReturnTrue", rtl ? L : R, 116);

  let y = section(196, t("repInfo"));
  c.fillStyle = "#F3F4F6"; rr(L, y, CW, 138); c.fill();
  c.strokeStyle = "#D8E2E4"; rr(L, y, CW, 138); c.stroke();
  const info = [[t("companyName"), d.company], [t("period"), t(d.period)], [t("issued"), d.issued]];
  info.forEach((r, i) => {
    const ry = y + 44 + i * 44;
    c.fillStyle = "#6B7280"; c.font = F(600, 25); tx(r[0], rtl ? R - 24 : L + 24, ry);
    c.fillStyle = "#111827"; c.font = F(700, 26); txEnd(r[1], rtl ? L + 24 : R - 24, ry);
  });
  y += 168;

  y = section(y, t("kpis"));
  const kCols = rtl
    ? [{ h: t("kpis"), x: L + 560, w: 540 }, { h: t("valueCol"), x: L + 200, w: 340, c: 1 }, { h: t("unitCol"), x: L, w: 180, c: 1 }]
    : [{ h: t("kpis"), x: L, w: 540 }, { h: t("valueCol"), x: L + 560, w: 340, c: 1 }, { h: t("unitCol"), x: L + 920, w: 180, c: 1 }];
  y = tableHead(y, kCols);
  d.kpis.forEach((k, i) => {
    const h = 56; rowLine(y, h, i);
    c.fillStyle = k.color; c.beginPath();
    c.arc(rtl ? R - 26 : L + 26, y + h / 2, 8, 0, 7); c.fill();
    c.fillStyle = "#111827"; c.font = F(600, 27); tx(k.label, rtl ? R - 52 : L + 52, y + 37);
    c.fillStyle = k.color; c.font = F(700, 32); txC(C.fmt(k.value), kCols[1].x + kCols[1].w / 2, y + 39);
    c.fillStyle = "#6B7280"; c.font = F(400, 24); txC(k.unit, kCols[2].x + kCols[2].w / 2, y + 37);
    y += h;
  });
  y += 28;

  y = section(y, t("topAlerts"));
  const aW = [130, 440, 210, 180, 140];
  const aHeads = [t("severity"), t("alertCol"), t("assetCol"), t("ownerCol"), t("costCol")];
  let ax = rtl ? R : L;
  const aCols = aW.map((w, i) => { const col = { h: aHeads[i], x: rtl ? ax - w : ax, w, c: i === 0 || i === 4 }; ax += rtl ? -w : w; return col; });
  y = tableHead(y, aCols);
  if (!d.alerts.length) {
    c.fillStyle = "#6B7280"; c.font = F(400, 26); tx(t("noAlerts"), rtl ? R - 18 : L + 18, y + 44); y += 66;
  }
  d.alerts.forEach((al, i) => {
    c.font = F(600, 25);
    const lines = wrap(al.title, aCols[1].w - 36).slice(0, 2);
    const h = Math.max(60, lines.length * 32 + 22); rowLine(y, h, i);
    const [bg, fg] = SEV_STYLE[al.sev] || SEV_STYLE.medium;
    c.fillStyle = bg; rr(aCols[0].x + 12, y + h / 2 - 20, aCols[0].w - 24, 40); c.fill();
    c.fillStyle = fg; c.font = F(700, 24); txC(t(al.sev), aCols[0].x + aCols[0].w / 2, y + h / 2 + 9);
    c.fillStyle = "#111827"; c.font = F(600, 25);
    lines.forEach((ln, j) => tx(ln, rtl ? aCols[1].x + aCols[1].w - 18 : aCols[1].x + 18,
      y + h / 2 - (lines.length - 1) * 17 + 9 + j * 34));
    c.font = F(400, 25);
    tx(al.asset, rtl ? aCols[2].x + aCols[2].w - 18 : aCols[2].x + 18, y + h / 2 + 9);
    tx(al.employee_id ? empNameOf(al.employee_id) : t("unassigned"),
      rtl ? aCols[3].x + aCols[3].w - 18 : aCols[3].x + 18, y + h / 2 + 9);
    c.fillStyle = "#111827"; c.font = F(700, 26);
    txC(C.fmt(al.cost) + " " + t("jod"), aCols[4].x + aCols[4].w / 2, y + h / 2 + 9);
    y += h;
  });
  y += 28;

  y = section(y, t("assetsSum"));
  const colW = (CW - 32) / 3;
  const maxRows = Math.max(1, ...d.groups.map(g => g.rows.length));
  const rowH = 84, boxH = 54 + maxRows * rowH + 10;
  d.groups.forEach((g, gi) => {
    const gx = rtl ? R - colW - gi * (colW + 16) : L + gi * (colW + 16);
    c.fillStyle = "#FFFFFF"; rr(gx, y, colW, boxH); c.fill();
    c.strokeStyle = "#D8E2E4"; rr(gx, y, colW, boxH); c.stroke();
    c.fillStyle = g.color; c.fillRect(gx, y, colW, 54);
    c.fillStyle = "#FFFFFF"; c.font = F(700, 26);
    c.direction = rtl ? "rtl" : "ltr"; c.textAlign = rtl ? "right" : "left";
    c.fillText(g.title, rtl ? gx + colW - 18 : gx + 18, y + 37);
    c.font = F(700, 24); c.textAlign = rtl ? "left" : "right";
    c.fillText(C.fmt(g.rows.length), rtl ? gx + 18 : gx + colW - 18, y + 37);
    if (!g.rows.length) {
      c.fillStyle = "#6B7280"; c.font = F(400, 22);
      tx(t("noDataYet"), rtl ? gx + colW - 18 : gx + 18, y + 96);
    }
    g.rows.forEach((r, i) => {
      const ry = y + 54 + i * rowH;
      if (i) {
        c.strokeStyle = "#E4EAF0"; c.beginPath();
        c.moveTo(gx + 14, ry); c.lineTo(gx + colW - 14, ry); c.stroke();
      }
      c.fillStyle = "#111827"; c.font = F(600, 22);
      const nl = wrap(r.name, colW - 36).slice(0, 2);
      nl.forEach((ln, j) => tx(ln, rtl ? gx + colW - 18 : gx + 18, ry + 26 + j * 25));
      c.fillStyle = "#5B6B72"; c.font = F(400, 20);
      wrap(r.details + " · " + r.status, colW - 36).slice(0, 1)
        .forEach(ln => tx(ln, rtl ? gx + colW - 18 : gx + 18, ry + 26 + nl.length * 25 + 4));
      if (r.pct != null) {
        const bw = colW - 36, bx = gx + 18, by = ry + rowH - 8;
        c.fillStyle = "#E4EAF0"; c.fillRect(bx, by, bw, 6);
        c.fillStyle = r.pct < 25 ? "#C03221" : r.pct < 55 ? "#B9821E" : "#2A9D8F";
        c.fillRect(rtl ? bx + bw * (1 - r.pct / 100) : bx, by, bw * r.pct / 100, 6);
      }
    });
  });
  y += boxH + 30;

  c.strokeStyle = "#E5E7EB"; c.beginPath(); c.moveTo(L, H - 118); c.lineTo(R, H - 118); c.stroke();
  c.fillStyle = "#6B7280"; c.font = F(600, 24); tx(t("reportFootAcc"), rtl ? R : L, H - 72);
  c.direction = "ltr"; c.textAlign = rtl ? "left" : "right"; c.font = F(400, 23);
  c.fillText("ReturnTrue · " + t("slogan"), rtl ? L : R, H - 72);
  c.fillStyle = "#6B7280"; c.font = F(400, 22);
  txC(rtl ? "صفحة 1 من 1" : "Page 1 of 1", W / 2, H - 40);
  return cv;
}
function accountPdfBlob(d) {
  const cv = drawAccountReportCanvas(d);
  const b64 = cv.toDataURL("image/jpeg", 0.92).split(",")[1];
  const bin = atob(b64), img = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
  const enc = new TextEncoder(), parts = [], offsets = []; let len = 0;
  const push = (p) => { const b = typeof p === "string" ? enc.encode(p) : p; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(n + " 0 obj\n"); push(body); push("\nendobj\n"); };
  push("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R " +
    "/Resources << /XObject << /Im1 5 0 R >> >> >>");
  const stream = "q 595 0 0 842 0 0 cm /Im1 Do Q";
  obj(4, "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream");
  offsets[5] = len;
  push("5 0 obj\n<< /Type /XObject /Subtype /Image /Width " + cv.width + " /Height " + cv.height +
    " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + img.length + " >>\nstream\n");
  push(img); push("\nendstream\nendobj\n");
  const xref = len;
  push("xref\n0 6\n0000000000 65535 f \n" +
    [1, 2, 3, 4, 5].map(n => String(offsets[n]).padStart(10, "0") + " 00000 n ").join("\n") +
    "\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
  return new Blob(parts, { type: "application/pdf" });
}

function accountXlsxBlob(d) {
  const ST = {
    title: 1, sub: 2, section: 3, head: 4, label: 5, text: 6, num: 7, center: 8,
    urgent: 9, medium: 10, low: 11, foot: 12, labelAlt: 13, textAlt: 14, numAlt: 15, centerAlt: 16,
  };
  const alt = (base, i) => i % 2 ? ST[base + "Alt"] : ST[base];
  const rows = []; let r = 0;
  const row = (cells, h) => { r++; rows.push({ r, h, cells }); return r; };
  const merges = [];
  const wide = (txt, style, h) => { const n = row([{ v: txt, s: style }], h); merges.push("A" + n + ":E" + n); };
  const blank = () => row([], 10);
  wide(t("repTitle"), ST.title, 34);
  wide("ReturnTrue · " + t("reportFootAcc"), ST.sub, 24);
  blank();
  wide(t("repInfo"), ST.section, 26);
  [[t("companyName"), d.company], [t("period"), t(d.period)], [t("issued"), d.issued],
   [t("elecTotal") + " (kWh)", C.fmt(d.st.elec)], [t("dieselTotal") + " (L)", C.fmt(d.st.diesel)],
   [t("readingsCount"), C.fmt(d.st.count)]]
    .forEach(p => {
      const n = row([{ v: p[0], s: ST.label }, { v: p[1], s: ST.text }], 24);
      merges.push("B" + n + ":E" + n);
    });
  blank();
  wide(t("kpis"), ST.section, 26);
  const kh = row([{ v: t("kpis"), s: ST.head }, { v: "", s: ST.head },
    { v: t("valueCol"), s: ST.head }, { v: t("unitCol"), s: ST.head }, { v: "", s: ST.head }], 26);
  merges.push("A" + kh + ":B" + kh, "D" + kh + ":E" + kh);
  d.kpis.forEach((k, i) => {
    const n = row([{ v: k.label, s: alt("label", i) }, { v: "", s: alt("label", i) },
      { v: k.value, s: alt("num", i) }, { v: k.unit, s: alt("center", i) },
      { v: "", s: alt("center", i) }], 26);
    merges.push("A" + n + ":B" + n, "D" + n + ":E" + n);
  });
  blank();
  wide(t("topAlerts"), ST.section, 26);
  row([t("severity"), t("alertCol"), t("assetCol"), t("ownerCol"), t("costCol")]
    .map(h => ({ v: h, s: ST.head })), 24);
  if (!d.alerts.length) wide(t("noAlerts"), ST.text, 24);
  d.alerts.forEach((al, i) => row([
    { v: t(al.sev), s: ST[al.sev] || ST.medium }, { v: al.title, s: alt("text", i) },
    { v: al.asset, s: alt("text", i) },
    { v: al.employee_id ? empNameOf(al.employee_id) : t("unassigned"), s: alt("text", i) },
    { v: Math.round(al.cost), s: alt("num", i) }], 44));
  blank();
  wide(t("assetsSum"), ST.section, 26);
  const ah = row([t("typeCol"), t("assetCol"), t("detailsCol"), t("statusCol"), ""]
    .map(h => ({ v: h, s: ST.head })), 26);
  merges.push("D" + ah + ":E" + ah);
  let ai = 0;
  d.groups.forEach(g => {
    if (!g.rows.length) {
      const n = row([{ v: g.title, s: alt("label", ai) }, { v: t("noDataYet"), s: alt("text", ai) },
        { v: "", s: alt("text", ai) }, { v: "", s: alt("center", ai) }, { v: "", s: alt("center", ai) }], 30);
      ai++; merges.push("D" + n + ":E" + n);
    }
    g.rows.forEach(rw => {
      const n = row([{ v: g.title, s: alt("label", ai) }, { v: rw.name, s: alt("text", ai) },
        { v: rw.details, s: alt("text", ai) }, { v: rw.status, s: alt("center", ai) },
        { v: "", s: alt("center", ai) }], 38);
      ai++; merges.push("D" + n + ":E" + n);
    });
  });
  blank();
  wide(t("reportFootAcc") + " · ReturnTrue — نرجعلك نتيجة صحيحة", ST.foot, 24);

  return C.xlsxBlobFromRows(rows, merges);
}

export function AccountReports() {
  const { go } = useApp();
  const a = acc();
  const [period, setPeriod] = useState(S.period || "d30");
  const d = reportAccountData(period);
  const base = "returntrue-account-" + period;
  const sig = [period, S.lang, a.readings.length, a.alerts.length, a.devices.length,
    Math.round(d.st.cost), Math.round(d.st.waste)].join("-");
  const urls = useMemo(() => ({
    pdf: URL.createObjectURL(accountPdfBlob(reportAccountData(period))),
    xls: URL.createObjectURL(accountXlsxBlob(reportAccountData(period))),
  }), [sig]);
  useEffect(() => () => Object.values(urls).forEach(u => URL.revokeObjectURL(u)), [urls]);
  const rows = [
    [t("companyName"), d.company],
    [t("period"), t(period)],
    [t("periodCost"), C.fmt(d.st.cost) + " " + t("jod")],
    [t("detectedWaste"), C.fmt(d.st.waste) + " " + t("jod")],
    [t("expectedSaving"), C.fmt(d.st.saving) + " " + t("jod")],
    [t("elecTotal"), C.fmt(d.st.elec) + " kWh"],
    [t("dieselTotal"), C.fmt(d.st.diesel) + " L"],
    [t("readingsCount"), C.fmt(d.st.count)],
    [t("activeAlerts"), C.fmt(accountOpenAlertsCount())],
    [t("branchesCount"), C.fmt(a.branches.length)],
    [t("employeesCount"), C.fmt(a.employees.length)],
    [t("devicesCount"), C.fmt(a.devices.length)],
  ];
  return <>
    <div className="grid grid-2">
      <div className="rg">
        <div className="fx sp"><div><h3>{t("reportsTitle")}</h3></div>
          <Dropdown options={[{ value: "d7", label: t("d7") }, { value: "d30", label: t("d30") }, { value: "d90", label: t("d90") }]}
            value={period} onPick={v => { S.period = v; setPeriod(v); }} />
        </div>
        {!a.readings.length && <p className="mu">{t("reportsEmptySub")}</p>}
        <div className="db">
          <a className="dl-btn dl-pdf" href={urls.pdf} download={base + ".pdf"}>
            <span>{t("dlPdf")}<small>{t("dlPdfSub")} · {base}.pdf</small></span>
            <span className="dl-ico"><Icon name="download" /></span></a>
          <a className="dl-btn dl-xls" href={urls.xls} download={base + ".xlsx"}>
            <span>{t("dlXls")}<small>{t("dlXlsSub")} · {base}.xlsx</small></span>
            <span className="dl-ico"><Icon name="download" /></span></a>
        </div>
        <div className="tw mt"><table><tbody>
          {rows.map((r, i) => <tr key={i}><td>{r[0]}</td><td><b>{r[1]}</b></td></tr>)}
        </tbody></table></div>
      </div>
      <div className="rg">
        <CsvImport compact />
        <button type="button" className="btn btn-view btn-sm mt" onClick={() => go("assets")}>
          {t("readings")}</button>
      </div>
    </div>
    <div className="rg mt"><h3>{t("topAlerts")}</h3>
      {d.alerts.length ? <div className="tw"><table>
        <thead><tr><th>{t("severity")}</th><th>{t("alertCol")}</th><th>{t("assetCol")}</th>
          <th>{t("ownerCol")}</th><th>{t("costCol")}</th><th>{t("statusCol")}</th></tr></thead>
        <tbody>{d.alerts.map(x => <tr key={x.id}>
          <td><SevChip s={x.sev} /></td>
          <td><b><Trunc text={x.title} cls="cell-trunc" /></b></td>
          <td><Wrap text={x.asset} /></td>
          <td><NameCell name={x.employee_id ? empNameOf(x.employee_id) : t("unassigned")} /></td>
          <td>{C.fmt(x.cost)} {t("jod")}</td>
          <td><StatusChip s={x.status} /></td>
        </tr>)}</tbody>
      </table></div> : <p className="mu">{t("noAlerts")}</p>}
    </div>
    <div className="rg mt"><h3>{t("assetsSum")}</h3>
      <div className="tw"><table>
        <thead><tr><th>{t("typeCol")}</th><th>{t("assetCol")}</th><th>{t("detailsCol")}</th><th>{t("statusCol")}</th></tr></thead>
        <tbody>
          {d.groups.flatMap(g => g.rows.length
            ? g.rows.map((rw, i) => <tr key={g.title + i}>
                <td>{g.title}</td><td><b>{rw.name}</b></td><td>{rw.details}</td><td>{rw.status}</td></tr>)
            : [<tr key={g.title}><td>{g.title}</td><td className="mu">{t("noDataYet")}</td><td>—</td><td>—</td></tr>])}
        </tbody>
      </table></div>
    </div>
  </>;
}

function RoiField({ label, min, max, step, value, onValue }) {
  const [text, setText] = useState(() => C.fmt(value));
  const clamp = v => Math.min(max, Math.max(min, v));
  return <div className="slr">
    <div className="s-head"><span>{label}</span>
      <input type="text" className="s-num" inputMode="numeric" dir="ltr" autoComplete="off" aria-label={label} value={text}
        onFocus={e => e.target.select()}
        onChange={e => { setText(e.target.value); const v = C.parseTypedNum(e.target.value); if (isFinite(v)) onValue(clamp(v)); }}
        onBlur={() => { const v = C.parseTypedNum(text); const next = clamp(isFinite(v) ? v : value); onValue(next); setText(C.fmt(next)); }}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
    </div>
    <input type="range" min={min} max={max} step={step} value={value}
      onChange={e => { onValue(+e.target.value); setText(C.fmt(+e.target.value)); }} />
  </div>;
}

function accountRecs() {
  const a = acc();
  const st = periodStats(30, 0);
  const recs = [];
  if (st.waste > 0) {
    const branchWaste = a.branches.map(b => ({ b, st: branchStats(b.id) }))
      .sort((x, y) => y.st.waste - x.st.waste)[0];
    if (branchWaste && branchWaste.st.waste > 0)
      recs.push({
        id: "branch-waste",
        title: bi("ركّز على هدر فرع " + branchWaste.b.name, "Focus on waste at " + branchWaste.b.name),
        why: bi("أعلى هدر مكتشف بين فروعك بآخر 30 يوم: " + C.fmt(branchWaste.st.waste) + " " + t("jod") + " من تجاوز المتوسط اليومي.",
          "Highest detected waste among your branches in the last 30 days: " + C.fmt(branchWaste.st.waste) + " " + t("jod") + " above the daily average."),
        save: Math.round(branchWaste.st.waste * 0.62),
      });
    recs.push({
      id: "spike-days",
      title: bi("عالج أيام الذروة الشاذة", "Fix the abnormal peak days"),
      why: bi("الهدر المكتشف الكلي " + C.fmt(st.waste) + " " + t("jod") + " شهرياً من أيام تجاوزت متوسطها — راجع تنبيهات الذروة وسبّب كل يوم.",
        "Total detected waste is " + C.fmt(st.waste) + " " + t("jod") + "/month from days above average — review the peak alerts and find each day's cause."),
      save: Math.round(st.waste * 0.62),
    });
  }
  const alerts = accountAlertsList().filter(x => x.status !== "resolved" && x.cost > 0);
  if (alerts.length) {
    const total = alerts.reduce((s, x) => s + x.cost, 0);
    recs.push({
      id: "open-alerts",
      title: bi("أغلق التنبيهات المفتوحة المكلفة", "Close the costly open alerts"),
      why: bi(alerts.length + " تنبيه مفتوح بكلفة تقديرية " + C.fmt(total) + " " + t("jod") + " — أسندها لموظفين وتابع إغلاقها.",
        alerts.length + " open alerts with an estimated cost of " + C.fmt(total) + " " + t("jod") + " — assign them and track closure."),
      save: Math.round(total * 0.62),
    });
  }
  if (st.dieselCost > 0 && st.cost > 0 && st.dieselCost / st.cost > 0.4)
    recs.push({
      id: "diesel-share",
      title: bi("خفّض اعتمادك على السولار", "Reduce diesel dependence"),
      why: bi("السولار " + Math.round(st.dieselCost / st.cost * 100) + "% من كلفتك بآخر 30 يوم (" + C.fmt(st.diesel) + " لتر) — صيانة المولدات وجدولة التشغيل بتفرق هون.",
        "Diesel is " + Math.round(st.dieselCost / st.cost * 100) + "% of your cost in the last 30 days (" + C.fmt(st.diesel) + " L) — generator service and run scheduling matter here."),
      save: Math.round(st.dieselCost * 0.08),
    });
  const offline = a.devices.filter(d => deviceStatus(d) === "offline" && (d.connection || "manual") !== "manual");
  if (offline.length)
    recs.push({
      id: "offline-devices",
      title: bi("رجّع الأجهزة المنقطعة للخدمة", "Bring disconnected devices back"),
      why: bi(offline.length + " جهاز منقطع — كل جهاز طافي يعني هدر ما بينكشف. شيّك الكهرباء والشبكة ومفتاح الربط.",
        offline.length + " devices disconnected — every offline device means waste that goes undetected. Check power, network and keys."),
      save: Math.round(st.waste * 0.15),
    });
  const lowTanks = a.devices.filter(d => d.type === "tank" && deviceLastValue(d) != null && deviceLastValue(d) < 40);
  if (lowTanks.length)
    recs.push({
      id: "tank-refill",
      title: bi("جدول تعبئة الخزانات قبل النفاد", "Schedule tank refills before run-out"),
      why: bi(lowTanks.map(d => d.name + " (" + Math.round(deviceLastValue(d)) + "%)").join("، ") + " — التعبئة الطارئة أغلى وبتوقف التشغيل.",
        lowTanks.map(d => d.name + " (" + Math.round(deviceLastValue(d)) + "%)").join(", ") + " — emergency refills cost more and stop running."),
      save: Math.round(st.dieselCost * 0.03),
    });
  return recs.filter(r => r.save > 0);
}

export function AccountSavings() {
  const { go } = useApp();
  const a = acc();
  const st = periodStats(30, 0);
  const [roi, setRoi] = useState(() => ({
    bill: Math.round(st.elecCost), diesel: Math.round(st.diesel),
    fleet: a.devices.filter(d => d.type === "gps").length, cost: 0,
  }));
  const [plan, setPlan] = useState(() => new Set());
  const recs = accountRecs();
  const waste = roi.bill * 0.14 + roi.diesel * DIESEL_PRICE * 0.8 + roi.fleet * 38;
  const saving = waste * 0.62;
  const c = {
    waste, payback: saving > 0 && roi.cost > 0 ? roi.cost / saving : 0,
    net: saving * 12, three: saving * 36 - roi.cost,
  };
  const set = (k) => (v) => setRoi(r => ({ ...r, [k]: v }));
  const planTotal = recs.filter(x => plan.has(x.id)).reduce((s, x) => s + x.save, 0);
  const togglePlan = (id) => setPlan(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  return <div className="grid grid-2">
    <div className="rg"><h3>{t("recs")}</h3>
      <p className="sub">{t("basedOnYourData")}</p>
      {recs.length ? recs.map(x => <div className="fx sp mb" key={x.id}>
        <div><b><Trunc text={x.title} cls="cell-trunc" /></b>
          <div className="mu">{C.fmt(x.save)} {t("jod")} / {C.ar() ? "شهر" : "month"}</div>
          <div className="why"><b>{t("why")}</b> {x.why}</div></div>
        <button type="button" className={"btn " + (plan.has(x.id) ? "btn-save" : "btn-add")}
          onClick={() => togglePlan(x.id)}>
          {plan.has(x.id) ? t("inPlan") : t("addToPlan")}</button>
      </div>) : <div className="empty-state"><b>{t("recsEmpty")}</b>
        <p className="mu">{t("recsEmptySub")}</p>
        <button type="button" className="btn btn-add btn-sm" onClick={() => go("assets")}>{t("goReadings")}</button>
      </div>}
      <div className="rg" style={{ background: "var(--s2)" }}>
        <div className="mu">{t("planTotal")}</div>
        <div className="bn"><Count v={planTotal} suf={" " + t("jod")} /></div>
      </div>
    </div>
    <div className="rg"><h3>{t("roi")}</h3>
      <p className="sub">{a.readings.length ? t("basedOnYourData") : t("savingsEmptySub")}</p>
      <RoiField label={t("bill")} min={0} max={80000} step={100} value={roi.bill} onValue={set("bill")} />
      <RoiField label={t("diesel")} min={0} max={60000} step={100} value={roi.diesel} onValue={set("diesel")} />
      <RoiField label={t("fleetSize")} min={0} max={200} step={1} value={roi.fleet} onValue={set("fleet")} />
      <RoiField label={t("implCost")} min={0} max={150000} step={1000} value={roi.cost} onValue={set("cost")} />
      <div className="grid grid-kpi mt">
        <div><div className="mu">{t("estWaste")}</div><div className="bn"><Count v={c.waste} /></div></div>
        <div><div className="mu">{t("payback")}</div>
          <div className="bn">{c.payback > 0 ? C.pct1(c.payback) : "—"} <small>{t("months")}</small></div></div>
        <div><div className="mu">{t("netAnnual")}</div><div className="bn"><Count v={c.net} /></div></div>
        <div><div className="mu">{t("threeYear")}</div><div className="bn"><Count v={c.three} /></div></div>
      </div>
      <p className="mu mt">{t("roiEstimateNote")}</p>
    </div>
  </div>;
}

export function AccountPredictions() {
  const { go } = useApp();
  const a = acc();
  const tanks = a.devices.filter(d => d.type === "tank" && deviceLastValue(d) != null)
    .sort((x, y) => deviceLastValue(x) - deviceLastValue(y));
  const tank = tanks[0] || null;
  const tankPct = tank ? deviceLastValue(tank) : null;
  const tankDays = tank ? tankDaysLeft(tank, tankPct) : null;
  const wdName = (d) => d.toLocaleDateString(C.loc(), { weekday: "long" });
  let tankText = t("predEmptyTank"), tankConf = 0;
  if (tank && tankDays != null) {
    const runOut = new Date(Date.now() + tankDays * 864e5);
    const orderBy = new Date(Date.now() + Math.max(0, tankDays - 2) * 864e5);
    tankText = bi(
      tank.name + " (" + Math.round(tankPct) + "%) بيخلص بعد " + C.daysLabel(tankDays) + " تقريباً (" + wdName(runOut) + "). اطلب تعبئة قبل " + wdName(orderBy) + ".",
      tank.name + " (" + Math.round(tankPct) + "%) runs out in about " + tankDays + " days (" + wdName(runOut) + "). Order a refill before " + wdName(orderBy) + ".");
    tankConf = Math.min(90, 45 + deviceReadings(tank).length * 5);
  } else if (tank) {
    tankText = bi(tank.name + " مستواه " + Math.round(tankPct) + "% — " + t("tankDaysUnknown") + ".",
      tank.name + " is at " + Math.round(tankPct) + "% — " + t("tankDaysUnknown") + ".");
    tankConf = 30;
  }
  const elecByWeekday = [0, 0, 0, 0, 0, 0, 0], elecDays = [0, 0, 0, 0, 0, 0, 0];
  const elecDaily = dailyTotals(consReadings(), "electricity");
  Object.entries(elecDaily).forEach(([date, v]) => {
    const d = C.parseIso(date); if (!d) return;
    elecByWeekday[d.getDay()] += v; elecDays[d.getDay()] += 1;
  });
  const elecAvg = elecByWeekday.map((v, i) => elecDays[i] ? v / elecDays[i] : 0);
  const peakDay = elecAvg.indexOf(Math.max(...elecAvg));
  const elecDayCount = Object.keys(elecDaily).length;
  let peakText = t("predEmptyPeak"), peakConf = 0;
  if (elecDayCount >= 4 && elecAvg[peakDay] > 0) {
    const next = new Date();
    do { next.setDate(next.getDate() + 1); } while (next.getDay() !== peakDay);
    peakText = bi(
      "ذروة الكهرباء الجاية يوم " + wdName(next) + " — متوسط استهلاك هاد اليوم " + C.fmt(elecAvg[peakDay]) + " kWh، الأعلى بالأسبوع.",
      "Next electricity peak is " + wdName(next) + " — that weekday averages " + C.fmt(elecAvg[peakDay]) + " kWh, the highest of the week.");
    peakConf = Math.min(88, 40 + elecDayCount * 2);
  }
  const needService = a.devices.filter(d => deviceStatus(d) !== "online");
  const gens = a.devices.filter(d => d.type === "diesel");
  let genText = t("predEmptyGen"), genConf = 0;
  if (needService.length) {
    genText = bi(
      needService.slice(0, 3).map(d => d.name + " (" + devStatusLabel(deviceStatus(d)) + ")").join("، ") +
        " — فحص وصيانة قبل ما تزيد كلفة الحرق أو يوقف التشغيل.",
      needService.slice(0, 3).map(d => d.name + " (" + devStatusLabel(deviceStatus(d)) + ")").join(", ") +
        " — inspect and service before burn cost rises or running stops.");
    genConf = 75;
  } else if (gens.length) {
    genText = bi(
      gens.map(d => d.name).join("، ") + " شغالة طبيعي حسب آخر قراءاتها — الصيانة الجاية بتتحدد من ساعات التشغيل وقراءات الحرق.",
      gens.map(d => d.name).join(", ") + " running normally per latest readings — next service is set by running hours and burn readings.");
    genConf = 55;
  }
  const cards = [
    ["assets", t("predTank"), tankText, tankConf, "assets", t("goReadings")],
    ["bolt", t("predPeak"), peakText, peakConf, "assets", t("goReadings")],
    ["wrench", t("predGen"), genText, genConf, "sensors", t("goDevices")],
  ];
  return <div className="grid grid-kpi">
    {cards.map((c, i) => <div className="rg" key={i}>
      <div className="pred-head"><span className="pred-ico"><Icon name={c[0]} /></span><h3>{c[1]}</h3></div>
      <p style={{ fontSize: "1.05rem", fontWeight: 600, margin: "8px 0" }}>{c[2]}</p>
      <p className="mu">{t("predBasedOn")} · {t("confidence")} {c[3]}%</p>
      <div className="bar"><i style={{ width: c[3] + "%", background: "var(--g)" }}></i></div>
      {c[3] === 0 && <button type="button" className="btn btn-add btn-sm mt"
        onClick={() => go(c[4])}>{c[5]}</button>}
    </div>)}
  </div>;
}

export function AccountSettings() {
  const { toast, bump } = useApp();
  const a = acc();
  const p = a.profile || {};
  const [form, setForm] = useState({ name: p.full_name || "", company: p.company_name || "", region: p.region || "" });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const set = (patch) => { setForm(f => ({ ...f, ...patch })); setErr(""); };
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.company.trim() || !form.region.trim()) { setErr(t("fillAllFields")); return; }
    setBusy(true);
    try {
      a.profile = await saveProfileSetup(a.user, { name: form.name.trim(), company: form.company.trim(), region: form.region.trim() });
      if (S.user) S.user.name = a.profile.full_name;
      toast(t("profileSaved"), "success"); bump();
    } catch (ex) { setErr((ex && ex.message) || t("authError")); }
    setBusy(false);
  };
  const connCounts = {};
  a.devices.forEach(d => { const k = d.connection || "manual"; connCounts[k] = (connCounts[k] || 0) + 1; });
  const lastReading = a.readings.length
    ? a.readings[a.readings.length - 1] : null;
  const activity = [
    ...accountTasksList().map(x => ({ text: t("tasksList") + ": " + x.title, at: x.created_at })),
    ...a.alerts.map(x => ({ text: t("alerts") + ": " + x.title, at: x.created_at })),
    ...a.readings.slice(-5).map(x => ({
      text: t("readings") + ": " + (x.kind === "diesel" ? t("kindDiesel") : t("kindElectricity")) +
        " " + C.fmt(x.value) + " · " + branchNameOf(x.branch_id),
      at: x.created_at || x.recorded_on,
    })),
    ...a.devices.map(x => ({ text: t("sensors") + ": " + x.name, at: x.created_at })),
  ].filter(x => x.at).sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, 8);
  return <div className="grid grid-2">
    <div>
      <div className="rg">
        <h3>{t("profileSettings")}</h3>
        <p className="mu">{t("accountEmail")}: <span dir="ltr">{a.user ? a.user.email : ""}</span></p>
        {err && <div className="emp-err" role="alert">{err}</div>}
        <form onSubmit={submit}>
          <label htmlFor="asName">{t("fullName")}</label>
          <input id="asName" type="text" value={form.name} onChange={e => set({ name: e.target.value })} />
          <label htmlFor="asCompany">{t("companyName")}</label>
          <input id="asCompany" type="text" value={form.company} onChange={e => set({ company: e.target.value })} />
          <label htmlFor="asRegion">{t("region")}</label>
          <input id="asRegion" type="text" value={form.region} onChange={e => set({ region: e.target.value })} />
          <button type="submit" className="btn btn-save mt" disabled={busy}>{busy ? t("working") : t("saveChanges")}</button>
        </form>
      </div>
      <div className="rg mt">
        <h3>{t("notif")}</h3>
        <p className="mu">{t("notifSettingsSub")}</p>
        {[["whatsapp", t("whatsapp")], ["email", t("email")]].map(([k, label]) =>
          <div className="fx sp mb" key={k}><span>{label}</span>
            <button type="button" className={"btn " + (S.notif[k] ? "btn-save" : "btn-cancel")}
              onClick={() => { S.notif[k] = !S.notif[k]; C.LS.setItem("rt-notif", JSON.stringify(S.notif)); toast(t("saved"), "success"); bump(); }}>
              {S.notif[k] ? t("statusActive") : t("statusInactive")}</button>
          </div>)}
      </div>
    </div>
    <div>
      <div className="rg"><h3>{t("users")}</h3>
        <p className="mu">{t("usersAccSub")}</p>
        <div className="tw"><table><tbody>
          <tr><td dir="ltr"><code>{a.user ? a.user.email : ""}</code></td><td>{t("roleOwner")}</td></tr>
          {a.employees.map(e => <tr key={e.id}>
            <td dir="ltr"><code>{e.username || e.name}</code></td>
            <td>{C.empTypeLabel(e.type)}{e.active === false ? " · " + t("statusInactive") : ""}</td></tr>)}
        </tbody></table></div>
        <p className="mu mt">{t("empLoginNote")}</p>
      </div>
      <div className="rg mt"><h3>{t("integrations")}</h3>
        <div className="fx sp mb"><b>{t("supabaseConn")}</b>
          <span className={"ch " + (a.schemaOutdated ? "ch-amber" : "ch-green")}>
            {a.schemaOutdated ? t("schemaOutdatedTitle") : t("connected")}</span></div>
        {Object.entries(connCounts).map(([k, n]) =>
          <div className="fx sp mb" key={k}><b>{t("sensors")} — {connLabel(k)}</b>
            <span className="ch ch-blue">{n}</span></div>)}
        <p className="mu">{t("lastReadingAt")}: {lastReading
          ? fmtDateTime(lastReading.created_at || lastReading.recorded_on) : t("noContact")}</p>
        <h3 className="mt">{t("recentActivity")}</h3>
        {activity.length ? activity.map((x, i) => <div className="fx sp mb" key={i}>
          <span><Trunc text={x.text} cls="cell-trunc" /></span>
          <span className="mu" dir="ltr">{fmtDateTime(x.at)}</span></div>)
          : <p className="mu">{t("noActivity")}</p>}
      </div>
    </div>
  </div>;
}

export function AccountMethodology() {
  const tech = [
    ["Frontend", "React · Vite"],
    ["Backend", "Supabase · PostgreSQL"],
    ["Auth", "Supabase Auth · Email confirmation"],
    ["Hosting", "Vercel"],
  ];
  return <>
    <div className="rg mb"><h3>{t("method")}</h3>
      <p style={{ margin: "8px 0 0" }}>{t("methodAccP")}</p>
      <p className="mu mt" style={{ marginBottom: 0 }}>{t("methodAccNote")}</p>
    </div>
    <div className="rg mb"><h3>{t("methodDataTitle")}</h3>
      <p className="mu" style={{ margin: "8px 0 0" }}>{t("methodDataP")}</p>
      <p className="mu mt" style={{ marginBottom: 0 }}>{t("wasteFormulaNote")} {t("savingFormulaNote")}</p>
    </div>
    <div className="grid grid-kpi mb">
      <div className="rg"><h3>{t("problem")}</h3><p className="mu">{t("problemP")}</p></div>
      <div className="rg"><h3>{t("solution")}</h3><p className="mu">{t("solutionP")}</p></div>
      <div className="rg"><h3>{t("built")}</h3><p className="mu">{t("builtP")}</p></div>
    </div>
    <div className="rg"><h3>{t("techAcc")}</h3>
      {tech.map(x => <div className="fx sp mb" key={x[0]}><b>{x[0]}</b><span dir="ltr">{x[1]}</span></div>)}
    </div>
  </>;
}

export function AccountTeam() {
  const { go } = useApp();
  const a = acc();
  return <>
    <div className="rg mb"><h3>{t("team")}</h3>
      <p style={{ margin: "8px 0 0" }}>{t("teamAccP")}</p>
    </div>
    <div className="team-grid mb">
      <div className="rg">
        <div className="avatar">{C.ar() ? "م" : "M"}</div>
        <b>{C.ar() ? "معتصم" : "Mo'tasim"}</b>
        <p className="mu" style={{ margin: "4px 0 0" }}>{t("founderRole")}</p>
      </div>
      {a.employees.map(e => <div className="rg" key={e.id}>
        <div className="avatar">{String(e.name || "?").trim().charAt(0) || "?"}</div>
        <b>{e.name}</b>
        <p className="mu" style={{ margin: "4px 0 0" }}>
          {C.empTypeLabel(e.type)}{e.specialty ? " — " + e.specialty : ""}</p>
        <p className="mu" style={{ margin: "4px 0 0" }}>{branchNameOf(e.branch_id)}</p>
      </div>)}
    </div>
    {!a.employees.length && <div className="rg">
      <h3>{t("teamEmployees")}</h3>
      <p className="mu">{t("noTeamEmployees")}</p>
      <button type="button" className="btn btn-add btn-sm" onClick={() => go("employees")}>{t("addEmployee")}</button>
    </div>}
  </>;
}

export function AccountEmpty() {
  const { go } = useApp();
  return <EmptyCard title={t("noDataYet")} sub={t("emptyPageSub")} actionLabel={t("goBranches")} onAction={() => go("branches")} />;
}
