import { createClient } from "@supabase/supabase-js";
import { dedupeAlerts, dedupeByExact, dedupeOpenTasks, branchKeyOf, employeeKeyOf, monitoredKeyOf, readingKeyOf, resetKeyOf, deviceDuplicateGroups, timeOf } from "./dedupe.js";
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabaseEnvOk = Boolean(url && anonKey && /^https?:\/\//.test(url));
const urlParams = (() => {
  const out = new URLSearchParams();
  try {
    new URLSearchParams(window.location.search).forEach((v, k) => out.set(k, v));
    const hash = window.location.hash.replace(/^#/, "");
    if (hash.includes("=")) new URLSearchParams(hash).forEach((v, k) => out.set(k, v));
  } catch (e) {}
  return out;
})();
export const recoveryFromUrl = urlParams.get("type") === "recovery" || urlParams.get("recovery") === "1";
export const authErrorFromUrl = Boolean(urlParams.get("error") || urlParams.get("error_code"));
export const supabase = (() => {
  if (!supabaseEnvOk) return null;
  try {
    return createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" } });
  } catch (e) {
    return null;
  }
})();
export const supabaseConfigured = Boolean(supabase);
export async function signUpEmail({ name, company, email, password }) {
  return supabase.auth.signUp({
    email, password,
    options: { data: { full_name: name, company_name: company }, emailRedirectTo: window.location.origin },
  });
}
export async function resendConfirmation(email) {
  return supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: window.location.origin } });
}
export async function signInEmail(email, password) {
  return supabase.auth.signInWithPassword({ email, password });
}
export async function sendPasswordReset(email) {
  return supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/?recovery=1" });
}
export async function updatePassword(password) {
  return supabase.auth.updateUser({ password });
}
export async function signOutAccount() {
  if (supabase) await supabase.auth.signOut();
}
export async function loadAccount(user) {
  const profileRes = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (profileRes.error) throw profileRes.error;
  let schemaOutdated = false;
  const load = async (table, optional, orderBy) => {
    const res = await supabase.from(table).select("*").eq("owner_id", user.id)
      .order(orderBy || "created_at", { ascending: true });
    if (res.error) {
      if (optional) { schemaOutdated = true; return []; }
      throw res.error;
    }
    return Array.isArray(res.data) ? res.data.filter(r => r && typeof r === "object") : [];
  };
  const probe = async (table, cols) => {
    const res = await supabase.from(table).select(cols).limit(1);
    if (res.error) schemaOutdated = true;
  };
  const loadResets = async () => {
    const res = await supabase.from("password_resets").select("*")
      .eq("status", "pending").order("created_at", { ascending: false });
    if (res.error) { schemaOutdated = true; return []; }
    return Array.isArray(res.data) ? res.data.filter(r => r && typeof r === "object") : [];
  };
  let [branches, employees, tasks, devices, readings, alerts, monitored, passwordResets] = await Promise.all([
    load("branches"), load("employees"), load("tasks"), load("devices"),
    load("readings", true, "recorded_on"), load("alerts", true), load("monitored", true),
    loadResets(),
    probe("employees", "username,password,pages,active"),
    probe("devices", "connection,interval_min,min_value,max_value,multiplier,asset_name,last_seen,battery,signal"),
  ]);
  const delRows = async (table, ids) => {
    if (!ids.length) return;
    const { error } = await supabase.from(table).delete().in("id", ids);
    if (error) schemaOutdated = true;
  };
  const moveRefs = async (table, column, fromIds, toId) => {
    if (!fromIds.length || !toId) return;
    const { error } = await supabase.from(table).update({ [column]: toId }).in(column, fromIds);
    if (error) schemaOutdated = true;
  };
  const remap = (rows, column, fromIds, toId) => rows.map(r =>
    fromIds.includes(r[column]) ? { ...r, [column]: toId } : r);
  for (const g of dedupeByExact(branches, branchKeyOf, r => timeOf(r))) {
    const ids = g.remove.map(r => r.id);
    for (const [table, column] of [["employees", "branch_id"], ["tasks", "branch_id"],
      ["devices", "branch_id"], ["readings", "branch_id"], ["alerts", "branch_id"],
      ["monitored", "branch_id"]]) await moveRefs(table, column, ids, g.keep.id);
    employees = remap(employees, "branch_id", ids, g.keep.id);
    tasks = remap(tasks, "branch_id", ids, g.keep.id);
    devices = remap(devices, "branch_id", ids, g.keep.id);
    readings = remap(readings, "branch_id", ids, g.keep.id);
    alerts = remap(alerts, "branch_id", ids, g.keep.id);
    monitored = remap(monitored, "branch_id", ids, g.keep.id);
    await delRows("branches", ids);
    branches = branches.filter(r => !ids.includes(r.id));
  }
  const empRefs = (id) => tasks.filter(r => r.employee_id === id).length +
    alerts.filter(r => r.employee_id === id).length;
  for (const g of dedupeByExact(employees, employeeKeyOf, r =>
      (r.active === false ? 0 : 10000000000000) + empRefs(r.id) * 1000000000 + timeOf(r))) {
    const ids = g.remove.map(r => r.id);
    for (const [table, column] of [["tasks", "employee_id"], ["alerts", "employee_id"],
      ["tasks", "completed_by"], ["alerts", "resolved_by"]])
      await moveRefs(table, column, ids, g.keep.id);
    tasks = remap(remap(tasks, "employee_id", ids, g.keep.id), "completed_by", ids, g.keep.id);
    alerts = remap(remap(alerts, "employee_id", ids, g.keep.id), "resolved_by", ids, g.keep.id);
    await delRows("employees", ids);
    employees = employees.filter(r => !ids.includes(r.id));
  }
  for (const g of deviceDuplicateGroups(devices)) {
    const ids = g.remove.map(r => r.id);
    const patch = {};
    ["remote_id", "serial", "last_reading", "last_seen", "battery", "signal", "branch_id", "asset_name"]
      .forEach(k => {
        if ((g.keep[k] == null || g.keep[k] === "") && g.remove.some(r => r[k] != null && r[k] !== ""))
          patch[k] = g.remove.find(r => r[k] != null && r[k] !== "")[k];
      });
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("devices").update(patch).eq("id", g.keep.id);
      if (!error) devices = devices.map(r => r.id === g.keep.id ? { ...r, ...patch } : r);
    }
    await moveRefs("readings", "device_id", ids, g.keep.id);
    await moveRefs("alerts", "device_id", ids, g.keep.id);
    readings = remap(readings, "device_id", ids, g.keep.id);
    alerts = remap(alerts, "device_id", ids, g.keep.id);
    for (const alert of alerts) {
      if (!alert.source_key) continue;
      let sourceKey = alert.source_key;
      ids.forEach(id => { sourceKey = sourceKey.split(id).join(g.keep.id); });
      if (sourceKey !== alert.source_key) {
        const { error } = await supabase.from("alerts")
          .update({ source_key: sourceKey }).eq("id", alert.id);
        if (!error) alert.source_key = sourceKey;
      }
    }
    await delRows("devices", ids);
    devices = devices.filter(r => !ids.includes(r.id));
  }
  for (const g of dedupeByExact(monitored, monitoredKeyOf, r => timeOf(r))) {
    const ids = g.remove.map(r => r.id);
    await delRows("monitored", ids);
    monitored = monitored.filter(r => !ids.includes(r.id));
  }
  for (const g of dedupeByExact(readings, readingKeyOf, r => timeOf(r))) {
    const ids = g.remove.map(r => r.id);
    await delRows("readings", ids);
    readings = readings.filter(r => !ids.includes(r.id));
  }
  for (const g of dedupeAlerts(alerts)) {
    const ids = g.remove.map(r => r.id);
    const patch = {};
    ["employee_id", "source_key", "device_id", "branch_id", "detail"].forEach(k => {
      if ((g.keep[k] == null || g.keep[k] === "") && g.remove.some(r => r[k] != null && r[k] !== ""))
        patch[k] = g.remove.find(r => r[k] != null && r[k] !== "")[k];
    });
    if (g.keep.status === "open" && patch.employee_id) patch.status = "assigned";
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("alerts").update(patch).eq("id", g.keep.id);
      if (!error) alerts = alerts.map(r => r.id === g.keep.id ? { ...r, ...patch } : r);
    }
    await moveRefs("tasks", "alert_id", ids, g.keep.id);
    tasks = remap(tasks, "alert_id", ids, g.keep.id);
    await delRows("alerts", ids);
    alerts = alerts.filter(r => !ids.includes(r.id));
  }
  for (const g of dedupeOpenTasks(tasks, alerts)) {
    const ids = g.remove.map(r => r.id);
    await delRows("tasks", ids);
    tasks = tasks.filter(r => !ids.includes(r.id));
  }
  for (const g of dedupeByExact(passwordResets, resetKeyOf, r => timeOf(r))) {
    const ids = g.remove.map(r => r.id);
    const { error } = await supabase.from("password_resets")
      .update({ status: "rejected", resolved_at: new Date().toISOString() }).in("id", ids);
    if (error) schemaOutdated = true;
    passwordResets = passwordResets.filter(r => !ids.includes(r.id));
  }
  return {
    user, profile: profileRes.data || null, branches, employees, tasks, devices,
    readings, alerts, monitored, passwordResets, schemaOutdated,
  };
}

