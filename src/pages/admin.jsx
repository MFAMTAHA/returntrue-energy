import React, { useEffect, useMemo, useRef, useState } from "react";
import * as C from "../core.js";
import { Icon, Trunc, Wrap, PrimarySub, Empty, Dropdown, Sparkline, Count, useApp } from "../ui.jsx";

const { S, t, ar, nm, fmt, fmtShort, pct1, loc } = C;

export function Reports() {
  const { toast, bump } = useApp();
  const [csv, setCsv] = useState("");
  const [msg, setMsg] = useState("");
  const base = `returntrue-${S.activeFacs.join("-")}-${S.period}`;
  const urls = useMemo(() => ({
    pdf: URL.createObjectURL(C.pdfBlob()),
    xls: URL.createObjectURL(C.xlsxBlob()),
    tpl: URL.createObjectURL(new Blob(
      ["date,electricity_kwh,diesel_litres\n2026-12-01,4200,610\n2026-12-02,4350,590\n"],
      { type: "text/csv" })),

  }), [S.period, S.activeFacs.join("-"), S.lang]);
  useEffect(() => () => Object.values(urls).forEach(u => URL.revokeObjectURL(u)), [urls]);

  const doImport = (text) => {
    const lines = String(text || "").trim().split(/\r?\n/).filter(Boolean);
    const elec = [], fuel = [];
    lines.slice(1).forEach(l => {
      const p = l.split(",").map(x => parseFloat(x));
      if (p.length >= 3 && isFinite(p[1])) { elec.push(p[1]); if (isFinite(p[2])) fuel.push(p[2]); }
    });
    if (!elec.length) { setMsg(t("importErr")); return; }
    S.imported = { elec, fuel };
    const m = t("imported").replace("{n}", elec.length);
    setMsg(m); toast(m, "success"); bump();
  };

  return <div className="grid grid-2">
    <div className="rg">
      <div className="fx sp"><div><h3>{t("reportsTitle")}</h3></div>
        <Dropdown options={[{ value: "d7", label: t("d7") }, { value: "d30", label: t("d30") }, { value: "d90", label: t("d90") }]}
          value={S.period} onPick={v => { S.period = v; bump(); }} />
      </div>
      <div className="db">
        <a className="dl-btn dl-pdf" href={urls.pdf} download={`${base}.pdf`}>
          <span>{t("dlPdf")}<small>{t("dlPdfSub")} · {base}.pdf</small></span>
          <span className="dl-ico"><Icon name="download" /></span></a>
        <a className="dl-btn dl-xls" href={urls.xls} download={`${base}.xlsx`}>
          <span>{t("dlXls")}<small>{t("dlXlsSub")} · {base}.xlsx</small></span>
          <span className="dl-ico"><Icon name="download" /></span></a>
      </div>
      <div className="tw mt"><table><tbody>
        {C.reportRows().map((r, i) => <tr key={i}><td>{r[0]}</td>
          <td><b>{typeof r[1] === "number" ? fmt(r[1]) : r[1]}</b></td></tr>)}
      </tbody></table></div>
    </div>
    <div className="rg"><h3>{t("importTitle")}</h3><p className="sub">{t("importSub")}</p>
      <textarea className="csv" value={csv} onChange={e => setCsv(e.target.value)}
        placeholder={"date,electricity_kwh,diesel_litres\n2026-12-01,4200,610"}></textarea>
      <div className="fx mt">
        <button className="btn btn-export" onClick={() => doImport(csv)}>{t("importBtn")}</button>
        <label className="btn btn-blue" style={{ margin: 0 }}>CSV
          <input type="file" accept=".csv,text/csv" hidden
            onChange={e => { const f = e.target.files[0]; if (f) f.text().then(doImport); e.target.value = ""; }} /></label>
        <a className="btn btn-amber" href={urls.tpl} download="returntrue-template.csv"
          style={{ textDecoration: "none" }}>{t("template")}</a>
      </div>
      <p className="mu">{msg}</p>
    </div>
  </div>;
}

function RoiSlider({ k, label, min, max, step }) {
  const { bump } = useApp();
  const [text, setText] = useState(() => fmt(S.roi[k]));
  const focused = useRef(false);
  const clamp = v => Math.min(max, Math.max(min, v));
  return <div className="slr">
    <div className="s-head"><span>{label}</span>
      <input type="text" className="s-num" inputMode="numeric" dir="ltr" autoComplete="off"
        aria-label={label} value={text}
        onFocus={e => { focused.current = true; e.target.select(); }}
        onChange={e => {
          setText(e.target.value);
          const v = C.parseTypedNum(e.target.value);
          if (!isFinite(v)) return;
          S.roi[k] = clamp(v); bump();
        }}
        onBlur={() => {
          focused.current = false;
          const v = C.parseTypedNum(text);
          S.roi[k] = clamp(isFinite(v) ? v : S.roi[k]);
          setText(fmt(S.roi[k])); bump();
        }}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
    </div>
    <input type="range" min={min} max={max} step={step} value={S.roi[k]}
      onChange={e => {
        S.roi[k] = +e.target.value;
        if (!focused.current) setText(fmt(S.roi[k]));
        bump();
      }} />
  </div>;
}

