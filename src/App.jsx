import React, { useEffect, useRef, useState } from "react";
import * as C from "./core.js";
import { AppCtx, Icon, Logo, SevChip, TeamLogo, Dropdown } from "./ui.jsx";
import { Overview, Prices, Alerts, Tasks, openAlertModal, openTaskModal } from "./pages/overview.jsx";
import { Employees, Assign, Assets, Branches } from "./pages/work.jsx";
import { Reports, Savings, Predictions, Facilities, Settings, Methodology, Sensors, Team } from "./pages/admin.jsx";
import { SetupWizard, AccountOverview, AccountBranches, AccountFacilities, AccountEmployees, AccountTasks, AccountDevices, AccountAssets, AccountAlerts, AccountReports, AccountPredictions, AccountSavings, AccountSettings, AccountMethodology, AccountTeam, AccountEmpty, SchemaBanner, accountAlertsList, accountOpenAlertsCount, accountTasksList, accountResetRequests, accountResetCount, accountResolvedEvents, markAccountResolvedSeen, openAccountTask, openAccountAlert, pollAccountLive } from "./account.jsx";
import { supabase, supabaseConfigured, recoveryFromUrl, authErrorFromUrl, signUpEmail, resendConfirmation, signInEmail, sendPasswordReset, updatePassword, signOutAccount, loadAccount, submitEmployeeResetRequest, employeeLoginApi, employeeSessionApi, setEmployeeMode } from "./supabase.js";
const { S, t, ar, nm, fmt, LS, SS } = C;
import { dedupeAlerts, dedupeByExact, dedupeOpenTasks, branchKeyOf, employeeKeyOf, monitoredKeyOf, readingKeyOf, deviceDuplicateGroups, timeOf } from "./dedupe.js";
const PAGES = { overview: Overview, prices: Prices, alerts: Alerts, tasks: () => <><Tasks /><div className="mt"><Assets /></div></>, employees: Employees, assign: Assign, assets: Assets, branches: Branches, reports: Reports, savings: Savings, predictions: Predictions, facs: Facilities, settings: Settings, methodology: Methodology, sensors: Sensors, team: Team };
const ACCOUNT_PAGES = { overview: AccountOverview, prices: Prices, alerts: AccountAlerts, employees: AccountEmployees, assign: AccountTasks, tasks: AccountTasks, facs: AccountFacilities, branches: AccountBranches, sensors: AccountDevices, assets: AccountAssets, reports: AccountReports, savings: AccountSavings, predictions: AccountPredictions, settings: AccountSettings, methodology: AccountMethodology, team: AccountTeam };
const TOAST_ICON = { success: "check", assign: "tasks", delete: "trash", warn: "alerts", error: "alerts", info: "info" };
function softBeep() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = softBeep._c || (softBeep._c = new AC());
    if (ctx.state === "suspended") ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.5);
  } catch (e) {}
}
function LoginBg() {
  return <svg className="lg-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <pattern id="techGrid" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" style={{ stroke: "var(--lg-line2)" }} strokeOpacity=".55" /></pattern>
      <g id="turbine" fill="none" style={{ stroke: "var(--lg-line)" }} strokeWidth="2.5" strokeLinecap="round">
        <path d="M0 0 L0 -238" /><path d="M-16 0 H16" strokeWidth="2" />
        <g transform="translate(0 -244)"><path d="M0 0 L7 -104 M0 0 L-94 46 M0 0 L87 58" /><circle r="6" style={{ fill: "var(--login-bg)" }} /><circle r="2.2" style={{ fill: "var(--lg-accent)" }} stroke="none" /></g>
      </g>
      <g id="pylon" fill="none" style={{ stroke: "var(--lg-line)" }} strokeWidth="2.2" strokeLinecap="round">
        <path d="M-46 0 L-11 -228 M46 0 L11 -228" /><path d="M-36 -72 H36 M-27 -140 H27 M-18 -196 H18" strokeWidth="1.6" />
        <path d="M-92 -214 H92 M-76 -186 H76" /><path d="M-11 -228 L0 -252 L11 -228" />
      </g>
      <g id="fuel-tank" style={{ fill: "var(--lg-fill)", stroke: "var(--lg-line)" }} strokeWidth="2.2">
        <path d="M0 0 V-104 Q0 -132 74 -132 Q148 -132 148 -104 V0" />
        <path d="M0 -104 Q74 -122 148 -104 M0 -70 H148 M0 -36 H148" fill="none" strokeWidth="1.5" />
        <path d="M128 -124 V0" fill="none" strokeWidth="1.5" /><path d="M148 -18 H196 V0" fill="none" strokeWidth="4" />
      </g>
    </defs>
    <rect width="1600" height="900" style={{ fill: "var(--login-bg)" }} />
    <rect width="1600" height="900" fill="url(#techGrid)" />
    <g fill="none" style={{ stroke: "var(--lg-line2)" }} strokeWidth="1.6"><path d="M-20 300 C330 368 620 368 920 312 C1180 264 1400 268 1620 322" /></g>
    <path d="M0 724 H1600" style={{ stroke: "var(--lg-line2)" }} strokeWidth="1.6" />
    <path d="M0 724 H210 M1390 724 H1600" style={{ stroke: "var(--lg-accent)" }} strokeOpacity=".55" strokeWidth="2.4" />
    <use href="#pylon" transform="translate(300 724)" /><use href="#pylon" transform="translate(1310 724) scale(.88)" />
    <use href="#turbine" transform="translate(120 724)" /><use href="#turbine" transform="translate(1492 724) scale(.92)" />
    <use href="#fuel-tank" transform="translate(1300 724) scale(1.25)" />
    <g style={{ stroke: "var(--lg-accent)" }} strokeWidth="3" strokeLinecap="round">
      <circle cx="1392" cy="150" r="42" style={{ fill: "var(--lg-accent)" }} fillOpacity=".18" />
      <path d="M1392 78v-26M1392 248v-26M1320 150h-26M1490 150h-26M1341 99l-18-18M1461 219l-18-18M1443 99l18-18M1323 219l18-18" />
    </g>
    <g fontFamily="Alexandria" fontSize="13" letterSpacing="2" style={{ fill: "var(--lg-txt)" }}>
      <text x="800" y="76" textAnchor="middle">RETURNTRUE / ENERGY OPERATIONS</text>
    </g>
    <g style={{ stroke: "var(--lg-line2)" }} strokeWidth="1.4"><path d="M680 116 h240" /></g>
    <rect x="28" y="28" width="1544" height="844" fill="none" style={{ stroke: "var(--lg-line)" }} strokeOpacity=".7" />
  </svg>;
}

