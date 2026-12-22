import React, { useRef, useState } from "react";
import * as C from "../core.js";
import {
  Icon, ActionButton, Trunc, NameCell, Wrap, Delta, Empty, SevChip, StatusChip,
  Dropdown, LineChart, Sparkline, Count, useApp,
} from "../ui.jsx";

const {
  S, t, ar, nm, fmt, fmtShort, facData, facName, visibleAlerts, openAlerts,
  isMgr, currentEmployee, empName, empTypeLabel, branchName, taskText,
  completeTask, reopenTask, assignAlertToEmployee, resolveAlertByEmployee, loadPrices, TARIFF, loc,
  num, fmtDateShort, empById, alertMine, shortName,
} = C;

const PRICE_COLORS = {
  brent: "var(--fuel)", wti: "var(--elec)", heatingOil: "var(--gen)",
  rbob: "var(--fleet)", natGas: "var(--sensor)",
};
const priceText = (p) => "$" + num(p.price).toFixed(num(p.price) < 10 ? 3 : 2);
const fetchedTime = () => new Date(S.prices.fetchedAt).toLocaleTimeString(loc());

function PriceCards() {
  if (S.priceError && !S.prices) return <div className="eb">{t("priceError")}</div>;
  if (!S.prices) return <p className="mu">{t("priceLoading")}</p>;
  return <>
    <div className="grid grid-kpi">{S.prices.prices.map(p =>
      <div className="rg kpi" key={p.id} style={{ "--ac": PRICE_COLORS[p.id] || "var(--g)" }}>
        <div className="k-label">{t(p.id)} <span className="mu" dir="ltr">{p.symbol}</span></div>
        <div className="k-value" dir="ltr">{priceText(p)}</div>
        <div className="k-delta" dir="ltr"><Delta pct={p.changePct} goodWhenUp={false} /></div>
        <div className="mu" style={{ fontSize: ".85rem" }}>{p.unit}</div>
        <Sparkline data={p.spark} color={PRICE_COLORS[p.id] || "var(--g)"} />
      </div>)}
    </div>
    <p className="mu mt">{t("source")}: {S.prices.source} · {t("updated")}:{" "}
      <span dir="ltr">{fetchedTime()}</span></p>
  </>;
}

function Ticker({ app }) {
  if (!S.prices)
    return <div className="ticker"><span className="tick-src"><b>{t("prices")}</b></span>
      <span className="tick mu">{S.priceError ? t("priceError") : t("priceLoading")}</span></div>;
  const items = (dup) => S.prices.prices.map(p =>
    <button type="button" className="tick" key={(dup ? "dup-" : "") + p.id}
      style={{ "--ac": PRICE_COLORS[p.id] || "var(--b)" }}
      aria-hidden={dup || undefined} tabIndex={dup ? -1 : undefined}
      onClick={() => app.go("prices")}>
      <span className="tname">{t(p.id)}</span>
      <span className="price" dir="ltr">{priceText(p)}</span>
      <span dir="ltr"><Delta pct={p.changePct} goodWhenUp={false} /></span>
    </button>);
  return <div className="ticker">
    <span className="tick-src"><b>{t("prices")}</b>
      <small>{t("source")}: {S.prices.source} · {t("updated")} <span dir="ltr">{fetchedTime()}</span></small></span>
    <div className="tick-view"><div className="tick-track">{items(false)}{items(true)}</div></div>
  </div>;
}

function KpiCards() {
  const f = facData();
  const cards = [
    [t("monthlyCost"), <Count v={f.cost} suf={" " + t("jod")} />, "var(--fleet)",
      <><Delta pct={4.2} goodWhenUp={false} /> {t("vsPrev")}</>],
    [t("detectedWaste"), <Count v={f.waste} suf={" " + t("jod")} />, "var(--a)",
      <><Delta pct={-1.8} goodWhenUp={false} /> {t("vsPrev")}</>],
    [t("savingYtd"), <Count v={f.savingYtd} suf={" " + t("jod")} />, "var(--save)", t("ytdMonths")],
    ...(C.empCan("alerts") ? [[t("activeAlerts"), <Count v={openAlerts()} />, "var(--r)", t("today")]] : []),
  ];
  return <div className="grid grid-kpi">{cards.map((c, i) =>
    <div className="rg kpi" key={i} style={{ "--ac": c[2] }}>
      <div className="k-label" title={c[0]}>{c[0]}</div>
      <div className="k-value">{c[1]}</div>
      <div className="k-delta">{c[3]}</div>
    </div>)}
  </div>;
}