export function Savings() {
  const { bump } = useApp();
  const c = C.roiCalc();
  const planTotal = C.RECS.filter(x => S.plan.has(x.id)).reduce((s, x) => s + x.save, 0);
  return <div className="grid grid-2">
    <div className="rg"><h3>{t("recs")}</h3>
      {C.RECS.map(x => <div className="fx sp mb" key={x.id}>
        <div><b><Trunc text={nm(x.t)} cls="cell-trunc" /></b>
          <div className="mu">{fmt(x.save)} {t("jod")} / {ar() ? "شهر" : "month"}</div>
          <div className="why"><b>{t("why")}</b> {nm(x.why)}</div></div>
        <button className={"btn " + (S.plan.has(x.id) ? "btn-save" : "btn-add")}
          onClick={() => { S.plan.has(x.id) ? S.plan.delete(x.id) : S.plan.add(x.id); bump(); }}>
          {S.plan.has(x.id) ? t("inPlan") : t("addToPlan")}</button>
      </div>)}
      <div className="rg" style={{ background: "var(--s2)" }}>
        <div className="mu">{t("planTotal")}</div>
        <div className="bn"><Count v={planTotal} suf={" " + t("jod")} /></div>
      </div>
    </div>
    <div className="rg"><h3>{t("roi")}</h3>
      <RoiSlider k="bill" label={t("bill")} min={2000} max={80000} step={500} />
      <RoiSlider k="diesel" label={t("diesel")} min={500} max={60000} step={500} />
      <RoiSlider k="fleet" label={t("fleetSize")} min={0} max={200} step={1} />
      <RoiSlider k="cost" label={t("implCost")} min={5000} max={150000} step={1000} />
      <div className="grid grid-kpi mt">
        <div><div className="mu">{t("estWaste")}</div><div className="bn"><Count v={c.waste} /></div></div>
        <div><div className="mu">{t("payback")}</div>
          <div className="bn">{c.payback > 0 ? pct1(c.payback) : "—"} <small>{t("months")}</small></div></div>
        <div><div className="mu">{t("netAnnual")}</div><div className="bn"><Count v={c.net} /></div></div>
        <div><div className="mu">{t("threeYear")}</div><div className="bn"><Count v={c.three} /></div></div>
      </div>
    </div>
  </div>;
}

export function Predictions() {
  const runOut = new Date(Date.now() + 9 * 864e5), orderBy = new Date(Date.now() + 7 * 864e5);
  const wd = d => d.toLocaleDateString(loc(), { weekday: "long" });
  const tankText = ar()
    ? `السولار بيخلص ${wd(runOut)} الجاي. اطلب تعبئة قبل ${wd(orderBy)} عشان ما يوقف خط الإنتاج`
    : `Diesel runs out next ${wd(runOut)}. Order a refill before ${wd(orderBy)} so the production line does not stop`;
  const cards = [
    ["assets", t("predTank"), tankText, 83],
    ["bolt", t("predPeak"), ar() ? "غداً 11:00 صباحاً — ذروة مكيفات وإنتاج معاً" : "Tomorrow 11:00 AM — AC and production peak together", 79],
    ["wrench", t("predGen"), ar() ? "مولد 2: صيانة وفلاتر هذا الأسبوع قبل ما تزيد كلفة الحرق" : "Generator 2: service and filters this week before burn cost rises", 88],
  ];
  return <div className="grid grid-kpi">
    {cards.map((c, i) => <div className="rg" key={i}>
      <div className="pred-head"><span className="pred-ico"><Icon name={c[0]} /></span><h3>{c[1]}</h3></div>
      <p style={{ fontSize: "1.05rem", fontWeight: 600, margin: "8px 0" }}>{c[2]}</p>
      <p className="mu">{t("basedOn")} · {t("confidence")} {c[3]}%</p>
      <div className="bar"><i style={{ width: c[3] + "%", background: "var(--g)" }}></i></div>
    </div>)}
  </div>;
}

function MonForm({ facId, ed }) {
  const { toast, bump } = useApp();
  const [name, setName] = useState(ed ? C.taskText(ed.name) : "");
  const [unit, setUnit] = useState(ed ? ed.unit : "");
  const [value, setValue] = useState(ed ? String(ed.value ?? "") : "");
  const [threshold, setThreshold] = useState(ed ? String(ed.threshold ?? "") : "");
  const nameRef = useRef(null);
  const inp = (label, val, set, ref) => <div><label>{label}</label>
    <input type="text" ref={ref} value={val} placeholder={label} onChange={e => set(e.target.value)} /></div>;
  const save = () => {
    if (!name.trim()) { toast(t("monItem"), "warn"); nameRef.current && nameRef.current.focus(); return; }
    const data = { name: name.trim(), unit: unit.trim(), value: value.trim(), threshold: threshold.trim() };
    const list = C.MON[facId] || (C.MON[facId] = []);
    const ex = list.find(m => m.id === S.monEdit);
    const dup = list.find(m => m !== ex &&
      C.taskText(m.name).trim().toLowerCase() === data.name.toLowerCase() &&
      String(m.unit || "").trim().toLowerCase() === data.unit.toLowerCase());
    if (dup && ex) { toast(t("duplicateExists"), "warn"); return; }
    if (ex) Object.assign(ex, data);
    else if (dup) { Object.assign(dup, data); toast(t("duplicateExists"), "warn"); }
    else list.push({ id: "mon-" + Date.now().toString(36) + Math.floor(Math.random() * 999), ...data });
    S.monEdit = null; C.saveMon(); if (!dup || ex) toast(t("saved"), "success"); bump();
  };
  return <>
    <div className="fg mt">
      {inp(t("monItem"), name, setName, nameRef)}
      {inp(t("unit"), unit, setUnit)}
      {inp(t("curVal"), value, setValue)}
      {inp(t("thresh"), threshold, setThreshold)}
    </div>
    <div className="fx mt">
      <button className="btn btn-add" onClick={save}>{ed ? t("saveEmp") : t("addItem")}</button>
      {ed ? <button className="btn btn-cancel" onClick={() => { S.monEdit = null; bump(); }}>{t("cancelEdit")}</button> : null}
    </div>
  </>;
}