export default function App() {
  const [, setVer] = useState(0);
  const bump = () => setVer(v => v + 1);
  const [toastState, setToastState] = useState(null);
  const [modal, setModal] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [openGroup, setOpenGroup] = useState(null);
  const [tour, setTour] = useState(-1);
  const [scenario, setScenario] = useState(null);
  const [bellShakeKey, setBellShakeKey] = useState(0);
  const [setupAccount, setSetupAccount] = useState(null);
  const [recovery, setRecovery] = useState(recoveryFromUrl && !authErrorFromUrl);
  const [recoveryError, setRecoveryError] = useState(authErrorFromUrl);
  const recoveryRef = useRef(recoveryFromUrl || authErrorFromUrl);
  const accountUserId = useRef(null);
  const toastTimer = useRef(null), scenarioTimers = useRef([]), scenarioBonusDone = useRef(false);
  C.setBump(bump);

  const toast = (msg, type) => {
    if (!type) {
      const m = String(msg);
      type = /حذف|انحذف|deleted/i.test(m) ? "delete" : /أُسند|اسند|إسناد|assigned/i.test(m) ? "assign"
        : /خطأ|فشل|مستخدم|error|failed|taken/i.test(m) ? "error"
        : /لازم|اكتب|اختر|ما في|تنبيه|required|choose|no /i.test(m) ? "warn"
        : /تم|انحفظ|أُضيف|اضيف|saved|added|done|imported/i.test(m) ? "success" : "info";
    }
    setToastState({ msg, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastState(null), 3200);
  };
  const go = (page) => {
    if (!C.allowedPages().includes(page)) page = C.allowedPages()[0];
    S.page = page;
    if (location.hash !== "#" + page) history.pushState(null, "", "#" + page);
    setOpenGroup(C.groupOf(page));
    bump(); window.scrollTo({ top: 0 });
  };
  const openModal = (jsx) => setModal(jsx);
  const closeModal = () => { setModal(null); S.editingEmpId = null; };
  const showTour = (step) => {
    if (step >= 3) { setTour(-1); LS.setItem("rt-tour-done", "1"); return; }
    setTour(step);
  };
  const stopScenario = () => { scenarioTimers.current.forEach(clearTimeout); scenarioTimers.current = []; setScenario(null); };
  const runScenario = () => {
    stopScenario();
    if (S.page !== "overview") go("overview");
    const emp = C.EMPLOYEES.find(e => e.id === "emp-samer") || C.EMPLOYEES[0];
    let alert = null, task = null;
    const at = (ms, fn) => scenarioTimers.current.push(setTimeout(fn, ms));
    setScenario({ step: 1, text: t("sc1") });
    at(400, () => {
      alert = { id: 98, sev: "urgent", title: { ar: "انخفاض غير مبرر في خزان السولار الرئيسي", en: "Unexplained drop in main diesel tank" }, asset: { ar: "خزان السولار الرئيسي", en: "Main diesel tank" }, cost: 840, status: "open", owner: "tech", cause: { ar: "انخفاض مفاجئ دون تشغيل مولد.", en: "Sudden drop with no generator running." }, action: { ar: "فحص الخزان والأنابيب فوراً.", en: "Inspect tank and piping now." } };
      if (!C.ALERTS.some(a => a.id === 98)) C.ALERTS.unshift(alert);
      else { alert = C.ALERTS.find(a => a.id === 98); alert.status = "open"; }
      toast(t("sc1"), "warn"); setBellShakeKey(k => k + 1); softBeep(); bump();
    });
    at(3000, () => { setScenario({ step: 2, text: t("sc2") }); if (alert && emp) task = (C.assignAlertToEmployee(alert.id, emp.id) || {}).task; bump(); });
    at(5800, () => { setScenario({ step: 3, text: t("sc3") }); if (task) C.completeTask(task.id, t("doneStatus"), "", emp ? emp.id : null); toast(t("sc3"), "success"); bump(); });
    at(8400, () => { if (!scenarioBonusDone.current) { scenarioBonusDone.current = true; C.addScenBonus(420); } setScenario({ step: 4, text: t("sc4") + " — " + fmt(C.facData().saving) + " " + t("jod") }); bump(); });
    at(11200, stopScenario);
  };
  const app = { go, toast, openModal, closeModal, bump, runScenario, showTour };

  const enterApp = () => {
    const fromHash = (location.hash || "").replace("#", "");
    S.page = C.allowedPages().includes(fromHash) ? fromHash : C.allowedPages()[0];
    setOpenGroup(C.groupOf(S.page));
    C.syncDeviceAlerts(); bump(); C.loadPrices();
    if (!S.account && !SS.getItem("rt-demo-alert")) {
      SS.setItem("rt-demo-alert", "1");
      setTimeout(() => {
        if (!S.user || C.ALERTS.some(a => a.id === 99)) return;
        C.ALERTS.unshift({ id: 99, sev: "urgent", title: { ar: "ذروة كهرباء مفاجئة في مصنع الوفاء للبلاستيك", en: "Sudden electricity peak at Al-Wafa Plastics Factory" }, asset: { ar: "العداد الرئيسي", en: "Main meter" }, cost: 720, status: "open", owner: "manager", cause: { ar: "حمل إضافي ظهر فجأة خارج جدول الإنتاج.", en: "Extra load appeared outside the production schedule." }, action: { ar: "فحص الأحمال العاملة وإزاحة غير الضروري منها.", en: "Check running loads and shift non-essential ones." } });
        toast(t("newAlertToast"), "warn"); setBellShakeKey(k => k + 1); softBeep(); bump();
      }, window.__demoAlertMs || 60000);
    }
    if (!S.account && !LS.getItem("rt-tour-done")) setTimeout(() => { if (S.user) showTour(0); }, 700);
  };


  const uniqRows = (rows) => {
    const seen = new Set();
    return C.objArr(rows).filter(r => {
      if (r.id == null) return true;
      const key = String(r.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const cleanAccount = (acc) => {
    const drop = (rows, groups) => {
      const remove = new Set(groups.flatMap(g => g.remove.map(r => r.id)));
      return rows.filter(r => !remove.has(r.id));
    };
    let branches = uniqRows(acc.branches);
    let employees = uniqRows(acc.employees);
    let tasks = uniqRows(acc.tasks);
    let devices = uniqRows(acc.devices);
    let readings = uniqRows(acc.readings);
    let alerts = uniqRows(acc.alerts);
    let monitored = uniqRows(acc.monitored);
    branches = drop(branches, dedupeByExact(branches, branchKeyOf, r => timeOf(r)));
    employees = drop(employees, dedupeByExact(employees, employeeKeyOf, r => timeOf(r)));
    devices = drop(devices, deviceDuplicateGroups(devices));
    monitored = drop(monitored, dedupeByExact(monitored, monitoredKeyOf, r => timeOf(r)));
    readings = drop(readings, dedupeByExact(readings, readingKeyOf, r => timeOf(r)));
    alerts = drop(alerts, dedupeAlerts(alerts));
    tasks = drop(tasks, dedupeOpenTasks(tasks, alerts));
    return {
      ...acc,
      profile: C.isObj(acc.profile) ? acc.profile : null,
      branches, employees, tasks, devices, readings, alerts, monitored,
      passwordResets: uniqRows(acc.passwordResets),
    };
  };
  const activateAccount = (rawAcc) => {
    const acc = cleanAccount(C.isObj(rawAcc) ? rawAcc : {});
    if (!C.isObj(acc.user) || !acc.user.id) throw new Error("bad account");
    S.account = acc; accountUserId.current = acc.user.id;
    S.user = { username: acc.user.email || "", role: "owner", name: (acc.profile && typeof acc.profile.full_name === "string" && acc.profile.full_name) || acc.user.email || "صاحب الحساب" };
    setSetupAccount(null); setRecovery(false); setRecoveryError(false); recoveryRef.current = false;
    S.page = "overview"; setOpenGroup(C.groupOf("overview"));
    bump(); C.loadPrices();
    pollAccountLive().then(changed => { if (changed) bump(); }).catch(() => {});
  };
  const activateEmployee = (data, token) => {
    const emp = C.isObj(data) ? data.employee : null, acc = C.isObj(data) && C.isObj(data.account) ? data.account : {};
    if (!C.isObj(emp) || !emp.id) throw new Error("bad employee session");
    S.employee = emp; S.empToken = token;
    LS.setItem("rt-emp-token-v1", token);
    setEmployeeMode(true);
    S.account = cleanAccount({ user: { id: emp.owner_id },
      profile: C.isObj(acc.profile) ? acc.profile : null,
      branches: acc.branches, employees: acc.employees, tasks: acc.tasks,
      devices: acc.devices, readings: acc.readings, alerts: acc.alerts,
      monitored: acc.monitored, passwordResets: [], schemaOutdated: false });
    if (!S.account.employees.some(e => e.id === emp.id))
      S.account.employees = [...S.account.employees, emp];
    accountUserId.current = emp.owner_id;
    S.user = { username: typeof emp.username === "string" ? emp.username : "", role: "employee", employeeId: emp.id, name: typeof emp.name === "string" && emp.name ? emp.name : "موظف", type: emp.type };
    setSetupAccount(null); setRecovery(false); setRecoveryError(false); recoveryRef.current = false;
    S.page = "tasks"; setOpenGroup(C.groupOf("tasks")); history.replaceState(null, "", "#tasks");
    bump(); C.loadPrices();
    pollAccountLive().then(changed => { if (changed) bump(); }).catch(() => {});
  };
  const clearEmployee = () => {
    S.employee = null; S.empToken = null;
    LS.removeItem("rt-emp-token-v1");
    setEmployeeMode(false);
  };
  const handleAuthUser = async (user) => {
    if (recoveryRef.current) return;
    if (!user || accountUserId.current === user.id) return;
    accountUserId.current = user.id;
    S.accountLoading = true; S.accountError = false; bump();
    try {
      const acc = cleanAccount(await Promise.race([
        loadAccount(user),
        new Promise((_, reject) => setTimeout(() => reject(new Error("account load timeout")), 20000)),
      ]));
      S.accountLoading = false;
      if (acc.profile && acc.profile.setup_done) activateAccount(acc);
      else { setSetupAccount({ ...acc, user }); bump(); }
    } catch (e) {
      S.accountLoading = false; S.accountError = true; accountUserId.current = null; bump();
    }
  };
  useEffect(() => {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = ar() ? "rtl" : "ltr";
    document.documentElement.dataset.theme = S.theme;
    document.title = t("title") + " — ReturnTrue";
  });
  useEffect(() => {
    const empToken = LS.getItem("rt-emp-token-v1");
    if (empToken) {
      S.user = null;
      employeeSessionApi(empToken).then(({ status, json }) => {
        if (status === 200 && json && json.ok && C.isObj(json.employee)) activateEmployee(json, empToken);
        else { clearEmployee(); bump(); }
      }).catch(() => { clearEmployee(); bump(); });
    } else if (S.user && (C.USERS[S.user.username] || (S.user.role === "employee" && C.currentEmployee() && C.currentEmployee().active !== false))) enterApp();
    else S.user = null;
    let authSub = null;
    if (supabaseConfigured) {
      supabase.auth.getSession().then(({ data }) => { if (data && data.session && data.session.user && !S.user && !LS.getItem("rt-emp-token-v1")) handleAuthUser(data.session.user); })
        .catch(() => { try { Object.keys(window.localStorage).filter(k => k.startsWith("sb-")).forEach(k => window.localStorage.removeItem(k)); } catch (e) {} });
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") { recoveryRef.current = true; setRecoveryError(false); setRecovery(true); return; }
        if (event === "SIGNED_IN" && session && session.user && !S.account && !S.employee) handleAuthUser(session.user);
        if (event === "SIGNED_OUT" && S.account && !S.employee) { S.account = null; S.user = null; accountUserId.current = null; bump(); }
      });
      authSub = data.subscription;
    }
    const onPop = () => { if (!S.user) return; const p = (location.hash || "").replace("#", ""); const ok = C.allowedPages(); S.page = ok.includes(p) ? p : ok[0]; if (!ok.includes(p)) history.replaceState(null, "", "#" + S.page); setOpenGroup(C.groupOf(S.page)); bump(); };
    window.addEventListener("popstate", onPop);
    const priceInt = setInterval(() => { if (S.user) C.loadPrices(); }, 60000);
    const pollLive = async () => {
      if (!S.user || document.hidden) return;
      const before = S.account ? accountOpenAlertsCount() : C.openAlerts();
      const changed = S.account ? await pollAccountLive() : await C.fetchLiveReadings();
      const after = S.account ? accountOpenAlertsCount() : C.openAlerts();
      if (after > before) { toast(t("newAlertToast"), "warn"); setBellShakeKey(k => k + 1); softBeep(); }
      if (changed || after !== before) bump();
    };
    const livePollInt = setInterval(pollLive, 60000);
    const pollKick = setTimeout(pollLive, 1500);
    const liveInt = setInterval(() => {
      if (!S.user || S.account || S.livePaused || S.page !== "overview") return;
      const f = C.facData(), base = C.num(f.elec[f.elec.length - 1]);
      if (!base) return;
      S.liveElec = Math.max(0, Math.round(base * (0.97 + Math.random() * 0.06)));
      S.liveTank = Math.max(5, Math.min(98, (S.liveTank != null ? S.liveTank : 62) + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.3 ? 1 : 0)));
      bump();
    }, 3500);
    const onKey = (e) => { if (e.key === "Escape") { closeModal(); setDrawer(false); } };
    document.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("popstate", onPop); clearInterval(priceInt); clearInterval(liveInt); clearInterval(livePollInt); clearTimeout(pollKick); document.removeEventListener("keydown", onKey); if (authSub) authSub.unsubscribe(); };

  }, []);

  const clearRecovery = () => {
    recoveryRef.current = false; setRecovery(false); setRecoveryError(false);
    history.replaceState(null, "", window.location.pathname);
  };
  if (recovery || recoveryError) return <AppCtx.Provider value={app}><Login enterApp={enterApp} bump={bump} toast={toast} onAuthUser={handleAuthUser} onEmployee={activateEmployee} recovery={recovery} recoveryError={recoveryError} clearRecovery={clearRecovery} />
    {toastState && <div className={"toast toast-" + toastState.type}><Icon name={TOAST_ICON[toastState.type] || "info"} /><span>{toastState.msg}</span></div>}
  </AppCtx.Provider>;
  if (setupAccount) return <AppCtx.Provider value={app}><SetupWizard account={setupAccount} onDone={activateAccount} /></AppCtx.Provider>;
  if (!S.user) return <AppCtx.Provider value={app}><Login enterApp={enterApp} bump={bump} toast={toast} onAuthUser={handleAuthUser} onEmployee={activateEmployee} recovery={false} recoveryError={false} clearRecovery={clearRecovery} />
    {toastState && <div className={"toast toast-" + toastState.type}><Icon name={TOAST_ICON[toastState.type] || "info"} /><span>{toastState.msg}</span></div>}
  </AppCtx.Provider>;

  if (!C.allowedPages().includes(S.page)) S.page = C.allowedPages()[0];
  const allowed = C.allowedPages(), me = C.currentEmployee();
  const myAccTasks = S.employee ? accountTasksList().filter(tk => tk.employee_id === S.employee.id && tk.status !== "done") : [];
  const canAlerts = allowed.includes("alerts");
  const myAccAlerts = S.employee && canAlerts ? accountAlertsList().filter(x => x.employee_id === S.employee.id && x.status !== "resolved") : [];
  const badges = S.employee ? { alerts: myAccAlerts.length, assign: 0, tasks: myAccTasks.length, employees: 0 }
    : S.account ? { alerts: accountOpenAlertsCount(), assign: accountTasksList().filter(tk => tk.status !== "done").length, tasks: 0, employees: accountResetCount() } : { alerts: C.openAlerts(), assign: C.TASKS.filter(tk => tk.status !== "done").length, tasks: me ? C.TASKS.filter(tk => tk.employeeId === me.id && tk.status !== "done").length : 0, employees: C.isMgr() ? C.pendingAccountRequests() + C.pendingPasswordResets() : 0 };
  if (!canAlerts) badges.alerts = 0;
  const fullName = me ? C.empName(me) : (typeof S.user.name === "string" ? S.user.name : nm(S.user.name));
  const myAccAlertIds = new Set(myAccTasks.map(tk => tk.alert_id).filter(Boolean));
  const nb = S.employee ? myAccTasks.length + myAccAlerts.filter(x => !myAccAlertIds.has(x.id)).length
    : S.account ? accountOpenAlertsCount() + accountResetCount() + accountResolvedEvents().length : C.notifCount();
  const Page = S.account ? (ACCOUNT_PAGES[S.page] || AccountEmpty) : (PAGES[S.page] || Overview);
  const toggleLang = () => { S.lang = ar() ? "en" : "ar"; LS.setItem("rt-lang", S.lang); bump(); };
  const toggleTheme = () => { S.theme = S.theme === "dark" ? "light" : "dark"; LS.setItem("rt-theme-v3", S.theme); bump(); };
  const logout = async () => { if (S.account && !S.employee) await signOutAccount(); clearEmployee(); S.account = null; accountUserId.current = null; S.user = null; SS.removeItem("rt-user"); history.replaceState(null, "", " "); setDrawer(false); bump(); };
  const goRequests = (anchor) => {
    closeModal(); go("employees");
    setTimeout(() => {
      const el = document.getElementById(anchor);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };
  const openNotifs = () => {
    if (S.employee) {
      openModal(<><h3>{t("notifs")}</h3>
        <h4 className="nt-h">{t("myAssigned")} <span className="ch ch-amber">{myAccTasks.length}</span></h4>
        {myAccTasks.length ? myAccTasks.map(tk => <button key={tk.id} className="nt-row" onClick={() => { closeModal(); go("tasks"); }}>
          <span><b>{tk.title}</b><small>{t("due")}: {tk.due_date ? C.fmtDateShort(tk.due_date) : t("noDue")}</small></span>
          <SevChip s={tk.priority} /></button>)
          : <p className="mu">{t("noTasks")}</p>}
        {canAlerts && <><h4 className="nt-h">{t("yourAlerts")} <span className="ch ch-red">{myAccAlerts.length}</span></h4>
        {myAccAlerts.length ? myAccAlerts.map(x => <button key={x.id} className="nt-row" onClick={() => { closeModal(); go("alerts"); }}>
          <span><b>{x.title}</b><small>{x.asset}</small></span><SevChip s={x.sev} /></button>)
          : <p className="mu">{t("noAlerts")}</p>}</>}
      </>);
      return;
    }
    if (S.account) {
      const accAlerts = accountAlertsList().filter(x => x.status !== "resolved");
      const resets = accountResetRequests();
      const resolved = accountResolvedEvents();
      const empNameOf = (id) => { const e = S.account.employees.find(x => x.id === id); return e ? e.name : ""; };
      openModal(<><h3>{t("notifs")}</h3>
        <h4 className="nt-h">{t("resolvedBell")} <span className="ch ch-green">{resolved.length}</span></h4>
        {resolved.length ? resolved.map(e => <button key={e.id} className="nt-row" onClick={() => { closeModal(); if (e.taskId) { go("assign"); openAccountTask(app, e.taskId); } else { go("alerts"); openAccountAlert(app, e.alertId); } }}>
          <span><b>{e.title}</b><small>{empNameOf(e.employeeId)}{e.at ? " · " + new Date(e.at).toLocaleString(C.loc(), { dateStyle: "medium", timeStyle: "short" }) : ""}</small></span>
          <span className="ch ch-green">{t("doneStatus")}</span></button>)
          : <p className="mu">{t("noResolvedBell")}</p>}
        <h4 className="nt-h">{t("resetRequests")} <span className="ch ch-amber">{resets.length}</span></h4>
        {resets.length ? resets.map(r => <button key={r.id} className="nt-row" onClick={() => goRequests("resetRequests")}>
          <span><b>{r.emp.name}</b><small>{t("resetReqText")} · <span dir="ltr">{r.username}</span></small></span>
          <span className="ch ch-amber">{t("setNewPass")}</span></button>)
          : <p className="mu">{t("noResetReqs")}</p>}
        <h4 className="nt-h">{t("openAlertsBell")} <span className="ch ch-red">{accAlerts.length}</span></h4>
        {accAlerts.length ? accAlerts.slice(0, 8).map(x => <button key={x.id} className="nt-row" onClick={() => { closeModal(); go("alerts"); }}>
          <span><b>{x.title}</b><small>{x.asset} · {fmt(x.cost)} {t("jod")}</small></span>
          <SevChip s={x.sev} /></button>)
          : <p className="mu">{t("noOpenAlertsBell")}</p>}
      </>);
      if (resolved.length) markAccountResolvedSeen(resolved).then(() => bump());
      return;
    }
    if (C.isMgr()) {
      const resets = C.PASSWORD_RESETS.filter(r => r.status === "pending");
      const reqs = C.ACCOUNT_REQUESTS.filter(r => r.status === "pending");
      const alerts = C.visibleAlerts().filter(a => a.status !== "resolved");
      const resolved = C.unseenResolved();
      openModal(<><h3>{t("notifs")}</h3>
        <h4 className="nt-h">{t("resolvedBell")} <span className="ch ch-green">{resolved.length}</span></h4>
        {resolved.length ? resolved.map(e => <button key={e.id} className="nt-row" onClick={() => { closeModal(); if (e.taskId) { go("assign"); openTaskModal(app, e.taskId); } else { go("alerts"); openAlertModal(app, e.alertId); } }}>
          <span><b>{C.taskText(e.title)}</b><small>{C.empName(C.empById(e.employeeId))}{e.at ? " · " + new Date(e.at).toLocaleString(C.loc(), { dateStyle: "medium", timeStyle: "short" }) : ""}</small></span>
          <span className="ch ch-green">{t("doneStatus")}</span></button>)
          : <p className="mu">{t("noResolvedBell")}</p>}
        <h4 className="nt-h">{t("resetRequests")} <span className="ch ch-amber">{resets.length}</span></h4>
        {resets.length ? resets.map(r => {
          const emp = C.empById(r.employeeId);
          return <button key={r.id} className="nt-row" onClick={() => goRequests("resetRequests")}>
            <span><b>{emp ? C.empName(emp) : r.username}</b><small>{t("resetReqText")} · <span dir="ltr">{r.username}</span></small></span>
            <span className="ch ch-amber">{t("setNewPass")}</span></button>;
        }) : <p className="mu">{t("noResetReqs")}</p>}
        <h4 className="nt-h">{t("accountRequests")} <span className="ch ch-amber">{reqs.length}</span></h4>
        {reqs.length ? reqs.map(r => <button key={r.id} className="nt-row" onClick={() => goRequests("accountRequests")}>
          <span><b>{r.name}</b><small><span dir="ltr">{r.username}</span> · {r.phone}</small></span>
          <span className="ch ch-amber">{t("approveReq")}</span></button>)
          : <p className="mu">{t("noAccountReqs")}</p>}
        <h4 className="nt-h">{t("openAlertsBell")} <span className="ch ch-red">{alerts.length}</span></h4>
        {alerts.length ? alerts.slice(0, 8).map(a => <button key={a.id} className="nt-row" onClick={() => { closeModal(); go("alerts"); }}>
          <span><b>{nm(a.title)}</b><small>{nm(a.asset)}</small></span><SevChip s={a.sev} /></button>)
          : <p className="mu">{t("noOpenAlertsBell")}</p>}
      </>);
      if (resolved.length) { C.markResolvedSeen(); bump(); }
      return;
    }
    const tasks = C.myOpenTasks(), alerts = C.visibleAlerts().filter(a => a.status !== "resolved");
    openModal(<><h3>{t("notifs")}</h3>
      <h4 className="nt-h">{t("myAssigned")} <span className="ch ch-amber">{tasks.length}</span></h4>
      {tasks.length ? tasks.map(tk => <button key={tk.id} className="nt-row" onClick={() => { closeModal(); go("tasks"); openTaskModal(app, tk.id); }}>
        <span><b>{C.taskText(tk.title)}</b><small>{t("due")}: {tk.due ? C.fmtDate(tk.due) : t("noDue")}</small></span><SevChip s={tk.priority} /></button>)
        : <p className="mu">{t("noTasks")}</p>}
      {canAlerts && <><h4 className="nt-h">{t("yourAlerts")} <span className="ch ch-red">{alerts.length}</span></h4>
      {alerts.length ? alerts.map(a => <button key={a.id} className="nt-row" onClick={() => { closeModal(); openAlertModal(app, a.id); }}>
        <span><b>{nm(a.title)}</b><small>{nm(a.asset)}</small></span><SevChip s={a.sev} /></button>)
        : <p className="mu">{t("noAlerts")}</p>}</>}
    </>);
  };
  const Search = ({ id }) => {
    const [q, setQ] = useState("");
    const needle = q.trim().toLowerCase();
    const pageHits = needle ? allowed.filter(p => t(p).toLowerCase().includes(needle) || p.includes(needle))
      .map(p => ({ key: "page-" + p, label: t(p), page: p })) : [];
    const accHits = needle && S.account && !S.employee ? [
      ...S.account.branches.map(b => ({ key: "br-" + b.id, label: b.name, sub: t("branches"), page: "branches", hay: b.name + " " + (b.region || "") })),
      ...S.account.employees.map(e => ({ key: "em-" + e.id, label: e.name, sub: t("employees"), page: "employees", hay: e.name + " " + (e.username || "") })),
      ...(S.account.devices || []).map(d => ({ key: "dv-" + d.id, label: d.name, sub: t("sensors"), page: "sensors", hay: d.name + " " + (d.serial || "") + " " + (d.asset_name || "") })),
      ...accountTasksList().map(tk => ({ key: "tk-" + tk.id, label: tk.title, sub: t("assign"), page: "assign", hay: tk.title })),
      ...accountAlertsList().map(x => ({ key: "al-" + x.id, label: x.title, sub: t("alerts"), page: "alerts", hay: x.title + " " + x.asset })),
    ].filter(h => allowed.includes(h.page) && h.hay.toLowerCase().includes(needle)).slice(0, 8) : [];
    const seenHit = new Set();
    const hits = [...pageHits, ...accHits].filter(h => {
      const key = h.page + ":" + String(h.label).trim().toLowerCase();
      if (seenHit.has(key)) return false;
      seenHit.add(key);
      return true;
    }).slice(0, 8);
    return <div className="tb-search">
      <input type="search" placeholder={t("search")} value={q} onChange={e => setQ(e.target.value)} />
      {hits.length > 0 && <div className="sr">{hits.map(h => <button key={h.key} onClick={() => { setQ(""); setDrawer(false); go(h.page); }}>{h.label}{h.sub ? <small> · {h.sub}</small> : null}</button>)}</div>}
    </div>;
  };
  const tourSteps = [[t("tour1t"), t("tour1p"), "alerts"], [t("tour2t"), t("tour2p"), "savings"], [t("tour3t"), t("tour3p"), "reports"]];
  const taskPage = allowed.includes("tasks") ? "tasks" : "assign";
  const bottomItems = ["overview", "alerts", taskPage, "assets"].filter(p => allowed.includes(p));

  return <AppCtx.Provider value={app}>
    <div id="appView">
      <header className="tb">
        <button className="ib menu-btn" aria-label="Menu" onClick={() => setDrawer(true)}><Icon name="menu" /></button>
        <div className="tb-brand"><span className="bm small"><Logo /></span><strong>{t(S.page)}</strong></div>
        <Search />
        <button id="notifBtn" key={bellShakeKey} className={"ib" + (bellShakeKey ? " bell-shake" : "")} aria-label={C.isMgr() ? t("alerts") : t("notifs")} onClick={openNotifs} style={{ position: "relative" }}>
          <Icon name="alerts" />{nb ? <span className="nv-badge" style={{ position: "absolute", top: -6, insetInlineEnd: -6, minWidth: 20, height: 20, fontSize: ".72rem" }}>{nb}</span> : null}
        </button>
        <span className="lb"><span className="dot"></span><span>{t("live")}</span></span>
        <button className="btn btn-cancel" onClick={toggleLang}>{ar() ? "EN" : "عربي"}</button>
        <button className="ib" aria-label="Theme" onClick={toggleTheme}><Icon name={S.theme === "dark" ? "sun" : "moon"} /></button>
        <div className="uc"><span title={fullName}>{C.shortName(fullName)}</span><small>{me ? C.empTypeLabel(me.type) : t(S.user.role === "owner" ? "roleOwner" : S.user.role === "admin" ? "roleAdmin" : S.user.role === "manager" ? "roleManager" : "roleTech")}</small></div>
        <button className="btn btn-red" onClick={logout}>{t("logout")}</button>
      </header>

      {drawer && <div className="dr-overlay" onClick={() => setDrawer(false)}></div>}
      <nav className={"dr" + (drawer ? " open" : "")} aria-label="Navigation">
        <div className="dr-head">
          <div className="dr-brand"><span className="bm small"><Logo /></span><strong>{t("brand")}</strong></div>
          <button className="ib dr-close" aria-label="Close" onClick={() => setDrawer(false)}><Icon name="close" /></button>
        </div>
        <div className="dr-tools">
          <Search />
          <div className="dr-tools-row">
            <button className="btn btn-cancel" onClick={toggleLang}>{ar() ? "EN" : "عربي"}</button>
            <button className="ib" aria-label="Theme" onClick={toggleTheme}><Icon name={S.theme === "dark" ? "sun" : "moon"} /></button>
            <span className="lb"><span className="dot"></span><span>{t("live")}</span></span>
          </div>
        </div>
        <div id="navTree">
          {C.NAV.map(g => {
            const items = g.items.filter(i => allowed.includes(i[0]));
            if (!items.length) return null;
            const col = g.group !== openGroup;
            return <div className="nv-group" key={g.group}>
              <button className={"nv-group-btn" + (col ? " collapsed" : "")} aria-expanded={!col}
                onClick={() => setOpenGroup(openGroup === g.group ? null : g.group)}>
                <span>{t(g.group)}</span><span className="chev"><Icon name="chevron" /></span></button>
              {!col && <div className="nv-items">
                {items.map(([page, ico]) => <button key={page} className={"nv-item" + (S.page === page ? " active" : "")}
                  onClick={() => { go(page); setDrawer(false); }}>
                  <span className="ico"><Icon name={ico} /></span><span className="nv-label" title={t(page)}>{t(page)}</span>
                  {badges[page] ? <span className={"nv-badge" + (page === "alerts" ? "" : " nv-badge-count")}>{badges[page]}</span> : null}
                </button>)}
              </div>}
            </div>;
          })}
        </div>
        <div className="dr-foot">ReturnTrue · {t("slogan")}</div>
      </nav>

      <main className="pa-wrap page-enter" key={S.page + S.lang}>
        <div className="breadcrumb">{S.page === "overview" ? <>{t("home")} / <b>{t("overview")}</b></> : <>{t("home")} / {t(C.groupOf(S.page))} / <b>{t(S.page)}</b></>}</div>
        <div className="pa-head"><h2>{t(S.page)}</h2><div className="pa-actions"></div></div>
        <div id="pageContent">{S.account ? <SchemaBanner /> : null}<Page /></div>
        <footer className="pa-foot"><TeamLogo /><span className="pa-foot-note">{S.account ? ((S.account.profile && S.account.profile.company_name) || "") : t("footerDemo")} · نرجعلك نتيجة صحيحة</span></footer>
      </main>
      <nav className="bnav" aria-label="Main">
        {bottomItems.map(p => <button key={p} className={S.page === p ? "active" : ""} onClick={() => { setDrawer(false); go(p); }}>
          <Icon name={p === "assign" ? "tasks" : p} /><span>{t(p)}</span>
          {badges[p] ? <span className={"nv-badge" + (p === "alerts" ? "" : " nv-badge-count")}>{badges[p]}</span> : null}
        </button>)}
        <button onClick={() => setDrawer(true)}><Icon name="menu" /><span>{t("menu")}</span></button>
      </nav>
    </div>

    {modal && <div className="mo" onClick={e => { if (e.target === e.currentTarget) closeModal(); }}>
      <div className="modal" role="dialog" aria-modal="true">
        <button className="ib mc" aria-label="Close" onClick={closeModal}><Icon name="close" /></button>
        <div id="modalBody">{modal}</div>
      </div>
    </div>}
    {toastState && <div className={"toast toast-" + toastState.type}><Icon name={TOAST_ICON[toastState.type] || "info"} /><span>{toastState.msg}</span></div>}
    {tour >= 0 && <div className="tour-bubble">
      <span className="tour-ico"><Icon name={tourSteps[tour][2]} /></span>
      <div className="tour-txt"><b>{tourSteps[tour][0]}</b><p>{tourSteps[tour][1]}</p>
        <div className="tour-dots">{tourSteps.map((_, i) => <i key={i} className={i === tour ? "on" : ""}></i>)}</div></div>
      <div className="tour-btns">
        <button className="btn btn-sm btn-cancel" onClick={() => showTour(3)}>{t("tourSkip")}</button>
        <button className="btn btn-sm btn-run" onClick={() => showTour(tour + 1)}>{tour === 2 ? t("tourDone") : t("tourNext")}</button>
      </div>
    </div>}
    {scenario && <div className="scenario-bar">
      <span className="sc-step">{scenario.step}/4</span><span className="sc-text">{scenario.text}</span>
      <span className="sc-dots">{[1, 2, 3, 4].map(i => <i key={i} className={i <= scenario.step ? "on" : ""}></i>)}</span>
      <button className="btn btn-sm btn-danger" onClick={stopScenario}>{t("scenarioStop")}</button>
    </div>}
  </AppCtx.Provider>;
}

function Login({ enterApp, bump, toast, onAuthUser, onEmployee, recovery, recoveryError, clearRecovery }) {
  const [view, setView] = useState(recoveryError ? "resetExpired" : recovery ? "resetNew" : supabaseConfigured ? "signin" : "demo");
  const [user, setUser] = useState(""), [pass, setPass] = useState(""), [err, setErr] = useState(""), [show, setShow] = useState(false);
  const [modal, setModal] = useState(null), [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [auth, setAuth] = useState({ name: "", company: "", email: "", password: "", confirm: "" });
  const [req, setReq] = useState({ name: "", phone: "", branch: "sahab", type: "maintenance", username: "", password: "", confirm: "" });
  const [reqErr, setReqErr] = useState(""), autoUser = useRef(false);
  const [rst, setRst] = useState({ username: "", phone: "" });
  const [rstErr, setRstErr] = useState(""), [rstMsg, setRstMsg] = useState("");
  useEffect(() => { if (recovery) setView("resetNew"); }, [recovery]);
  const goView = (v) => { setView(v); setErr(""); };
  const setAuthField = (patch) => { setAuth(a => ({ ...a, ...patch })); setErr(""); };
  const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim());
  const demo = () => {
    clearRecovery();
    const rec = C.USERS.admin1234;
    S.user = { username: "admin1234", role: rec.role, name: rec.name };
    SS.setItem("rt-user", JSON.stringify(S.user));
    enterApp();
  };
  const tryRealEmployee = async (u, p) => {
    setBusy(true);
    let out = null;
    try { out = await employeeLoginApi(u, p); } catch (ex) { out = null; }
    setBusy(false);
    if (out && out.status === 200 && out.json && out.json.ok && out.json.token) {
      clearRecovery(); onEmployee(out.json, out.json.token); return true;
    }
    setErr(out && out.status === 401 ? t("wrong") : t("authError"));
    return false;
  };
  const submit = async (e) => {
    e.preventDefault();
    const u = C.normU(user), p = C.normD(pass);
    const empLogin = C.employeeLogin(u, p);
    if (empLogin && empLogin.emp) {
      const emp = empLogin.emp;
      S.user = { username: u, role: "employee", employeeId: emp.id, name: emp.name, type: emp.type };
      SS.setItem("rt-user", JSON.stringify(S.user)); enterApp(); return;
    }
    const rec = C.USERS[u];
    if (rec && p === "1234") {
      S.user = { username: u, role: rec.role, name: rec.name };
      SS.setItem("rt-user", JSON.stringify(S.user)); enterApp(); return;
    }
    await tryRealEmployee(u, p);
  };
  const submitSignIn = async (e) => {
    e.preventDefault();
    const ident = auth.email.trim();
    if (!ident || !auth.password) { setErr(t("fillAllFields")); return; }
    if (!ident.includes("@")) { await tryRealEmployee(C.normU(ident), C.normD(auth.password)); return; }
    if (!emailOk(ident)) { setErr(t("emailInvalid")); return; }
    setBusy(true);
    const { data, error } = await signInEmail(auth.email.trim(), auth.password);
    setBusy(false);
    if (error) { setErr(C.authErrText(error)); return; }
    clearRecovery();
    if (data.user) onAuthUser(data.user);
  };
  const submitSignUp = async (e) => {
    e.preventDefault();
    if (!auth.name.trim() || !auth.company.trim() || !auth.email.trim() || !auth.password || !auth.confirm) { setErr(t("fillAllFields")); return; }
    if (!emailOk(auth.email)) { setErr(t("emailInvalid")); return; }
    if (auth.password.length < 6) { setErr(t("passMin6")); return; }
    if (auth.password !== auth.confirm) { setErr(t("passMismatch")); return; }
    setBusy(true);
    const { data, error } = await signUpEmail({ name: auth.name.trim(), company: auth.company.trim(), email: auth.email.trim(), password: auth.password });
    setBusy(false);
    if (error) { setErr(C.authErrText(error)); return; }
    if (data.session && data.user) { clearRecovery(); onAuthUser(data.user); return; }
    setAuthField({ password: "", confirm: "" }); setNotice(""); goView("confirmSent");
  };
  const resendConfirm = async () => {
    setBusy(true);
    const { error } = await resendConfirmation(auth.email.trim());
    setBusy(false);
    if (error) { setErr(C.authErrText(error)); return; }
    setNotice(t("confirmResent"));
  };
  const submitForgot = async (e) => {
    e.preventDefault();
    if (!emailOk(auth.email)) { setErr(t("emailInvalid")); return; }
    setBusy(true);
    const { error } = await sendPasswordReset(auth.email.trim());
    setBusy(false);
    if (error) { setErr(C.authErrText(error)); return; }
    setAuthField({ password: "", confirm: "" }); setNotice(""); goView("resetSent");
  };
  const submitResetNew = async (e) => {
    e.preventDefault();
    if (!auth.password || !auth.confirm) { setErr(t("fillAllFields")); return; }
    if (auth.password.length < 6) { setErr(t("passMin6")); return; }
    if (auth.password !== auth.confirm) { setErr(t("passMismatch")); return; }
    setBusy(true);
    const { error } = await updatePassword(auth.password);
    setBusy(false);
    if (error) {
      if (/expired|invalid|session|token|jwt|not authenticated|auth session/i.test(error.message || "")) { setErr(""); goView("resetExpired"); return; }
      setErr(C.authErrText(error)); return;
    }
    if (toast) toast(t("passUpdated"), "success");
    clearRecovery();
    const { data } = await supabase.auth.getUser();
    if (data && data.user) onAuthUser(data.user);
    else { setNotice(t("passUpdatedLogin")); goView("signin"); }
  };
  const openModal = (kind) => {
    setReqErr(""); setRstErr(""); setRstMsg(""); setNotice("");
    setModal(kind);
  };
  const closeModal = () => setModal(null);
  useEffect(() => {
    if (!modal) return;
    const onKey = (e) => { if (e.key === "Escape") setModal(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modal]);
  const setReqField = (patch) => { setReq(r => ({ ...r, ...patch })); setReqErr(""); };
  const onReqName = (v) => {
    if (!req.username || autoUser.current) {
      autoUser.current = true;
      setReqField({ name: v, username: C.suggestUsername(v) });
    } else setReqField({ name: v });
  };
  const submitReq = (e) => {
    e.preventDefault();
    const username = C.normU(req.username), password = C.normD(req.password);
    if (!req.name.trim() || !req.phone.trim() || !req.branch || !req.type || !username || !password || !C.normD(req.confirm)) { setReqErr(t("fillAllFields")); return; }
    if (password.length < 4) { setReqErr(t("passTooShort")); return; }
    if (password !== C.normD(req.confirm)) { setReqErr(t("passMismatch")); return; }
    if (C.usernameTaken(username) || C.USERS[username]) { setReqErr(t("usernameTaken")); return; }
    if (C.usernamePending(username)) { setReqErr(t("usernamePending")); return; }
    C.submitAccountRequest({ name: req.name.trim(), phone: req.phone.trim(), branch: req.branch, type: req.type, username, password });
    setReq({ name: "", phone: "", branch: "sahab", type: "maintenance", username: "", password: "", confirm: "" });
    autoUser.current = false;
    closeModal(); setNotice(t("accountReqSent"));
  };
  const submitRst = (e) => {
    e.preventDefault();
    const username = C.normU(rst.username);
    if (!username || !rst.phone.trim()) { setRstErr(t("fillAllFields")); return; }
    if (C.USERS[username]) { setRstErr(""); setRstMsg(t("demoAccountPass")); return; }
    C.submitPasswordReset(username, rst.phone.trim());
    setRst({ username: "", phone: "" });
    closeModal(); setNotice(t("passResetSent"));
  };
  const submitEmpRst = async (e) => {
    e.preventDefault();
    const username = C.normU(rst.username);
    if (!username || !rst.phone.trim()) { setRstErr(t("fillAllFields")); return; }
    setBusy(true);
    try {
      await submitEmployeeResetRequest(username, rst.phone.trim());
    } catch (ex) {
      setBusy(false);
      setRstErr(t("authError"));
      return;
    }
    setBusy(false);
    setRst({ username: "", phone: "" });
    closeModal(); setNotice(t("passResetSent"));
  };
  const passField = (id, label, value, onChange, autoComplete) => <>
    <label htmlFor={id}>{label}</label>
    <div className="pass-wrap">
      <input id={id} type={show ? "text" : "password"} dir="ltr" autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck="false" required
        value={value} onChange={onChange} />
      <button type="button" className="ib" aria-label="Show password" onClick={() => setShow(!show)}><Icon name="eye" /></button>
    </div>
  </>;
  return <section className="lg-view">
    <LoginBg />
    <div className="lg-card">
      <div className="bm"><Logo /></div>
      <h1>{t("loginHead")}</h1>
      <p className="lg-tag">{t("tagline")}</p>
      <p className="lg-sub">{t("loginSub")}</p>
      {!supabaseConfigured && <div className="lg-notice" role="status"><b>{t("notConnectedTitle")}</b><span>{t("notConnectedSub")}</span></div>}
      {supabaseConfigured && view !== "resetNew" && view !== "resetExpired" && <div className="lg-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={view === "signin"} className={view === "signin" ? "on" : ""} onClick={() => goView("signin")}>{t("signInTab")}</button>
        <button type="button" role="tab" aria-selected={view === "signup"} className={view === "signup" ? "on" : ""} onClick={() => goView("signup")}>{t("signUpTab")}</button>
      </div>}
      {notice && <p className="lg-ok" role="status">{notice}</p>}
      {S.accountLoading && <p className="lg-ok" role="status">{t("working")}</p>}
      {S.accountError && <p className="lg-error" role="alert">{t("setupLoadErr")}</p>}
      {view === "signin" && supabaseConfigured && <form onSubmit={submitSignIn}>
        <label htmlFor="authEmail">{t("emailOrUser")}</label>
        <input id="authEmail" type="text" dir="ltr" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" required
          value={auth.email} onChange={e => setAuthField({ email: e.target.value })} />
        {passField("authPass", t("pass"), auth.password, e => setAuthField({ password: e.target.value }), "current-password")}
        <div className="lg-forgot">
          <button type="button" className="lk" onClick={() => goView("forgot")}>{t("forgotPass")}</button>
          <button type="button" className="lk" onClick={() => openModal("empForgot")}>{t("empForgotPass")}</button>
        </div>
        {err && <p className="lg-error">{err}</p>}
        <button type="submit" className="btn btn-p btn-bl" disabled={busy}>{busy ? t("working") : t("login")}</button>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => goView("signup")}>{t("noAccountYet")}</button>
        </div>
      </form>}
      {view === "signup" && supabaseConfigured && <form onSubmit={submitSignUp}>
        <label htmlFor="suFullName">{t("fullName")}</label>
        <input id="suFullName" type="text" autoComplete="name" required value={auth.name} onChange={e => setAuthField({ name: e.target.value })} />
        <label htmlFor="suCompanyName">{t("companyName")}</label>
        <input id="suCompanyName" type="text" autoComplete="organization" required value={auth.company} onChange={e => setAuthField({ company: e.target.value })} />
        <label htmlFor="suEmail">{t("emailAddr")}</label>
        <input id="suEmail" type="email" dir="ltr" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck="false" required
          value={auth.email} onChange={e => setAuthField({ email: e.target.value })} />
        {passField("suPass", t("pass"), auth.password, e => setAuthField({ password: e.target.value }), "new-password")}
        <label htmlFor="suConfirm">{t("confirmPass")}</label>
        <input id="suConfirm" type={show ? "text" : "password"} dir="ltr" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck="false" required
          value={auth.confirm} onChange={e => setAuthField({ confirm: e.target.value })} />
        {err && <p className="lg-error">{err}</p>}
        <button type="submit" className="btn btn-p btn-bl mt" disabled={busy}>{busy ? t("working") : t("createAccount")}</button>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => goView("signin")}>{t("haveAccount")}</button>
        </div>
      </form>}
      {view === "confirmSent" && <div>
        <h3 className="lg-form-title">{t("confirmTitle")}</h3>
        <p className="lg-sub">{t("confirmSub")}</p>
        <p className="lg-sub" dir="ltr">{auth.email}</p>
        {err && <p className="lg-error">{err}</p>}
        <button type="button" className="btn btn-p btn-bl mt" disabled={busy} onClick={resendConfirm}>{busy ? t("working") : t("resendConfirm")}</button>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => goView("signin")}>{t("backToLogin")}</button>
        </div>
      </div>}
      {view === "forgot" && <form onSubmit={submitForgot}>
        <h3 className="lg-form-title">{t("forgotPass")}</h3>
        <p className="lg-sub">{t("resetSub")}</p>
        <label htmlFor="fgEmail">{t("emailAddr")}</label>
        <input id="fgEmail" type="email" dir="ltr" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck="false" required
          value={auth.email} onChange={e => setAuthField({ email: e.target.value })} />
        {err && <p className="lg-error">{err}</p>}
        <button type="submit" className="btn btn-p btn-bl mt" disabled={busy}>{busy ? t("working") : t("sendResetLink")}</button>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => goView("signin")}>{t("backToLogin")}</button>
        </div>
      </form>}
      {view === "resetSent" && <div>
        <h3 className="lg-form-title">{t("resetSentTitle")}</h3>
        <p className="lg-sub">{t("resetSentSub")}</p>
        <p className="lg-sub" dir="ltr">{auth.email}</p>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => goView("signin")}>{t("backToLogin")}</button>
        </div>
      </div>}
      {view === "resetNew" && <form onSubmit={submitResetNew}>
        <h3 className="lg-form-title">{t("setNewPass")}</h3>
        <p className="lg-sub">{t("resetNewSub")}</p>
        {passField("rcPass", t("newPass"), auth.password, e => setAuthField({ password: e.target.value }), "new-password")}
        <label htmlFor="rcConfirm">{t("confirmPass")}</label>
        <input id="rcConfirm" type={show ? "text" : "password"} dir="ltr" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck="false" required
          value={auth.confirm} onChange={e => setAuthField({ confirm: e.target.value })} />
        {err && <p className="lg-error">{err}</p>}
        <button type="submit" className="btn btn-p btn-bl mt" disabled={busy}>{busy ? t("working") : t("saveNewPass")}</button>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => { clearRecovery(); goView("signin"); }}>{t("backToLogin")}</button>
        </div>
      </form>}
      {view === "resetExpired" && <div>
        <h3 className="lg-form-title">{t("resetLinkExpiredTitle")}</h3>
        <p className="lg-sub">{t("resetLinkExpiredSub")}</p>
        <button type="button" className="btn btn-p btn-bl mt" onClick={() => goView("forgot")}>{t("requestNewResetLink")}</button>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => { clearRecovery(); goView("signin"); }}>{t("backToLogin")}</button>
        </div>
      </div>}
      {view === "demo" && <>
        <button type="button" className="btn btn-p btn-bl btn-demo" onClick={demo}>{t("demoEnter")}</button>
        <p className="lg-demo-sub">{t("demoEnterSub")}</p>
        <div className="lg-or"><span>{ar() ? "أو سجّل دخولك" : "Or sign in"}</span></div>
        <form onSubmit={submit}>
          <label htmlFor="loginUser">{t("user")}</label>
          <input id="loginUser" type="text" dir="ltr" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" enterKeyHint="next" required
            value={user} onChange={e => { setUser(e.target.value); setErr(""); }} />
          <label htmlFor="loginPass">{t("pass")}</label>
          <div className="pass-wrap">
            <input id="loginPass" type={show ? "text" : "password"} dir="ltr" autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck="false" enterKeyHint="go" required
              value={pass} onChange={e => { setPass(e.target.value); setErr(""); }} />
            <button type="button" className="ib" aria-label="Show password" onClick={() => setShow(!show)}><Icon name="eye" /></button>
          </div>
          <div className="lg-forgot">
            <button type="button" className="lk" onClick={() => openModal("forgot")}>{t("forgotPass")}</button>
          </div>
          {err && <p className="lg-error">{err}</p>}
          <button type="submit" className="btn btn-p btn-bl">{t("login")}</button>
        </form>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => openModal("create")}>{t("createAccount")}</button>
        </div>
        {supabaseConfigured && <div className="lg-create">
          <button type="button" className="lk" onClick={() => goView("signin")}>{t("backToLogin")}</button>
        </div>}
      </>}
      {view !== "demo" && view !== "resetNew" && view !== "resetExpired" && supabaseConfigured && <>
        <div className="lg-or"><span>{ar() ? "أو" : "Or"}</span></div>
        <button type="button" className="btn btn-cancel btn-bl" onClick={demo}>{t("demoEnter")}</button>
        <div className="lg-create">
          <button type="button" className="lk" onClick={() => goView("demo")}>{t("demoAccountsLink")}</button>
        </div>
      </>}
      <div className="lg-foot">
        <TeamLogo small /><span>نرجعلك نتيجة صحيحة</span>
        <button type="button" className="lk" onClick={() => { S.lang = ar() ? "en" : "ar"; LS.setItem("rt-lang", S.lang); bump(); }}>{ar() ? "EN" : "عربي"}</button>
      </div>
    </div>
    {modal === "create" && <div className="mo" onClick={e => { if (e.target === e.currentTarget) closeModal(); }}>
      <div className="modal" role="dialog" aria-modal="true">
        <button type="button" className="ib mc" aria-label="Close" onClick={closeModal}><Icon name="close" /></button>
        <h3>{t("createAccount")}</h3>
        {reqErr && <div className="emp-err" role="alert">{reqErr}</div>}
        <form onSubmit={submitReq}>
          <label htmlFor="reqName">{t("fullName")}</label>
          <input id="reqName" type="text" autoComplete="name" value={req.name}
            onChange={e => onReqName(e.target.value)} />
          <label htmlFor="reqPhone">{t("phonePlain")}</label>
          <input id="reqPhone" type="text" dir="ltr" autoComplete="tel" placeholder="07…" value={req.phone}
            onChange={e => setReqField({ phone: e.target.value })} />
          <div className="fg">
            <div><label>{t("branch")}</label>
              <Dropdown options={C.BRANCHES.map(b => ({ value: b.id, label: nm(b.name) }))}
                value={req.branch} onPick={v => setReqField({ branch: v })} /></div>
            <div><label>{t("empType")}</label>
              <Dropdown options={C.EMP_TYPES.map(k => ({ value: k, label: C.empTypeLabel(k) }))}
                value={req.type} onPick={v => setReqField({ type: v })} /></div>
          </div>
          <label htmlFor="reqUser">{t("desiredUsername")}</label>
          <input id="reqUser" type="text" dir="ltr" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck="false"
            placeholder="name1234" value={req.username}
            onChange={e => { autoUser.current = false; setReqField({ username: e.target.value }); }} />
          <div className="fg">
            <div><label htmlFor="reqPass">{t("pass")}</label>
              <input id="reqPass" type="password" dir="ltr" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck="false"
                value={req.password} onChange={e => setReqField({ password: e.target.value })} /></div>
            <div><label htmlFor="reqConfirm">{t("confirmPass")}</label>
              <input id="reqConfirm" type="password" dir="ltr" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck="false"
                value={req.confirm} onChange={e => setReqField({ confirm: e.target.value })} /></div>
          </div>
          <div className="fx mt">
            <button type="submit" className="btn btn-p">{t("submitRequest")}</button>
            <button type="button" className="btn btn-cancel" onClick={closeModal}>{t("cancelBtn")}</button>
          </div>
        </form>
      </div>
    </div>}
    {(modal === "forgot" || modal === "empForgot") && <div className="mo" onClick={e => { if (e.target === e.currentTarget) closeModal(); }}>
      <div className="modal" role="dialog" aria-modal="true">
        <button type="button" className="ib mc" aria-label="Close" onClick={closeModal}><Icon name="close" /></button>
        <h3>{modal === "empForgot" ? t("empForgotPass") : t("forgotPass")}</h3>
        {modal === "empForgot" && <p className="mu">{t("empForgotSub")}</p>}
        {rstErr && <div className="emp-err" role="alert">{rstErr}</div>}
        {rstMsg && <p className="lg-ok" role="status">{rstMsg}</p>}
        <form onSubmit={modal === "empForgot" ? submitEmpRst : submitRst}>
          <label htmlFor="rstUser">{t("user")}</label>
          <input id="rstUser" type="text" dir="ltr" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false"
            value={rst.username} onChange={e => { setRst(r => ({ ...r, username: e.target.value })); setRstErr(""); setRstMsg(""); }} />
          <label htmlFor="rstPhone">{t("phonePlain")}</label>
          <input id="rstPhone" type="text" dir="ltr" autoComplete="tel" placeholder="07…" value={rst.phone}
            onChange={e => { setRst(r => ({ ...r, phone: e.target.value })); setRstErr(""); setRstMsg(""); }} />
          <div className="fx mt">
            <button type="submit" className="btn btn-p" disabled={busy}>{busy ? t("working") : t("submitRequest")}</button>
            <button type="button" className="btn btn-cancel" onClick={closeModal}>{t("cancelBtn")}</button>
          </div>
        </form>
      </div>
    </div>}
  </section>;
}
