import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import * as C from "./core.js";
const { S, t, ar, nm, fmt, fmtShort, pct1, shortName, ICON_PATHS, DF, isoOf, parseIso, fmtDate } = C;
export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function Icon({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] || "" }} />;
}
export function ActionButton({ icon, label, tone = "neutral", onClick, disabled }) {
  return <button type="button" className={"btn btn-icon btn-icon-" + tone}
    aria-label={label} title={label} disabled={disabled} onClick={onClick}>
    <Icon name={icon} /></button>;
}
export function Logo() {
  return <svg viewBox="0 0 64 64" role="img" aria-label="ReturnTrue"><rect width="64" height="64" style={{ fill: "var(--logo-bg)" }} /><path d="M32 9c7 9.5 13 16.6 13 25a13 13 0 1 1-26 0c0-8.4 6-15.5 13-25Z" fill="none" style={{ stroke: "var(--logo-drop)" }} strokeWidth="3.4" /><path d="M35.5 24 27 38h6l-2.2 9L39.5 33h-6l2-9Z" style={{ fill: "var(--logo-bolt)" }} /></svg>;
}
export function TeamLogo({ small }) {
  return <span className={"team-logo" + (small ? " small" : "")} dir="ltr">
    <img className="team-logo-img team-logo-light" src="/returntrue-logo.png" alt="ReturnTrue" />
    <img className="team-logo-img team-logo-dark" src="/returntrue-logo-white.png" alt="" aria-hidden="true" />
  </span>;
}
export const Trunc = ({ text, cls }) => <span className={"trunc " + (cls || "")} title={text}>{text}</span>;
export const NameCell = ({ name }) => <span className="trunc name-trunc" title={name}>{shortName(name)}</span>;
export const Wrap = ({ text }) => <span className="wrap-cell" title={text}>{text}</span>;
export const PrimarySub = ({ main, sub }) => <span className="prim-sub"><b className="wrap-cell" title={sub ? main + " — " + sub : main}>{main}</b>{sub ? <small className="sub-label">{sub}</small> : null}</span>;
export function Delta({ pct, goodWhenUp }) {
  if (!isFinite(+pct)) return <span className="mu">—</span>;
  const up = +pct >= 0, good = up === !!goodWhenUp;
  return <span className={good ? "good" : "bad"}>{up ? "↑" : "↓"} {up ? "+" : "−"}{pct1(Math.abs(+pct))}%</span>;
}
export const Empty = ({ msg, children }) => <div className="empty-state"><b>{t("noDataYet")}</b><p className="mu">{msg}</p>{children}</div>;
export const SevChip = ({ s }) => { s = s || "medium"; return <span className={"ch ch-" + (s === "urgent" ? "red" : s === "medium" ? "amber" : "blue")}>{t(s)}</span>; };
export const StatusChip = ({ s }) => <span className={"ch " + (s === "resolved" ? "ch-green" : s === "assigned" ? "ch-blue" : "ch-amber")}>{t(s)}</span>;

export function Dropdown({ options: rawOptions, value, onPick }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const seenOpt = new Set();
  const options = (rawOptions || []).filter(o => {
    const key = String(o.value);
    if (seenOpt.has(key)) return false;
    seenOpt.add(key);
    return true;
  });
  const cur = options.find(o => o.value === value) || options[0] || { label: "—" };
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("click", h); return () => document.removeEventListener("click", h);
  }, []);
  return <div className={"d" + (open ? " open" : "")} ref={ref}>
    <button type="button" className={"d-btn " + (cur.cls || "")} aria-haspopup="listbox" title={cur.label}
      onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>
      <span>{cur.label}</span><span className="chev"><Icon name="chevron" /></span></button>
    {open && <div className="d-pop" role="listbox">
      {options.map(o => <button type="button" key={String(o.value)} className={"d-opt " + (o.cls || "") + (o.value === value ? " selected" : "")}
        onClick={(e) => { e.stopPropagation(); setOpen(false); if (o.value !== value) onPick(o.value); }}>
        <span>{o.label}{o.sub ? <small>{o.sub}</small> : null}</span>{o.value === value ? <span className="check">✓</span> : null}
      </button>)}
    </div>}
  </div>;
}