export function Facilities() {
  const { toast, bump } = useApp();
  const [facName, setFacName] = useState("");
  const [facType, setFacType] = useState("");
  const nameRef = useRef(null), typeRef = useRef(null);
  const admin = S.user.role === "admin";
  const facs = C.allFacs();
  const sel = facs.find(f => f.id === S.facDetail) || facs.find(f => f.id === S.facility) || facs[0];
  const items = C.monItems(sel.id);
  const ed = items.find(m => m.id === S.monEdit);

  const addFac = () => {
    if (!facName.trim()) { toast(t("facName"), "warn"); nameRef.current && nameRef.current.focus(); return; }
    if (!facType.trim()) { toast(t("facType"), "warn"); typeRef.current && typeRef.current.focus(); return; }
    const existing = C.allFacs().find(f =>
      C.taskText(f.name).trim().toLowerCase() === facName.trim().toLowerCase() &&
      String(f.type || "").trim().toLowerCase() === facType.trim().toLowerCase());
    if (existing) {
      S.facDetail = existing.id;
      toast(t("duplicateExists"), "warn"); bump(); return;
    }
    const id = "fac-" + Date.now().toString(36) + Math.floor(Math.random() * 999);
    C.CUSTOM.push({ id, name: facName.trim(), type: facType.trim() });
    S.facDetail = id; setFacName(""); setFacType("");
    C.saveFac(); toast(t("saved"), "success"); bump();
  };
  const useFac = id => {
    if (S.activeFacs.includes(id)) {
      if (S.activeFacs.length < 2) { toast(t("lastFac"), "warn"); return; }
      S.activeFacs = S.activeFacs.filter(x => x !== id);
    } else S.activeFacs.push(id);
    S.facility = S.activeFacs[0]; S.facDetail = id;
    C.saveFac(); toast(t("saved"), "success"); bump();
  };
  const delFac = id => {
    if (C.allFacs().length < 2) { toast(t("lastFac"), "warn"); return; }
    C.setCUSTOM(C.CUSTOM.filter(f => f.id !== id));
    if (C.FACILITIES[id]) C.setDELFAC([...C.DELFAC, id]);
    delete C.MON[id]; C.saveMon();
    S.activeFacs = S.activeFacs.filter(x => x !== id);
    if (!S.activeFacs.length) S.activeFacs = [C.allFacs()[0].id];
    S.facility = S.activeFacs[0];
    if (S.facDetail === id) S.facDetail = S.facility;
    C.saveFac(); toast(t("saved"), "success"); bump();
  };
  const delMon = id => {
    C.MON[sel.id] = C.monItems(sel.id).filter(m => m.id !== id);
    if (S.monEdit === id) S.monEdit = null;
    C.saveMon(); toast(t("saved"), "success"); bump();
  };
  const statusChip = f => S.activeFacs.includes(f.id)
    ? <span className="ch ch-green">{t("statusActive")}</span>
    : <span className="ch ch-amber">{t("inactiveFac")}</span>;

  return <>
    <div className="rg"><p className="sub">{t("facSub")}</p>
      <div className="tw"><table>
        <thead><tr><th>{t("facName")}</th><th>{t("facType")}</th><th>{t("mon")}</th><th>{t("statusCol")}</th><th></th></tr></thead>
        <tbody>{facs.map(f => <tr key={f.id}>
          <td><b><Trunc text={f.name} cls="cell-trunc" /></b></td>
          <td><span className="ch ch-blue">{C.facTypeLabel(f)}</span></td>
          <td><b>{C.monItems(f.id).length}</b></td>
          <td>{statusChip(f)}</td>
          <td><div className="ea">
            <button className="btn btn-view"
              onClick={() => { S.facDetail = f.id; S.monEdit = null; bump(); }}>{t("viewMon")}</button>
            {admin ? <button className={"btn " + (S.activeFacs.includes(f.id) ? "btn-cancel" : "btn-save")}
              onClick={() => useFac(f.id)}>{S.activeFacs.includes(f.id) ? t("deactFac") : t("useFac")}</button> : null}
            {admin ? <button className="btn btn-danger" onClick={() => delFac(f.id)}>{t("deleteEmp")}</button> : null}
          </div></td>
        </tr>)}</tbody>
      </table></div>
      {admin ? <div className="fac-form mt">
        <input ref={nameRef} value={facName} placeholder={t("facName")} onChange={e => setFacName(e.target.value)} />
        <input ref={typeRef} value={facType} placeholder={t("facTypePh")} onChange={e => setFacType(e.target.value)} />
        <button className="btn btn-add" onClick={addFac}>{t("addFac")}</button>
      </div> : null}
    </div>
    <div className="rg mt">
      <h3><Trunc text={sel.name} /> <span className="ch ch-blue">{C.facTypeLabel(sel)}</span> {statusChip(sel)}</h3>
      {items.length
        ? <div className="tw"><table>
          <thead><tr><th>{t("monItem")}</th><th>{t("curVal")}</th><th>{t("unit")}</th><th>{t("thresh")}</th><th></th></tr></thead>
          <tbody>{items.map(m => <tr key={m.id}>
            <td><b><Trunc text={C.taskText(m.name)} cls="cell-trunc" /></b></td>
            <td><b>{m.value}</b></td><td>{m.unit}</td>
            <td>{m.threshold === "" || m.threshold == null ? "—" : m.threshold}</td>
            <td><div className="ea">
              <button className="btn btn-edit" onClick={() => { S.monEdit = m.id; bump(); }}>{t("editEmp")}</button>
              <button className="btn btn-danger" onClick={() => delMon(m.id)}>{t("deleteEmp")}</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>
        : <Empty msg={t("startAddMon")} />}
      <MonForm key={sel.id + ":" + (ed ? ed.id : "new")} facId={sel.id} ed={ed} />
    </div>
  </>;
}

export function Settings() {
  const { toast, bump, go, showTour } = useApp();
  const users = [["admin1234", t("roleAdmin")], ["manager1234", t("roleManager")], ["tech1234", t("roleTech")]];
  const ints = [[t("smartMeters"), t("connected")], [t("tankSensors"), t("demoConn")],
    [t("gps"), t("connected")], [t("accounting"), t("demoConn")]];
  return <div className="grid grid-2">
    <div>
      <div className="rg"><h3>{t("users")}</h3>
        <div className="tw"><table><tbody>
          {users.map(u => <tr key={u[0]}><td dir="ltr"><code>{u[0]}</code></td><td>{u[1]}</td></tr>)}
        </tbody></table></div>
      </div>
      <div className="rg mt"><h3>{t("notif")}</h3>
        {[["whatsapp", t("whatsapp")], ["email", t("email")]].map(([k, label]) =>
          <div className="fx sp mb" key={k}><span>{label}</span>
            <button className={"btn " + (S.notif[k] ? "btn-save" : "btn-cancel")}
              onClick={() => { S.notif[k] = !S.notif[k]; toast(t("saved"), "success"); bump(); }}>
              {S.notif[k] ? t("statusActive") : t("statusInactive")}</button>
          </div>)}
        <button className="btn btn-run mt" onClick={() => {
          C.LS.removeItem("rt-tour-done"); go("overview");
          setTimeout(() => showTour(0), 350);
        }}>{t("replayTour")}</button>
        <p className="mu mt">{t("securityNote")}</p>
      </div>
    </div>
    <div className="rg"><h3>{t("integrations")}</h3>
      {ints.map((i, ix) => <div className="fx sp mb" key={ix}><b>{i[0]}</b>
        <span className={"ch " + (i[1] === t("connected") ? "ch-green" : "ch-amber")}>{i[1]}</span></div>)}
      <p className="mu">{t("lastSync")}: {new Date().toLocaleTimeString(loc())}</p>
      <h3 className="mt">{t("audit")}</h3>
      {C.AUDIT.map((a, ix) => <div className="fx sp mb" key={ix}>
        <span>{nm(a.t)}</span><span className="mu" dir="ltr">{a.when}</span></div>)}
    </div>
  </div>;
}

export function Methodology() {
  const tech = [
    ["Frontend", "React · TypeScript · Vite · Tailwind CSS"],
    ["Backend", "Node.js · NestJS"],
    ["Data", "PostgreSQL · TimescaleDB · Redis"],
    ["IoT & Realtime", "MQTT · WebSockets"],
    ["DevOps", "Docker · CI/CD"],
  ];
  return <>
    <div className="rg mb"><h3>{t("method")}</h3>
      <p className="mu" style={{ margin: 0 }}>{t("methodP")}</p>
      <p className="mt" style={{ marginBottom: 0 }}>{t("facStory")}</p>
      <p className="mu mt" style={{ marginBottom: 0 }}>{t("securityNote")}</p>
    </div>
    <div className="grid grid-kpi mb">
      <div className="rg"><h3>{t("problem")}</h3><p className="mu">{t("problemP")}</p></div>
      <div className="rg"><h3>{t("solution")}</h3><p className="mu">{t("solutionP")}</p></div>
      <div className="rg"><h3>{t("built")}</h3><p className="mu">{t("builtP")}</p></div>
    </div>
    <div className="rg"><h3>{t("tech")}</h3>
      {tech.map(x => <div className="fx sp mb" key={x[0]}><b>{x[0]}</b><span dir="ltr">{x[1]}</span></div>)}
      <a className="btn btn-p btn-lg" style={{ display: "inline-block", textDecoration: "none", marginTop: 10 }}
        href="mailto:hello@returntrue.dev">{t("contact")} — hello@returntrue.dev</a>
    </div>
  </>;
}

const devTypeLabel = k => t("dev" + k.charAt(0).toUpperCase() + k.slice(1));
const devStatusLabel = s => t(s === "online" ? "devOnline" : s === "intermittent" ? "devInter" : "devOffline");
const DevStatusChip = ({ s }) =>
  <span className={"ch " + (s === "online" ? "ch-green" : s === "intermittent" ? "ch-amber" : "ch-red")}>{devStatusLabel(s)}</span>;
const TYPE_CLS = { meter: "sv0", tank: "sv2", temp: "sv1", diesel: "sv2", gps: "sv3" };
const DEV_UNITS = { meter: "kWh", tank: "%", temp: "°C", diesel: "L/h", gps: "km/h" };
const DEV_PREFIX = { meter: "EM", tank: "TL", temp: "TH", diesel: "DM", gps: "GPS" };

function arPlural(n, one, two, few, many) {
  if (!ar()) return n + " " + many;
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return n + " " + few;
  return n + " " + many;
}
function agoLabel(mins) {
  mins = C.num(mins);
  if (mins < 1) return t("agoNow");
  if (mins < 60) return ar() ? "قبل " + arPlural(mins, "دقيقة", "دقيقتين", "دقائق", "دقيقة")
    : t("agoMin").replace("{n}", mins);
  if (mins < 1440) {
    const h = Math.round(mins / 60);
    return ar() ? "قبل " + arPlural(h, "ساعة", "ساعتين", "ساعات", "ساعة")
      : t("agoHour").replace("{n}", h);
  }
  const d = Math.round(mins / 1440);
  return ar() ? "قبل " + arPlural(d, "يوم", "يومين", "أيام", "يوماً")
    : t("agoDay").replace("{n}", d);
}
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

const connLabel = k => t(k === "http" ? "connHttp" : k === "mqtt" ? "connMqtt"
  : k === "modbus_gateway" ? "connModbus" : "connManual");
const CONN_CLS = { http: "sv0", mqtt: "sv3", modbus_gateway: "sv2", manual: "sv1" };
const DevBadge = ({ d }) => d.demo
  ? <span className="ch ch-amber dev-badge">{t("demoBadge")}</span>
  : <span className="ch ch-green dev-badge">{t("realBadge")}</span>;

function CopyRow({ label, value }) {
  const { toast } = useApp();
  const ref = useRef(null);
  const copy = async () => {
    const ok = await C.copyText(value);
    if (!ok && ref.current) { ref.current.focus(); ref.current.select(); }
    toast(ok ? t("copied") : t("copyManual"), ok ? "success" : "warn");
  };
  return <>
    <label>{label}</label>
    <div className="key-row">
      <input type="text" ref={ref} dir="ltr" readOnly value={value}
        onFocus={e => e.target.select()} />
      <button type="button" className="btn btn-view" onClick={copy}>
        <Icon name="copy" /> {t("copyBtn")}</button>
    </div>
  </>;
}

function DeviceKeyModal({ deviceId, deviceKey, name }) {
  const { toast, closeModal } = useApp();
  const curlRef = useRef(null);
  const curl = C.deviceCurl(deviceId, deviceKey);
  const copyCurl = async () => {
    const ok = await C.copyText(curl);
    if (!ok && curlRef.current) { curlRef.current.focus(); curlRef.current.select(); }
    toast(ok ? t("copied") : t("copyManual"), ok ? "success" : "warn");
  };
  return <>
    <div className="fx"><span className="ch ch-green">{t("realBadge")}</span>
      <span className="ch ch-sensor">{t("sensors")}</span></div>
    <h3>{t("deviceKeyTitle")}</h3>
    <p className="mu">{name}</p>
    <CopyRow label={t("deviceIdLabel")} value={deviceId} />
    {deviceKey ? <CopyRow label={t("deviceKeyLabel")} value={deviceKey} /> : null}
    <div className="key-warn"><Icon name="key" /><span>{t("keyOnceWarn")}</span></div>
    <label>{t("curlExample")}</label>
    <textarea className="curl-box" ref={curlRef} dir="ltr" readOnly rows={4}
      value={curl} onFocus={e => e.target.select()}></textarea>
    <div className="fx mt">
      <button type="button" className="btn btn-export" onClick={copyCurl}>
        <Icon name="copy" /> {t("copyBtn")}</button>
      <button type="button" className="btn btn-save" onClick={closeModal}>
        <Icon name="check" /> {t("closeBtn")}</button>
    </div>
  </>;
}

function DeviceModal({ d }) {
  const { toast, bump, closeModal } = useApp();
  const pref = { meter: "electrician", tank: "maintenance", temp: "maintenance", diesel: "diesel", gps: "fleet" }[d.type];
  const [chosen, setChosen] = useState(() =>
    (C.EMPLOYEES.find(e => e.type === pref && e.active !== false) || C.EMPLOYEES[0] || {}).id || "");
  const [hist, setHist] = useState(() => (Array.isArray(d.hist) ? d.hist : []));
  useEffect(() => {
    if (d.demo) return;
    let dead = false;
    C.fetchDeviceHistory(d).then(vals => {
      if (!dead && vals && vals.length >= 2) setHist(vals);
    });
    return () => { dead = true; };
  }, []);
  const cell = (l, v) => <span><small>{l}</small><b>{v}</b></span>;
  const assign = () => {
    if (!C.empById(chosen)) { toast(t("noEmployees"), "warn"); return; }
    const created = C.createTask({
      title: { ar: "صيانة جهاز: " + d.name.ar, en: "Device maintenance: " + d.name.en },
      desc: { ar: d.note.ar + " (" + d.serial + " — " + d.loc.ar + ")", en: d.note.en + " (" + d.serial + " — " + d.loc.en + ")" },
      employeeId: chosen,
      priority: d.status === "offline" ? "urgent" : d.status === "intermittent" ? "medium" : "low",
      due: "", alertId: null, related: nm(d.name) + " (" + d.serial + ")",
    });
    if (!created.duplicate) C.AUDIT.unshift({
      t: { ar: "إسناد صيانة جهاز: " + d.name.ar, en: "Device maintenance assigned: " + d.name.en },
      when: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    });
    closeModal();
    toast(t(created.duplicate ? "taskAlreadyAssigned" : "taskAssigned"),
      created.duplicate ? "warn" : "assign");
    bump();
  };
  return <>
    <div className="fx"><DevStatusChip s={d.status} /><span className="ch ch-blue">{devTypeLabel(d.type)}</span><DevBadge d={d} /></div>
    <h3>{nm(d.name)}</h3><p className="mu" dir="ltr">{d.serial}</p>
    <div className="tm">
      {cell(t("locCol"), nm(d.loc))}
      {cell(t("lastReading"), d.reading === "—" ? "—"
        : <span dir="ltr">{d.reading} {d.unit}</span>)}
      {cell(t("lastContact"), d.mins == null ? t("noContact") : agoLabel(d.mins))}
      {cell(t("battery"), d.battery == null ? "—"
        : Math.round(Math.max(0, Math.min(100, C.num(d.battery)))) + "%")}
      {cell(t("signal"), d.signal == null ? "—"
        : <span dir="ltr">{d.signal} dBm</span>)}
      {!d.demo && d.connection ? cell(t("connType"), connLabel(d.connection)) : null}
      {!d.demo ? cell(t("intervalMin"), C.deviceInterval(d)) : null}
      {!d.demo && d.linkedAsset ? cell(t("linkedAsset"), nm(d.linkedAsset)) : null}
      {!d.demo && d.minValue != null ? cell(t("minVal"), <span dir="ltr">{C.fmtReadingVal(d.minValue)} {d.unit}</span>) : null}
      {!d.demo && d.maxValue != null ? cell(t("maxVal"), <span dir="ltr">{C.fmtReadingVal(d.maxValue)} {d.unit}</span>) : null}
      {!d.demo && d.scaleFactor != null && +d.scaleFactor !== 1
        ? cell(t("scaleFactor"), <span dir="ltr">{d.scaleFactor}</span>) : null}
      {!d.demo && d.deviceId ? cell(t("deviceIdLabel"), <span dir="ltr">{d.deviceId}</span>) : null}
    </div>
    <h4 className="nt-h">{t("recentReadings")} <span className="mu" dir="ltr">({d.unit})</span></h4>
    <Sparkline data={hist}
      color={d.status === "offline" ? "var(--r)" : d.status === "intermittent" ? "var(--a)" : "var(--g)"} />
    <h4 className="nt-h">{t("maintNote")}</h4><p className="mu">{nm(d.note)}</p>
    <label>{t("assignee")}</label>
    {C.EMPLOYEES.length
      ? <Dropdown value={chosen} onPick={setChosen}
        options={C.EMPLOYEES.map(e => ({
          value: e.id, label: C.empName(e),
          sub: C.empTypeLabel(e.type) + " · " + C.branchName(e.branch),
        }))} />
      : <p className="mu">{t("noEmployees")}</p>}
    <div className="fx mt">
      <button className="btn btn-assign" disabled={!C.EMPLOYEES.length} onClick={assign}>
        <Icon name="tasks" /> {t("assignMaint")}</button>
    </div>
  </>;
}

function AddDeviceModal() {
  const { toast, bump, closeModal, openModal } = useApp();
  const facs = C.allFacs();
  const assets = C.currentAssets();
  const [name, setName] = useState("");
  const [serialIn, setSerialIn] = useState("");
  const [readingIn, setReadingIn] = useState("");
  const [type, setType] = useState("meter");
  const [connection, setConnection] = useState("http");
  const [intervalIn, setIntervalIn] = useState("5");
  const [asset, setAsset] = useState("");
  const [minIn, setMinIn] = useState("");
  const [maxIn, setMaxIn] = useState("");
  const [scaleIn, setScaleIn] = useState("1");
  const [adminKeyIn, setAdminKeyIn] = useState(() => C.getAdminKey());
  const [fac, setFac] = useState(facs[0] ? facs[0].id : "factory");
  const [branch, setBranch] = useState(C.BRANCHES[0].id);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null), serialRef = useRef(null);
  const intervalRef = useRef(null), scaleRef = useRef(null);
  const minRef = useRef(null), maxRef = useRef(null);
  useEffect(() => { nameRef.current && nameRef.current.focus(); }, []);

  const numField = (label, val, set, ref, ph) => <div><label>{label}</label>
    <input type="text" ref={ref} dir="ltr" inputMode="decimal" autoComplete="off"
      placeholder={ph || "0"} value={val} onChange={e => set(e.target.value)} /></div>;

  const save = async () => {
    if (busy) return;
    if (!name.trim()) { toast(t("devNameRequired"), "warn"); nameRef.current && nameRef.current.focus(); return; }
    let serial = serialIn.trim().toUpperCase();
    if (serial && C.allDevices().some(d => d.serial.toUpperCase() === serial)) {
      toast(t("serialTaken"), "error"); serialRef.current && serialRef.current.focus(); return;
    }
    const interval = C.parseTypedNum(intervalIn);
    if (!isFinite(interval) || interval <= 0) {
      toast(t("intervalBad"), "warn"); intervalRef.current && intervalRef.current.focus(); return;
    }
    const scale = C.parseTypedNum(scaleIn);
    if (!isFinite(scale) || scale === 0) {
      toast(t("scaleBad"), "warn"); scaleRef.current && scaleRef.current.focus(); return;
    }
    const min = minIn.trim() === "" ? null : C.parseTypedNum(minIn);
    const max = maxIn.trim() === "" ? null : C.parseTypedNum(maxIn);
    if (min !== null && !isFinite(min)) {
      toast(t("minVal"), "warn"); minRef.current && minRef.current.focus(); return;
    }
    if (max !== null && !isFinite(max)) {
      toast(t("maxVal"), "warn"); maxRef.current && maxRef.current.focus(); return;
    }
    if (min !== null && max !== null && min >= max) {
      toast(t("rangeBad"), "warn"); maxRef.current && maxRef.current.focus(); return;
    }
    if (!serial) {
      do { serial = DEV_PREFIX[type] + "-" + Math.floor(1000 + Math.random() * 9000); }
      while (C.allDevices().some(d => d.serial === serial));
    }
    const manual = connection === "manual";
    const val = manual ? C.parseTypedNum(readingIn) : NaN;
    const hasVal = manual && isFinite(val);
    const reading = hasVal ? C.fmtReadingVal(val) : "—";
    const facAr = C.FACILITIES[fac] ? C.FAC_NAMES[fac].ar : ((C.CUSTOM.find(f => f.id === fac) || {}).name || fac);
    const facEn = C.FACILITIES[fac] ? C.FAC_NAMES[fac].en : ((C.CUSTOM.find(f => f.id === fac) || {}).name || fac);
    const br = C.BRANCHES.find(b => b.id === branch) || C.BRANCHES[0];
    const linked = assets.find(a => a.id === asset) || null;
    const unit = DEV_UNITS[type];
    C.setAdminKey(adminKeyIn.trim());
    setBusy(true);
    let remote = null;
    try {
      remote = await C.createDeviceRemote({
        name: name.trim(), type, serial, unit,
        connection, connectionType: connection,
        intervalMinutes: interval, interval, sendIntervalMinutes: interval,
        interval_min: interval,
        asset: linked ? linked.name.ar : null,
        assetId: linked ? linked.id : null,
        asset_id: linked ? linked.id : null,
        linkedAsset: linked ? linked.name.ar : null,
        minValue: min, maxValue: max, min, max,
        min_value: min, max_value: max,
        scaleFactor: scale, factor: scale, multiplier: scale,
        facility: fac, facilityId: fac, branch, branchId: branch,
        location: facAr + " — " + br.name.ar,
        reading: hasVal ? val : null,
      });
    } catch (e) { remote = null; }
    const now = Date.now();
    C.CUSTOM_DEVICES.unshift({
      id: remote ? remote.deviceId : "dev-custom-" + now.toString(36),
      deviceId: remote ? remote.deviceId : null,
      real: !!remote, fac,
      name: { ar: name.trim(), en: name.trim() }, serial, type,
      loc: { ar: facAr + " — " + br.name.ar, en: facEn + " — " + br.name.en },
      status: hasVal ? "online" : "offline", reading, unit,
      mins: hasVal ? 0 : null,
      battery: manual && type !== "meter" && type !== "diesel" ? 100 : null,
      signal: null,
      hist: hasVal ? [val, val] : [],
      connection, intervalMinutes: interval,
      linkedAsset: linked ? linked.name : null,
      asset: linked ? linked.name.ar : null,
      minValue: min, maxValue: max, scaleFactor: scale,
      createdAt: now, lastReadingAt: hasVal ? now : null,
      lastReadingTs: hasVal ? now : null,
      note: remote
        ? { ar: "جهاز حقيقي مسجل على الخادم — بانتظار أول قراءة منه.",
            en: "Real device registered on the server — awaiting its first reading." }
        : { ar: "انحفظ محلياً — تعذّر الاتصال بالخادم وقت الإضافة، فما تسجل عليه.",
            en: "Saved locally — the server was unreachable at add time, so it is not registered there." },
    });
    C.saveDevices();
    S.sensorStatus = "all"; S.sensorType = "all"; S.sensorQuery = "";
    setBusy(false);
    if (remote) {
      toast(t("devAdded"), "success"); bump();
      openModal(<DeviceKeyModal deviceId={remote.deviceId}
        deviceKey={remote.deviceKey} name={name.trim()} />);
    } else {
      closeModal();
      toast(t("serverDown") + " — " + t("devSavedLocal"), "error");
      bump();
    }
  };

  return <>
    <h3>{t("addDevice")}</h3>
    <div><label>{t("devName")}</label>
    <input type="text" ref={nameRef} value={name} placeholder={t("devNamePh")}
      onChange={e => setName(e.target.value)} /></div>
    <div className="fg">
      <div><label>{t("devType")}</label>
        <Dropdown value={type} onPick={setType}
          options={C.DEV_TYPES.map(k => ({ value: k, label: devTypeLabel(k), cls: TYPE_CLS[k] }))} /></div>
      <div><label>{t("connType")}</label>
        <Dropdown value={connection} onPick={setConnection}
          options={C.DEV_CONN.map(k => ({ value: k, label: connLabel(k), cls: CONN_CLS[k] }))} /></div>
    </div>
    <div className="fg">
      <div><label>{t("facName")}</label>
        <Dropdown value={fac} onPick={setFac}
          options={facs.map(f => ({ value: f.id, label: f.name }))} /></div>
      <div><label>{t("branchCol")}</label>
        <Dropdown value={branch} onPick={setBranch}
          options={C.BRANCHES.map(b => ({ value: b.id, label: nm(b.name) }))} /></div>
    </div>
    <div className="fg">
      {numField(t("intervalMin"), intervalIn, setIntervalIn, intervalRef, "5")}
      <div><label>{t("linkedAsset")}</label>
        <Dropdown value={asset} onPick={setAsset}
          options={[{ value: "", label: t("assetNone"), cls: "sv0" },
            ...assets.map(a => ({ value: a.id, label: nm(a.name), cls: "sv3" }))]} /></div>
    </div>
    <div className="fg">
      {numField(t("minVal"), minIn, setMinIn, minRef)}
      {numField(t("maxVal"), maxIn, setMaxIn, maxRef)}
    </div>
    <div className="fg">
      {numField(t("scaleFactor"), scaleIn, setScaleIn, scaleRef, "1")}
      <div><label>{t("serial")}</label>
        <input type="text" ref={serialRef} dir="ltr" value={serialIn} placeholder={t("serialPh")}
          autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          onChange={e => setSerialIn(e.target.value)} /></div>
    </div>
    {connection === "manual" ? <>
      <label>{t("lastReading")}</label>
      <div className="dev-read">
        <input type="text" dir="ltr" inputMode="decimal" placeholder="0" value={readingIn}
          onChange={e => setReadingIn(e.target.value)} />
        <span className="ch ch-blue" dir="ltr">{DEV_UNITS[type]}</span>
      </div>
    </> : null}
    <div><label>{t("adminKey")}</label>
    <input type="password" dir="ltr" autoComplete="off" value={adminKeyIn}
      placeholder={t("adminKeyPh")} onChange={e => setAdminKeyIn(e.target.value)} /></div>
    <div className="fx mt">
      <button className="btn btn-save" disabled={busy} onClick={save}>
        <Icon name="check" /> {busy ? t("savingDevice") : t("addDevice")}</button>
      <button className="btn btn-cancel" disabled={busy} onClick={closeModal}>{t("cancelBtn")}</button>
    </div>
  </>;
}

export function Sensors() {
  const { toast, bump, openModal } = useApp();
  useEffect(() => {
    let timer = null, dead = false;
    const tick = async () => {
      await C.fetchLiveReadings();
      if (!dead) bump();
    };
    const start = () => {
      if (timer || document.hidden) return;
      tick();
      timer = setInterval(tick, 60000);
    };
    const stop = () => {
      if (timer) { clearInterval(timer); timer = null; }
    };
    const onVis = () => { if (document.hidden) stop(); else start(); };
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      dead = true; stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  const all = C.allDevices();
  const q = S.sensorQuery.trim().toLowerCase();
  const list = all.filter(d => (S.sensorStatus === "all" || d.status === S.sensorStatus)
    && (S.sensorType === "all" || d.type === S.sensorType)
    && (!q || d.name.ar.includes(S.sensorQuery.trim()) || d.name.en.toLowerCase().includes(q)
      || d.serial.toLowerCase().includes(q) || d.loc.ar.includes(S.sensorQuery.trim())
      || d.loc.en.toLowerCase().includes(q)
      || (d.connection || "").includes(q)
      || (d.linkedAsset && d.linkedAsset.ar.includes(S.sensorQuery.trim()))));
  const count = fn => all.filter(fn).length;
  const cards = [
    [t("devTotal"), all.length, "var(--sensor)"],
    [t("devOnline"), count(d => d.status === "online"), "var(--g)"],
    [t("devInter"), count(d => d.status === "intermittent"), "var(--a)"],
    [t("devOffline"), count(d => d.status === "offline"), "var(--r)"],
    [t("devLowBat"), count(d => d.battery != null && d.battery <= 20), "var(--r)"],
  ];
  const openDevice = d => { if (C.isMgr()) openModal(<DeviceModal d={d} />); };
  const openAdd = () => { if (C.isMgr()) openModal(<AddDeviceModal />); };
  const delDevice = async (e, d) => {
    e.stopPropagation();
    if (!d.demo && (d.real || d.deviceId))
      await C.deleteDeviceRemote(d.deviceId || d.id);
    delete C.LIVE.readings[d.id];
    if (d.deviceId) delete C.LIVE.readings[d.deviceId];
    C.setCUSTOM_DEVICES(C.CUSTOM_DEVICES.filter(x => x.id !== d.id));
    if (C.DEVICES.some(x => x.id === d.id) && !C.DELDEV.includes(d.id))
      C.setDELDEV([...C.DELDEV, d.id]);
    C.saveDevices(); toast(t("devDeleted"), "delete"); bump();
  };

  return <>
    <div className="grid grid-kpi sensor-sum">
      {cards.map((c, i) => <div className="rg kpi" key={i} style={{ "--ac": c[2] }}>
        <div className="k-label">{c[0]}</div><div className="k-value">{fmt(c[1])}</div>
        <div className="k-delta mu"></div></div>)}
    </div>
    <div className="rg mt">
      <div className="fx sp">
        <div><h3>{t("sensors")}</h3><p className="sub">{list.length} / {all.length}</p></div>
        <button className="btn btn-add" onClick={openAdd}><Icon name="sensors" /> {t("addDevice")}</button>
      </div>
      {C.LIVE.ok === false
        ? <div className="api-note" role="status"><Icon name="info" /><span>{t("serverDownNote")}</span></div>
        : C.LIVE.ok
          ? <p className="mu api-live">{t("liveUpdated")}: {new Date(C.LIVE.at).toLocaleTimeString(loc())}</p>
          : null}
      <div className="sensor-tools">
        <input type="search" value={S.sensorQuery} placeholder={t("searchDevice")}
          aria-label={t("searchDevice")}
          onChange={e => { S.sensorQuery = e.target.value; bump(); }} />
        <Dropdown value={S.sensorStatus}
          onPick={v => { S.sensorStatus = v; bump(); }}
          options={[{ value: "all", label: t("allStatus"), cls: "sv0" },
            { value: "online", label: t("devOnline"), cls: "sv3" },
            { value: "intermittent", label: t("devInter"), cls: "sv2" },
            { value: "offline", label: t("devOffline"), cls: "sv1" }]} />
        <Dropdown value={S.sensorType}
          onPick={v => { S.sensorType = v; bump(); }}
          options={[{ value: "all", label: t("allTypes"), cls: "sv0" },
            ...C.DEV_TYPES.map(k => ({ value: k, label: devTypeLabel(k), cls: TYPE_CLS[k] }))]} />
      </div>
      {list.length
        ? <div className="tw"><table className="sensor-table">
          <thead><tr><th>{t("deviceCol")}</th><th>{t("devType")}</th><th>{t("locCol")}</th>
            <th>{t("statusCol")}</th><th>{t("lastReading")}</th><th>{t("lastContact")}</th>
            <th>{t("battery")}</th><th>{t("signal")}</th><th></th></tr></thead>
          <tbody>{list.map(d => {
            const lp = nm(d.loc).split(" — ");
            const locSub = lp.length > 1 ? lp.pop() : "";
            return <tr className="alert-row" key={d.id} onClick={() => openDevice(d)}>
              <td><b><Wrap text={nm(d.name)} /></b><DevBadge d={d} />
                <div className="mu" dir="ltr" style={{ fontSize: ".85rem" }}>{d.serial}</div></td>
              <td><span className="ch ch-blue">{devTypeLabel(d.type)}</span></td>
              <td><PrimarySub main={lp.join(" — ")} sub={locSub} /></td>
              <td><DevStatusChip s={d.status} />
                {d.inactiveFac ? <> <span className="ch ch-amber">{t("inactiveFac")}</span></> : null}</td>
              <td><b dir="ltr">{d.reading === "—" ? "—" : d.reading + " " + d.unit}</b></td>
              <td>{d.mins == null ? t("noContact") : agoLabel(d.mins)}</td>
              <td><Battery d={d} /></td>
              <td><Signal d={d} /></td>
              <td><button className="btn btn-icon btn-icon-danger"
                aria-label={t("deleteEmp")} title={t("deleteEmp")}
                onClick={e => delDevice(e, d)}><Icon name="trash" /></button></td>
            </tr>;
          })}</tbody>
        </table></div>
        : (all.length
          ? <p className="mu">{t("noDevices")}</p>
          : <Empty msg={t("startAddDev")}>
            <button className="btn btn-add btn-sm" onClick={openAdd}>{t("addDevice")}</button>
          </Empty>)}
    </div>
  </>;
}

function Sketch({ kind }) {
  return <svg className="sketch" viewBox="0 0 320 150" role="img" aria-hidden="true">
    <rect x="6" y="6" width="308" height="138" fill="none" stroke="var(--m)" strokeWidth="2" strokeDasharray="7 6" />
    {kind === 1
      ? <><path d="M30 110 L90 70 L150 88 L215 45 L290 60" fill="none" stroke="var(--b)" strokeWidth="3" />
        <rect x="30" y="18" width="90" height="16" fill="none" stroke="var(--a)" strokeWidth="2.5" />
        <circle cx="262" cy="30" r="13" fill="none" stroke="var(--r)" strokeWidth="2.5" /></>
      : <><rect x="28" y="22" width="120" height="52" fill="none" stroke="var(--b)" strokeWidth="3" />
        <rect x="168" y="22" width="120" height="52" fill="none" stroke="var(--g)" strokeWidth="3" />
        <path d="M40 118 h240M40 118 l55-26 48 16 62-34 75 20" fill="none" stroke="var(--a)" strokeWidth="3" />
        <circle cx="228" cy="104" r="12" fill="none" stroke="var(--r)" strokeWidth="2.5" /></>}
  </svg>;
}

export function Team() {
  const members = [
    ["م", ar() ? "معتصم" : "Mo'tasim", t("founderRole"), "", false],
    ["؟", ar() ? "عضو فريق" : "Team member", t("memberRole"), "solar", true],
    ["؟", ar() ? "عضو فريق" : "Team member", t("memberRole"), "", true],
    ["؟", ar() ? "عضو فريق" : "Team member", t("memberRole"), "solar", true],
  ];
  return <>
    <div className="rg mb"><h3>{t("team")}</h3>
      <p style={{ margin: "8px 0 0" }}>{t("teamStory")}</p>
      <p className="mu mt" style={{ marginBottom: 0 }}>{t("facStory")}</p>
    </div>
    <div className="team-grid mb">
      {members.map((m, i) => <div className="rg" key={i}>
        <div className={"avatar " + m[3]}>{m[0]}</div>
        <b contentEditable={m[4]} suppressContentEditableWarning={m[4]}>{m[1]}</b>
        <p className="mu" style={{ margin: "4px 0 0" }}
          contentEditable={m[4]} suppressContentEditableWarning={m[4]}>{m[2]}</p>
      </div>)}
    </div>
    <div className="rg"><h3>{t("devLog")}</h3>
      <div className="grid grid-2 mt">
        <div><Sketch kind={1} /><b>{t("v1")}</b><p className="mu">{t("v1p")}</p></div>
        <div><Sketch kind={2} /><b>{t("v2")}</b><p className="mu">{t("v2p")}</p></div>
      </div>
      <p className="mu mt" style={{ marginBottom: 0 }}>{t("securityNote")}</p>
    </div>
  </>;
}