function PatBars({ data, labels, hot }) {
  const vals = (data || []).map(num);
  const max = Math.max(...vals, 1);
  return <div className="pat-bars">{vals.map((v, i) =>
    <div key={i} className={"pat-col " + (hot && hot(i, v) ? "hot" : v < max * 0.6 ? "low" : "")}>
      <i style={{ height: Math.round(v / max * 78) + "px" }} title={fmt(v)}></i>
      <small>{labels[i]}</small>
    </div>)}
  </div>;
}

function Patterns() {
  const week = [4917, 5023, 4986, 5104, 2463, 4317, 4729];
  const weekL = ar()
    ? ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"]
    : ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
  const weekD = [week[5], week[6], week[0], week[1], week[2], week[3], week[4]];
  const day = [420, 398, 385, 402, 517, 689, 843, 967, 1054, 1127, 1189, 1218,
    1231, 1243, 1226, 1196, 1089, 917, 743, 612, 587, 521, 473, 441];
  const dayL = day.map((_, i) => i % 3 === 0 ? String(i) : "");
  const year = [913, 847, 763, 641, 587, 623, 701, 723, 664, 697, 813, 897];
  const yearL = ar()
    ? ["كانون2", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين1", "تشرين2", "كانون1"]
    : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return <div className="rg mt"><h3>{t("patTitle")}</h3>
    <div className="mp-legend pat-legend">
      <span><i style={{ background: "var(--a)" }}></i>{t("patPeak")}</span>
      <span><i style={{ background: "var(--b)" }}></i>{t("patNormal")}</span>
      <span><i style={{ background: "var(--g)" }}></i>{t("patLow")}</span>
    </div>
    <div className="grid grid-2">
      <div><p className="sub">{t("patWeek")}</p>
        <PatBars data={weekD} labels={weekL} hot={(i) => i === 6} /></div>
      <div><p className="sub">{t("patDay")}</p>
        <PatBars data={day} labels={dayL} hot={(i) => i >= 12 && i <= 16} /></div>
    </div>
    <p className="sub mt">{t("patYear")}</p>
    <PatBars data={year} labels={yearL} hot={(i) => i === 0 || i === 11} />
  </div>;
}

export function Overview() {
  const app = useApp();
  const f = facData();
  const elec = S.imported && S.imported.elec.length ? S.imported.elec : f.elec;
  const exp = elec.map(v => Math.round(v * 0.92));
  const liveElec = S.liveElec != null ? S.liveElec : num(elec[elec.length - 1]);
  const liveTank = S.liveTank != null ? S.liveTank : 62;
  return <>
    <section className="hero-save">
      <div className="hero-main">
        <span className="hero-label">{t("savingThisMonth")}</span>
        <div className="hero-num"><span className="hero-arrow"><Icon name="arrowUp" /></span>
          <Count v={f.saving} suf={" " + t("jod")} /></div>
        <span className="hero-fac trunc" title={facName()}>{facName()}</span>
      </div>
      <div className="hero-live">
        <div className="hl-item"><span className="dot"></span><span>{t("elecNow")}</span>
          <b id="liveElec">{fmt(liveElec)} kWh</b></div>
        <div className="hl-item"><span className="dot"></span><span>{t("tankNow")}</span>
          <b id="liveTank">{liveTank}%</b></div>
      </div>
      <div className="hero-actions">
        <button type="button" className="btn btn-sm" id="liveToggle"
          onClick={() => { S.livePaused = !S.livePaused; app.bump(); }}>
          {S.livePaused ? t("liveResume") : t("livePaused")}</button>
        {isMgr()
          ? <button type="button" className="btn btn-sm" id="scenarioBtn"
              onClick={() => app.runScenario()}><Icon name="play" /> {t("scenario")}</button>
          : null}
      </div>
    </section>
    <div className="mt"><KpiCards /></div>
    <div className="mt"><Ticker app={app} /></div>
    <div className="grid grid-2 mt">
      <div className="rg"><h3>{t("elecChart")}</h3><p className="sub">{t("elecSub")}</p>
        <LineChart actual={elec} expected={exp} color="var(--elec)" /></div>
      <div className="rg"><h3>{t("fuelChart")}</h3><p className="sub">{t("fuelSub")}</p>
        <LineChart actual={f.fuel} expected={f.fuel.map(v => Math.round(v * 0.93))} color="var(--fuel)" /></div>
    </div>
    <Patterns />
  </>;
}

export function Prices() {
  const app = useApp();
  const f = facData();
  const ho = S.prices && S.prices.prices.find(p => p.id === "heatingOil");
  const impact = !S.account && ho ? Math.round(f.dieselLitres * 0.264172 * ho.price * 0.709) : null;
  return <>
    <div className="rg">
      <div className="fx sp"><div><h3>{t("pricesTitle")}</h3></div>
        <button type="button" className="btn btn-view" id="refreshPrices"
          onClick={() => { app.toast(t("priceLoading"), "info"); loadPrices(); }}>
          {t("refresh")}</button></div>
      <PriceCards />
      {impact != null
        ? <div className="rg mt" style={{ background: "var(--s2)" }}>
            <div className="k-label mu">{t("impact")}</div>
            <div className="bn" title={fmt(impact) + " " + t("jod")}>{fmtShort(impact)} {t("jod")}</div>
            <p className="mu" style={{ margin: "4px 0 0" }}>{fmt(f.dieselLitres)} L · {t("heatingOil")} ${num(ho.price).toFixed(3)}/gal</p>
          </div>
        : null}
    </div>
    <div className="rg mt"><h3>{t("tariffTitle")}</h3><p className="sub">{t("tariffSub")}</p>
      <div className="tw"><table>
        <thead><tr><th>{t("tariffTier")}</th><th>{t("tariffPrice")}</th></tr></thead>
        <tbody>{TARIFF.map((r, i) => {
          const from = i ? TARIFF[i - 1][0] + 1 : 1;
          const label = isFinite(r[0]) ? `${from} – ${r[0]} kWh` : `+${from - 1} kWh`;
          return <tr key={i}><td dir="ltr">{label}</td>
            <td dir="ltr"><b>{r[1].toFixed(3)}</b></td></tr>;
        })}</tbody>
      </table></div>
      <div className="fx sp mt">
        <span><b>{t("dieselLocal")}</b> <span className="ch ch-amber">{t("indicative")}</span></span>
        <span className="bn" dir="ltr">0.685</span><span className="mu">{t("perLitre")}</span>
      </div>
    </div>
  </>;
}

function alertOwnerLabel(a) {
  const tk = C.TASKS.find(x => x.alertId === a.id);
  const emp = empById(a.employeeId || (tk && tk.employeeId));
  if (emp) return empName(emp);
  return t(a.owner === "tech" ? "roleTech" : "roleManager");
}

const TaskStatusChip = ({ tk }) => tk.status === "done"
  ? <span className="ch ch-green"><Icon name="check" /> {t("doneStatus")}</span>
  : <span className="ch ch-amber">{t("inProgress")}</span>;

const fmtDateTime = (iso) => !iso ? ""
  : new Date(iso).toLocaleString(loc(), { dateStyle: "medium", timeStyle: "short" });

const DoneBox = ({ tk, children }) =>
  <div className="dnb"><span className="dnc"><Icon name="check" /></span>
    <b>{taskText(tk.completionNote) || t("doneStatus")}</b>{children}</div>;

function CompletionInfo({ tk }) {
  if (!tk || tk.status !== "done") return null;
  return <DoneBox tk={tk}>
    <span className="mu">{t("completedBy")}: {shortName(empName(empById(tk.completedBy)))}
      {" · "}<span dir="ltr">{fmtDateTime(tk.completedAt)}</span></span>
  </DoneBox>;
}

function TaskMeta({ tk }) {
  const emp = empById(tk.employeeId);
  const cell = (l, v) => <span key={l}><small>{l}</small><b>{v}</b></span>;
  const cells = [cell(t("assignee"), <NameCell name={empName(emp)} />)];
  if (emp) cells.push(cell(t("empType"), empTypeLabel(emp.type)));
  cells.push(cell(t("due"), tk.due ? fmtDateShort(tk.due) : t("noDue")));
  if (tk.alertId) cells.push(cell(t("linkedAlert"), "#" + tk.alertId));
  else if (tk.related) cells.push(cell(t("related").split(" (")[0], taskText(tk.related)));
  if (tk.status === "done") {
    cells.push(cell(t("completedBy"), <NameCell name={empName(empById(tk.completedBy))} />));
    cells.push(cell(t("completedAt"), <span dir="ltr">{fmtDateTime(tk.completedAt)}</span>));
  }
  return <div className="tm">{cells}</div>;
}

function TasksTable({ app, list, showEmp, empty }) {
  if (!list.length)
    return <Empty msg={empty === t("noTasks") ? t("startTasks") : empty} />;
  return <div className="tw"><table>
    <thead><tr><th>#</th><th>{t("taskCol")}</th>
      {showEmp ? <th>{t("assignee")}</th> : null}
      <th>{t("priority")}</th><th>{t("statusCol")}</th><th>{t("due")}</th>
      <th>{t("linkedAlert")}</th><th></th></tr></thead>
    <tbody>{list.map((tk, i) =>
      <tr key={tk.id} className={"task-row-" + (tk.status === "done" ? "done" : (tk.priority || "medium"))}>
        <td>{i + 1}</td>
        <td><b><Trunc text={taskText(tk.title)} cls="cell-trunc" /></b>
          {tk.desc ? <div className="mu"><Trunc text={taskText(tk.desc)} cls="cell-trunc" /></div> : null}</td>
        {showEmp ? <td><NameCell name={empName(empById(tk.employeeId))} /></td> : null}
        <td><SevChip s={tk.priority} /></td>
        <td><TaskStatusChip tk={tk} /></td>
        <td>{tk.due ? fmtDateShort(tk.due) : t("noDue")}</td>
        <td>{tk.alertId
          ? <span className="ch ch-blue">#{tk.alertId}</span>
          : tk.related ? <Wrap text={taskText(tk.related)} /> : "—"}</td>
        <td><div className="ea"><ActionButton icon="eye" tone="view" label={t("viewTask")}
          onClick={() => openTaskModal(app, tk.id)} /></div></td>
      </tr>)}
    </tbody>
  </table></div>;
}

const auditNow = () =>
  new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function AlertModal({ app, id }) {
  const a = C.ALERTS.find(x => x.id === id);
  const [pick, setPick] = useState("");
  if (!a) return null;
  const linked = C.TASKS.find(x => x.alertId === a.id && x.status !== "done");
  const owner = empById(a.employeeId || (linked && linked.employeeId));
  const assign = () => {
    if (!pick) return;
    const out = assignAlertToEmployee(id, pick) || {};
    if (!out.duplicate) C.AUDIT.unshift({
      t: { ar: "تعيين تنبيه: " + a.title.ar, en: "Alert assigned: " + a.title.en },
      when: auditNow(),
    });
    app.toast(t(out.duplicate ? "taskAlreadyAssigned" : out.transferred ? "taskTransferred" : "alertAssigned"), out.duplicate ? "warn" : "assign");
    app.bump();
    openAlertModal(app, id);
  };
  const resolve = () => {
    if (a.status === "resolved") { app.closeModal(); return; }
    if (isMgr()) a.status = "resolved";
    else resolveAlertByEmployee(id, currentEmployee() ? currentEmployee().id : null);
    C.AUDIT.unshift({
      t: { ar: "إغلاق تنبيه: " + a.title.ar, en: "Alert resolved: " + a.title.en },
      when: auditNow(),
    });
    app.closeModal();
    app.toast(t("alertResolved"), "success");
    app.bump();
  };
  return <>
    <div className="fx"><SevChip s={a.sev} /><StatusChip s={a.status} /></div>
    <h3>{nm(a.title)}</h3>
    <p className="mu">{nm(a.asset)} · {fmt(a.cost)} {t("jod")}</p>
    <h4>{t("cause")}</h4><p className="mu">{nm(a.cause)}</p>
    <h4>{t("action")}</h4><p className="mu">{nm(a.action)}</p>
    <CompletionInfo tk={linked} />
    {isMgr() ? <>
      <label>{t("assignTo")} — {t("assignee")}</label>
      {owner ? <p className="mu">{t("ownerCol")}: {empName(owner)}</p> : null}
      {C.EMPLOYEES.length
        ? <>
          <Dropdown
            options={[{ value: "", label: t("chooseEmployee") },
              ...C.EMPLOYEES.map(e => ({
                value: e.id, label: empName(e),
                sub: empTypeLabel(e.type) + " · " + branchName(e.branch),
              }))]}
            value={pick}
            onPick={setPick} />
          <button type="button" className="btn btn-assign btn-bl mt"
            disabled={!pick} onClick={assign}>
            <Icon name="tasks" /> {t("assignTask")}</button>
        </>
        : <p className="mu">{t("noEmployees")}</p>}
    </> : null}
    <div className="fx mt">
      <button type="button" className="btn btn-save" id="resolveBtn" onClick={resolve}>
        {t("resolve")}</button>
    </div>
  </>;
}

export function openAlertModal(app, id) {
  const a = C.ALERTS.find(x => x.id === id);
  if (!a) return;
  if (!isMgr() && !alertMine(a, currentEmployee())) return;
  app.openModal(<AlertModal key={id} app={app} id={id} />);
}

function TaskModal({ app, id }) {
  const tk = C.TASKS.find(x => x.id === id);
  const [note, setNote] = useState(t("doneStatus"));
  const [comment, setComment] = useState("");
  const noteRef = useRef(null);
  if (!tk) return null;
  const done = tk.status === "done";
  const me = currentEmployee();
  const mine = me && tk.employeeId === me.id;
  const mgr = S.user && ["admin", "manager"].includes(S.user.role);
  const confirm = () => {
    const n = note.trim();
    if (!n) {
      app.toast(t("doneNoteRequired"), "warn");
      if (noteRef.current) noteRef.current.focus();
      return;
    }
    completeTask(tk.id, n, comment.trim(), me ? me.id : null);
    app.closeModal();
    app.toast(t("taskDoneToast"), "success");
    app.bump();
  };
  const reopen = () => {
    reopenTask(tk.id);
    app.closeModal();
    app.toast(t("taskReopened"), "info");
    app.bump();
  };
  return <>
    <div className="fx"><SevChip s={tk.priority} /><TaskStatusChip tk={tk} /></div>
    <h3>{taskText(tk.title)}</h3>
    {tk.desc ? <p className="mu">{taskText(tk.desc)}</p> : null}
    <TaskMeta tk={tk} />
    {done
      ? <DoneBox tk={tk}>{tk.completionComment
          ? <span className="mu">— {taskText(tk.completionComment)}</span> : null}</DoneBox>
      : null}
    {!done && mine
      ? <div className="cb">
          <label>{t("completeBox")}
            <input type="text" ref={noteRef} value={note}
              onChange={e => setNote(e.target.value)} /></label>
          <label>{t("completionComment")}
            <textarea rows="1" value={comment}
              onChange={e => setComment(e.target.value)}></textarea></label>
          <button type="button" className="btn btn-save" onClick={confirm}>
            <Icon name="check" /> {t("confirmDone")}</button>
        </div>
      : null}
    {done && mgr
      ? <div className="fx mt">
          <button type="button" className="btn btn-edit btn-sm" onClick={reopen}>
            {t("reopen")}</button>
        </div>
      : null}
  </>;
}

export function openTaskModal(app, id) {
  if (!C.TASKS.find(x => x.id === id)) return;
  app.openModal(<TaskModal key={id} app={app} id={id} />);
}

export function Alerts() {
  const app = useApp();
  const list = visibleAlerts().filter(a => S.alertFilter === "all" || a.sev === S.alertFilter);
  return <div className="rg">
    <div className="fx sp"><div><h3>{t("alerts")}</h3></div>
      <Dropdown
        options={[
          { value: "all", label: t("all") + " — " + t("severity"), cls: "sv0" },
          { value: "urgent", label: t("urgent"), cls: "sv1" },
          { value: "medium", label: t("medium"), cls: "sv2" },
          { value: "low", label: t("low"), cls: "sv3" },
        ]}
        value={S.alertFilter}
        onPick={v => { S.alertFilter = v; app.bump(); }} />
    </div>
    {list.length
      ? <div className="tw"><table>
          <thead><tr><th>{t("severity")}</th><th>{t("alertCol")}</th><th>{t("assetCol")}</th>
            <th>{t("costCol")}</th><th>{t("ownerCol")}</th><th>{t("statusCol")}</th></tr></thead>
          <tbody>{list.map(a =>
            <tr key={a.id} className="alert-row" onClick={() => openAlertModal(app, a.id)}>
              <td><SevChip s={a.sev} /></td>
              <td><b><Trunc text={nm(a.title)} cls="cell-trunc" /></b></td>
              <td><Wrap text={nm(a.asset)} /></td>
              <td>{fmt(a.cost)} {t("jod")}</td>
              <td><NameCell name={alertOwnerLabel(a)} /></td>
              <td><StatusChip s={a.status} /></td>
            </tr>)}
          </tbody>
        </table></div>
      : <div className="empty-ok"><span className="ps-ico"><Icon name="check" /></span>
          <b>{t("emptyAlerts")}</b></div>}
  </div>;
}

export function Tasks() {
  const app = useApp();
  const me = currentEmployee();
  const mine = me ? C.TASKS.filter(tk => tk.employeeId === me.id) : [];
  const open = mine.filter(tk => tk.status !== "done");
  const done = mine.filter(tk => tk.status === "done");
  return <>
    <div className="rg">
      <h3>{t("myOpenTasks")} <span className="ch ch-amber">{open.length}</span></h3>
      {me ? <p className="sub">{empName(me)} · {empTypeLabel(me.type)}</p> : null}
      <TasksTable app={app} list={open} showEmp={false} empty={t("noTasks")} />
    </div>
    <div className="rg mt">
      <h3>{t("myDoneTasks")} <span className="ch ch-green">{done.length}</span></h3>
      <TasksTable app={app} list={done} showEmp={false} empty={t("noDoneTasks")} />
    </div>
  </>;
}