export function DatePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const sel = parseIso(value) || new Date();
  const [vy, setVy] = useState(sel.getFullYear());
  const [vm, setVm] = useState(sel.getMonth());
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("click", h); return () => document.removeEventListener("click", h);
  }, []);
  const now = new Date(), todayIso = isoOf(now.getFullYear(), now.getMonth(), now.getDate());
  const first = new Date(vy, vm, 1), days = new Date(vy, vm + 1, 0).getDate();
  const locD = ar() ? "ar-JO-u-nu-latn" : "en-US";
  const wd = [...Array(7)].map((_, i) => DF(locD, { weekday: "short" }).format(new Date(2023, 0, 1 + i)).replace(/^ال/, ""));
  const nav = (d) => { let m = vm + d, y = vy; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } setVm(m); setVy(y); };
  const setVal = (v) => { onChange(v); setOpen(false); };
  return <div className={"d dp" + (open ? " open" : "")} ref={ref}>
    <button type="button" className="d-btn dp-btn" aria-haspopup="dialog" aria-expanded={open}
      onClick={(e) => { e.stopPropagation(); const c = parseIso(value) || new Date(); setVy(c.getFullYear()); setVm(c.getMonth()); setOpen(!open); }}>
      <Icon name="calendar" /><span className={value ? "" : "mu"}>{fmtDate(value)}</span><span className="chev"><Icon name="chevron" /></span></button>
    {open && <div className="d-pop cal" role="dialog" aria-label={t("dueDate")} onClick={e => e.stopPropagation()}>
      <div className="cal-h"><button type="button" className="cal-nav" aria-label="prev" onClick={() => nav(-1)}><Icon name="chevron" /></button>
        <b>{DF(locD, { month: "long", year: "numeric" }).format(first)}</b>
        <button type="button" className="cal-nav" aria-label="next" onClick={() => nav(1)}><Icon name="chevron" /></button></div>
      <div className="cal-g">{wd.map((w, i) => <span key={i} className="cal-w">{w}</span>)}
        {[...Array(first.getDay())].map((_, i) => <span key={"e" + i}></span>)}
        {[...Array(days)].map((_, i) => { const iso = isoOf(vy, vm, i + 1); return <button type="button" key={iso} className={"cal-d" + (iso === value ? " sel" : "") + (iso === todayIso ? " today" : "")} onClick={() => setVal(iso)}>{i + 1}</button>; })}
      </div>
      <div className="cal-f"><button type="button" className="btn btn-sm btn-view" onClick={() => setVal(todayIso)}>{t("today")}</button>
        <button type="button" className="btn btn-sm btn-cancel" onClick={() => setVal("")}>{t("clearDate")}</button></div>
    </div>}
  </div>;
}

export function LineChart({ actual, expected, color }) {
  actual = (actual || []).map(C.num); expected = (expected || []).map(C.num);
  if (actual.length < 2 || !actual.some(v => v > 0)) return <Empty msg={t("chartNoData")} />;
  const n = actual.length, w = 640, h = 244, pL = 56, pR = 14, pT = 14, pB = 34;
  const max = Math.max(...actual, ...expected, 1) * 1.12;
  const X = i => pL + i * (w - pL - pR) / (n - 1), Y = v => h - pB - (v / max) * (h - pT - pB);
  const path = a => a.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1)).join(" ");
  const area = path(actual) + ` L${X(n - 1)},${h - pB} L${X(0)},${h - pB} Z`;
  let band = "";
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 8; k++) {
    const f0 = k / 8, f1 = (k + 1) / 8, at = (a, f) => a[i] + (a[i + 1] - a[i]) * f;
    if (at(actual, f0) <= at(expected, f0) && at(actual, f1) <= at(expected, f1)) continue;
    band += `M${X(i + f0).toFixed(1)},${Y(at(actual, f0)).toFixed(1)} L${X(i + f1).toFixed(1)},${Y(at(actual, f1)).toFixed(1)} L${X(i + f1).toFixed(1)},${Y(at(expected, f1)).toFixed(1)} L${X(i + f0).toFixed(1)},${Y(at(expected, f0)).toFixed(1)} Z `;
  }
  const step = n > 20 ? 5 : n > 10 ? 2 : 1, today = new Date();
  return <><svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label="chart" style={{ direction: "ltr" }}>
    {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={pL} x2={w - pR} y1={Y(max * f)} y2={Y(max * f)} stroke="var(--l)" strokeWidth="1" />
      <text x={pL - 7} y={Y(max * f) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--m)">{fmt(max * f)}</text></g>)}
    <path d={area} fill={color} opacity="0.10" />
    {band ? <path d={band} fill="var(--r)" opacity="0.28" /> : null}
    <path d={path(expected)} fill="none" stroke="var(--text-3)" strokeWidth="2" strokeDasharray="6 5" />
    <path d={path(actual)} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" />
    {actual.map((v, i) => <circle key={i} cx={X(i)} cy={Y(v)} r="3.5" fill={color}><title>{fmt(v)}</title></circle>)}
    <line x1={pL} x2={w - pR} y1={h - pB} y2={h - pB} stroke="var(--l)" strokeWidth="1" />
    {actual.map((v, i) => {
      if (i % step && i !== n - 1) return null;
      const d = new Date(today); d.setDate(today.getDate() - (n - 1 - i));
      return <text key={i} x={X(i)} y={h - pB + 18} textAnchor="middle" fontSize="10.5" fill="var(--m)">{d.toLocaleDateString("en-GB", { day: "numeric", month: "numeric" })}</text>;
    })}
  </svg>
    <div className="fx mu" style={{ fontSize: ".9rem" }}><span><span className="legend-line" style={{ background: color }}></span> {t("actual")}</span>
      <span><span className="legend-dash"></span> {t("expected")}</span>
      {band ? <span><span className="legend-line" style={{ background: "var(--r)", opacity: .55, height: 9 }}></span> {t("wasteGap")}</span> : null}
    </div></>;
}
export function Sparkline({ data, color }) {
  data = (data || []).map(Number).filter(isFinite);
  if (data.length < 2) return <p className="mu">{t("chartNoData")}</p>;
  const w = 160, h = 42, min = Math.min(...data), max = Math.max(...data), rg = (max - min) || 1;
  const pts = data.map((v, i) => `${(i * (w - 6) / (data.length - 1) + 3).toFixed(1)},${(h - 4 - ((v - min) / rg) * (h - 8)).toFixed(1)}`).join(" ");
  return <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="42"><polyline points={pts} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" /></svg>;
}
export const Count = ({ v, suf }) => <span title={fmt(v) + (suf || "")}>{fmtShort(v)}{suf || ""}</span>;