let employeeMode = false;
export function setEmployeeMode(on) { employeeMode = Boolean(on); }
function guardWrite() {
  if (!employeeMode) return;
  const en = (() => { try { return localStorage.getItem("rt-lang") === "en"; } catch (e) { return false; } })();
  throw new Error(en
    ? "This page is view-only for employee accounts — edits are made from the manager account"
    : "هاي الصفحة للعرض فقط بحساب الموظف — التعديل من حساب المدير");
}
export async function addRows(table, user, rows) {
  guardWrite();
  const { data, error } = await supabase.from(table)
    .insert(rows.map(row => ({ owner_id: user.id, ...row }))).select();
  if (error) throw error;
  return data || [];
}
export async function addRow(table, user, row) {
  guardWrite();
  const { data, error } = await supabase.from(table)
    .insert({ owner_id: user.id, ...row }).select().single();
  if (error) throw error;
  return data;
}
export async function updateRow(table, id, patch) {
  guardWrite();
  const { data, error } = await supabase.from(table)
    .update(patch).eq("id", id).select().single();
  if (error) throw error;
  return data;
}
export async function deleteRow(table, id) {
  guardWrite();
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
}
export async function saveProfileSetup(user, { name, company, region }) {
  guardWrite();
  const { data, error } = await supabase.from("profiles")
    .upsert({ id: user.id, full_name: name, company_name: company, region, setup_done: true }, { onConflict: "id" })
    .select().single();
  if (error) throw error;
  return data;
}
export async function addBranch(user, { name, region, address, facilityType }) {
  guardWrite();
  const { data, error } = await supabase.from("branches")
    .insert({ owner_id: user.id, name, region, address: address || null, facility_type: facilityType || null })
    .select().single();
  if (error) throw error;
  return data;
}
export async function submitEmployeeResetRequest(username, phone) {
  const { error } = await supabase.from("password_resets")
    .insert({ username, phone: phone || null });
  if (error) throw error;
}
export async function resolvePasswordResets(username, status) {
  guardWrite();
  const { error } = await supabase.from("password_resets")
    .update({ status, resolved_at: new Date().toISOString() })
    .eq("username", username).eq("status", "pending");
  if (error) throw error;
}
export async function deleteBranch(id) {
  guardWrite();
  const { error } = await supabase.from("branches").delete().eq("id", id);
  if (error) throw error;
}

async function empApi(path, options) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
  let res;
  try {
    res = await fetch(path, {
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(options && options.headers) },
      ...options,
      signal: ctrl ? ctrl.signal : undefined,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
  let json = null;
  try { json = await res.json(); } catch (e) {}
  return { status: res.status, json };
}
export async function employeeLoginApi(username, password) {
  return empApi("/api/employee-login", { method: "POST", body: JSON.stringify({ username, password }) });
}
export async function employeeSessionApi(token) {
  return empApi("/api/employee-login", { method: "GET", headers: { Authorization: "Bearer " + token } });
}
export async function employeeActionApi(token, body) {
  return empApi("/api/employee-action", {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body: JSON.stringify(body),
  });
}
