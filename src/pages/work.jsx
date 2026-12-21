import React, { useEffect, useId, useRef, useState } from "react";
import * as C from "../core.js";
import { Icon, Trunc, NameCell, Wrap, Empty, SevChip, Dropdown, DatePicker, useApp } from "../ui.jsx";

const { S, t, ar, nm, fmt, EMP_TYPES, EMP_PAGE_OPTIONS, BRANCHES, TANKS, GENS, FLEET,
  defaultPages, cleanPages, empTypeLabel, empName, branchName, taskText, empById,
  suggestUsername, usernameTaken, normU, normD, oneFacName, fmtDateShort, isMgr,
  currentEmployee, num, pct1, shortName, loc } = C;

export function TaskStatusChip({ tk }) {
  return tk.status === "done"
    ? <span className="ch ch-green"><Icon name="check" /> {t("doneStatus")}</span>
    : <span className="ch ch-amber">{t("inProgress")}</span>;
}

const fmtDateTime = (iso) => !iso ? "" :
  new Date(iso).toLocaleString(loc(), { dateStyle: "medium", timeStyle: "short" });

export function DoneBox({ tk, children }) {
  return <div className="dnb"><span className="dnc"><Icon name="check" /></span>
    <b>{tk.completionNote || t("doneStatus")}</b>{children}</div>;
}

export function CompletionInfo({ tk }) {
  if (!tk || tk.status !== "done") return null;
  return <DoneBox tk={tk}><span className="mu">{t("completedBy")}: {shortName(empName(empById(tk.completedBy)))}
    {" · "}<span dir="ltr">{fmtDateTime(tk.completedAt)}</span></span></DoneBox>;
}

export function TaskMeta({ tk }) {
  const emp = empById(tk.employeeId);
  const cell = (l, v) => <span key={l}><small>{l}</small><b>{v}</b></span>;
  return <div className="tm">
    {cell(t("assignee"), <NameCell name={empName(emp)} />)}
    {emp ? cell(t("empType"), empTypeLabel(emp.type)) : null}
    {cell(t("due"), tk.due ? fmtDateShort(tk.due) : t("noDue"))}
    {tk.alertId ? cell(t("linkedAlert"), "#" + tk.alertId)
      : tk.related ? cell(t("related").split(" (")[0], taskText(tk.related)) : null}
    {tk.status === "done" ? <>
      {cell(t("completedBy"), <NameCell name={empName(empById(tk.completedBy))} />)}
      {cell(t("completedAt"), <span dir="ltr">{fmtDateTime(tk.completedAt)}</span>)}
    </> : null}
  </div>;
}

export function TaskModal({ id, app: appProp }) {
  const ctx = useApp();
  const app = appProp || ctx;
  const tk = C.TASKS.find(x => x.id === id);
  const [note, setNote] = useState(() => t("doneStatus"));
  const [comment, setComment] = useState("");
  const noteRef = useRef(null);
  if (!tk) return null;
  const done = tk.status === "done";
  const me = currentEmployee();
  const mine = me && tk.employeeId === me.id;
  const mgr = isMgr();
  const complete = () => {
    if (!note.trim()) {
      app.toast(t("doneNoteRequired"), "warn");
      if (noteRef.current) noteRef.current.focus();
      return;
    }
    C.completeTask(tk.id, note.trim(), comment.trim(), me ? me.id : null);
    app.closeModal(); app.toast(t("taskDoneToast"), "success"); app.bump();
  };
  const reopen = () => {
    C.reopenTask(tk.id);
    app.closeModal(); app.toast(t("taskReopened"), "info"); app.bump();
  };
  return <>
    <div className="fx"><SevChip s={tk.priority} /><TaskStatusChip tk={tk} /></div>
    <h3>{taskText(tk.title)}</h3>
    {tk.desc ? <p className="mu">{taskText(tk.desc)}</p> : null}
    <TaskMeta tk={tk} />
    {done ? <DoneBox tk={tk}>{tk.completionComment
      ? <span className="mu">— {taskText(tk.completionComment)}</span> : null}</DoneBox> : null}
    {!done && mine ? <div className="cb">
      <label>{t("completeBox")}<input type="text" ref={noteRef} value={note}
        onChange={e => setNote(e.target.value)} /></label>
      <label>{t("completionComment")}<textarea rows="1" value={comment}
        onChange={e => setComment(e.target.value)} /></label>
      <button className="btn btn-save" onClick={complete}><Icon name="check" /> {t("confirmDone")}</button>
    </div> : null}
    {done && mgr ? <div className="fx mt">
      <button className="btn btn-edit btn-sm" onClick={reopen}>{t("reopen")}</button>
    </div> : null}
  </>;
}

export function openTaskModal(app, id) {
  if (!C.TASKS.some(x => x.id === id)) return;
  app.openModal(<TaskModal key={id + "-" + Date.now()} id={id} app={app} />);
}

export function TasksTable({ list, showEmp, empty }) {
  const app = useApp();
  list = list || [];
  if (!list.length)
    return <Empty msg={empty === t("noTasks") || !empty ? t("startTasks") : empty} />;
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
        <td>{tk.alertId ? <span className="ch ch-blue">#{tk.alertId}</span>
          : tk.related ? <Wrap text={taskText(tk.related)} /> : "—"}</td>
        <td><button className="btn btn-view btn-sm"
          onClick={() => openTaskModal(app, tk.id)}>{t("viewTask")}</button></td>
      </tr>)}
    </tbody></table></div>;
}

export function EmployeeModal({ editId, app: appProp }) {
  const ctx = useApp();
  const app = appProp || ctx;
  const existing = editId ? empById(editId) : null;
  const [form, setForm] = useState(() => existing ? {
    name: empName(existing), type: existing.type, specialty: taskText(existing.specialty),
    branch: existing.branch, phone: existing.phone || "",
    username: existing.username || "", password: existing.password || "",
    pages: cleanPages(existing.pages, existing.type),
  } : {
    name: "", type: "maintenance", specialty: "", branch: "sahab", phone: "",
    username: "", password: "1234", pages: defaultPages("maintenance"),
  });
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const autoUser = useRef(false);
  const refs = { name: useRef(null), username: useRef(null), password: useRef(null) };
  const errRef = useRef(null);

  useEffect(() => {
    const id = setTimeout(() => { if (refs.name.current) refs.name.current.focus(); }, 60);
    return () => clearTimeout(id);

  }, []);
  if (editId && !existing) return null;
  const set = (patch) => setForm(f => ({ ...f, ...patch }));
  const onName = (v) => {
    if (!editId && (!form.username || autoUser.current)) {
      autoUser.current = true;
      set({ name: v, username: suggestUsername(v) });
    } else set({ name: v });
  };
  const showErr = (msg, field) => {
    setError(msg);
    requestAnimationFrame(() => {
      if (errRef.current) errRef.current.scrollIntoView({ block: "nearest" });
      if (field && refs[field].current) refs[field].current.focus();
    });
  };
  const save = () => {
    if (!form.name.trim()) { showErr(t("empNameRequired"), "name"); return; }
    const username = normU(form.username || suggestUsername(form.name, editId));
    const password = normD(form.password) || (existing ? existing.password || "" : "");
    if (!username || !password) {
      showErr(t("credRequired"), !username ? "username" : "password"); return;
    }
    if (password.length < 4) { showErr(t("passTooShort"), "password"); return; }
    if (usernameTaken(username, editId)) { showErr(t("usernameTaken"), "username"); return; }
    const data = {
      name: form.name.trim(), type: form.type, specialty: form.specialty.trim(),
      branch: form.branch, phone: form.phone.trim(), username, password,
      pages: form.pages || defaultPages(form.type),
    };
    if (editId) { C.updateEmployee(editId, data); app.toast(t("empUpdated"), "success"); }
    else { C.addEmployee(data); app.toast(t("empAdded"), "success"); }
    app.closeModal(); app.bump();
  };
  const togglePerm = (pg, on) =>
    set({ pages: on ? [...new Set([...form.pages, pg])] : form.pages.filter(p => p !== pg) });
  return <>
    <h3>{editId ? t("editEmp") + " — " + form.name : t("addEmployee")}</h3>
    {error ? <div className="emp-err" role="alert" ref={errRef}>{error}</div> : null}
    <label>{t("empName")}</label>
    <input type="text" ref={refs.name} value={form.name} placeholder={t("empName")}
      onChange={e => onName(e.target.value)} />
    <div className="fg">
      <div><label>{t("empType")}</label>
        <Dropdown options={EMP_TYPES.map(k => ({ value: k, label: empTypeLabel(k) }))}
          value={form.type}
          onPick={v => set({ type: v, pages: defaultPages(v) })} /></div>
      <div><label>{t("branch")}</label>
        <Dropdown options={BRANCHES.map(b => ({ value: b.id, label: nm(b.name) }))}
          value={form.branch} onPick={v => set({ branch: v })} /></div>
    </div>
    <label>{t("specialty")}</label>
    <input type="text" value={form.specialty} placeholder={t("specialty")}
      onChange={e => set({ specialty: e.target.value })} />
    <label>{t("phone")}</label>
    <input type="text" dir="ltr" value={form.phone} placeholder="07…"
      onChange={e => set({ phone: e.target.value })} />
    <div className="fg">
      <div><label>{t("empUsername")}</label>
        <input type="text" ref={refs.username} dir="ltr" value={form.username}
          placeholder="name1234" autoComplete="off" autoCapitalize="none"
          autoCorrect="off" spellCheck="false"
          onChange={e => { autoUser.current = false; set({ username: e.target.value }); }} /></div>
      <div><label>{t("empPassword")}</label>
        <div className="pass-wrap">
          <input type={showPw ? "text" : "password"} ref={refs.password} dir="ltr" value={form.password}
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
      {EMP_PAGE_OPTIONS.map(pg => {
        const on = (form.pages || defaultPages(form.type)).includes(pg);
        return <label key={pg} className={"pm-item" + (on ? " on" : "")}>
          <input type="checkbox" checked={on} disabled={pg === "tasks"}
            onChange={e => togglePerm(pg, e.target.checked)} />
          <span>{t(pg)}</span></label>;
      })}
    </div>
    <div className="fx mt">
      <button className="btn btn-save" onClick={save}>
        <Icon name="check" /> {editId ? t("saveEmp") : t("addEmployee")}</button>
      <button className="btn btn-cancel" onClick={() => app.closeModal()}>{t("cancelBtn")}</button>
    </div>
  </>;
}

export function openEmployeeModal(app, editId) {
  if (editId && !empById(editId)) return;
  app.openModal(<EmployeeModal key={(editId || "new") + "-" + Date.now()}
    editId={editId || null} app={app} />);
}

export function Employees() {
  const app = useApp();
  const [showPass, setShowPass] = useState(() => new Set(S.showPass || []));
  const employees = C.EMPLOYEES;
  const counts = (id) => ({
    open: C.TASKS.filter(tk => tk.employeeId === id && tk.status !== "done").length,
    done: C.TASKS.filter(tk => tk.employeeId === id && tk.status === "done").length,
  });
  const togglePass = (id) => setShowPass(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    S.showPass = next;
    return next;
  });
  const setActive = (id, active) => {
    C.setEmployeeActive(id, active);
    app.toast(t(active ? "loginActive" : "loginInactive"), active ? "success" : "warn");
    app.bump();
  };
  const remove = (id) => {
    C.deleteEmployee(id);
    if (S.taskForm && S.taskForm.employeeId === id) S.taskForm.employeeId = "";
    app.toast(t("empDeleted"), "delete");
    app.bump();
  };
  return <>
    <div className="rg"><h3>{t("empList")} ({employees.length})</h3>
      {employees.length ? <div className="tw"><table className="emp-table">
        <thead><tr><th>{t("empName")}</th><th>{t("empType")}</th><th>{t("branch")}</th>
          <th>{t("usernameCol")}</th><th>{t("passwordCol")}</th><th>{t("permissions")}</th>
          <th className="num-c">{t("openTasks")}</th><th className="num-c">{t("doneTasks")}</th>
          <th></th></tr></thead>
        <tbody>{employees.map(e => {
          const c = counts(e.id), show = showPass.has(e.id);
          return <tr key={e.id} className={e.active === false ? "emp-inactive" : ""}>
            <td><b><NameCell name={empName(e)} /></b>
              {e.specialty ? <div className="mu" style={{ fontSize: ".88rem" }}>
                <Trunc text={taskText(e.specialty)} cls="cell-trunc-sm" /></div> : null}
              {e.phone ? <div className="mu" dir="ltr" style={{ fontSize: ".85rem" }}>{e.phone}</div> : null}
              <div><span className={"ch " + (e.active === false ? "ch-red" : "ch-green")}>
                {e.active === false ? t("statusInactive") : t("statusActive")}</span></div></td>
            <td><span className="ch ch-blue">{empTypeLabel(e.type)}</span></td>
            <td><Trunc text={branchName(e.branch)} cls="cell-trunc-sm" /></td>
            <td><code className="cred" dir="ltr">{e.username || "—"}</code></td>
            <td><div className="pw-cell">
              <code className="cred" dir="ltr">{show ? (e.password || "—") : "••••"}</code>
              <button type="button" className="btn pw-eye" onClick={() => togglePass(e.id)}
                aria-label={show ? t("hidePass") : t("showPass")}
                title={show ? t("hidePass") : t("showPass")}><Icon name="eye" /></button>
            </div></td>
            <td><div className="pm-tags">
              {cleanPages(e.pages, e.type).map(pg =>
                <span key={pg} className="ch ch-green">{t(pg)}</span>)}
            </div></td>
            <td className="num-c"><b>{c.open}</b></td><td className="num-c"><b>{c.done}</b></td>
            <td><div className="ea">
              <button className="btn btn-edit"
                onClick={() => openEmployeeModal(app, e.id)}>{t("editEmp")}</button>
              {e.active === false
                ? <button className="btn btn-save" onClick={() => setActive(e.id, true)}>{t("activate")}</button>
                : <button className="btn btn-cancel" onClick={() => setActive(e.id, false)}>{t("deactivate")}</button>}
              <button className="btn btn-danger" onClick={() => remove(e.id)}>
                <Icon name="trash" /> {t("deleteEmp")}</button>
            </div></td>
          </tr>;
        })}</tbody></table></div>
        : <Empty msg={t("startAddEmp")} />}
    </div>
    <button className="btn btn-add btn-bl mt" id="openAddEmpBtn"
      onClick={() => openEmployeeModal(app, null)}>
      <Icon name="employees" /> {t("addEmployee")}</button>
    {isMgr() ? <AccountRequests /> : null}
  </>;
}

export function AccountRequests() {
  const app = useApp();
  const [resetId, setResetId] = useState(null);
  const [newPass, setNewPass] = useState("");
  if (!isMgr()) return null;
  const reqs = C.ACCOUNT_REQUESTS.filter(r => r.status === "pending");
  const resets = C.PASSWORD_RESETS.filter(r => r.status === "pending");
  const approve = (id) => {
    const emp = C.approveAccountRequest(id);
    app.toast(emp ? t("reqApprovedToast") : t("usernameTaken"), emp ? "success" : "error");
    app.bump();
  };
  const reject = (id) => {
    C.rejectAccountRequest(id);
    app.toast(t("reqRejectedToast"), "warn");
    app.bump();
  };
  const savePass = (id) => {
    if (normD(newPass).length < 4) { app.toast(t("passTooShort"), "warn"); return; }
    const emp = C.completePasswordReset(id, newPass);
    if (emp) { setResetId(null); setNewPass(""); app.toast(t("passResetDone"), "success"); }
    app.bump();
  };
  const rejectReset = (id) => {
    C.rejectPasswordReset(id);
    if (resetId === id) { setResetId(null); setNewPass(""); }
    app.toast(t("reqRejectedToast"), "warn");
    app.bump();
  };
  return <div className="rg mt">
    <h3 id="accountRequests">{t("accountRequests")} <span className="ch ch-amber">{reqs.length}</span></h3>
    {reqs.length ? <div className="tw"><table>
      <thead><tr><th>{t("fullName")}</th><th>{t("empType")}</th><th>{t("branch")}</th>
        <th>{t("phonePlain")}</th><th>{t("desiredUsername")}</th><th>{t("requestedAt")}</th><th></th></tr></thead>
      <tbody>{reqs.map(r => <tr key={r.id}>
        <td><b><NameCell name={r.name} /></b></td>
        <td><span className="ch ch-blue">{empTypeLabel(r.type)}</span></td>
        <td><Trunc text={branchName(r.branch)} cls="cell-trunc-sm" /></td>
        <td dir="ltr">{r.phone}</td>
        <td dir="ltr"><code>{r.username}</code></td>
        <td>{fmtDateTime(r.createdAt)}</td>
        <td><div className="ea">
          <button className="btn btn-save" onClick={() => approve(r.id)}>
            <Icon name="check" /> {t("approveReq")}</button>
          <button className="btn btn-danger" onClick={() => reject(r.id)}>{t("rejectReq")}</button>
        </div></td>
      </tr>)}</tbody></table></div>
      : <p className="mu">{t("noAccountReqs")}</p>}
    <h3 className="req-sub" id="resetRequests">{t("resetRequests")} <span className="ch ch-amber">{resets.length}</span></h3>
    {resets.length ? <div className="tw"><table>
      <thead><tr><th>{t("empName")}</th><th>{t("user")}</th><th>{t("phonePlain")}</th>
        <th>{t("requestedAt")}</th><th></th></tr></thead>
      <tbody>{resets.map(r => {
        const emp = empById(r.employeeId);
        return <tr key={r.id}>
          <td><b><NameCell name={emp ? empName(emp) : r.username} /></b></td>
          <td dir="ltr"><code>{r.username}</code></td>
          <td dir="ltr">{r.phone}</td>
          <td>{fmtDateTime(r.createdAt)}</td>
          <td>{resetId === r.id
            ? <div className="req-pass">
                <input type="text" dir="ltr" autoComplete="off" autoCapitalize="none"
                  autoCorrect="off" spellCheck="false" placeholder={t("newPass")}
                  aria-label={t("newPass")} value={newPass} autoFocus
                  onChange={e => setNewPass(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") savePass(r.id); }} />
                <button className="btn btn-save btn-sm" onClick={() => savePass(r.id)}>
                  {t("saveNewPass")}</button>
                <button className="btn btn-cancel btn-sm"
                  onClick={() => { setResetId(null); setNewPass(""); }}>{t("cancelBtn")}</button>
              </div>
            : <div className="ea">
                <button className="btn btn-edit" onClick={() => { setResetId(r.id); setNewPass(""); }}>
                  {t("setNewPass")}</button>
                <button className="btn btn-danger" onClick={() => rejectReset(r.id)}>
                  {t("rejectReq")}</button>
              </div>}</td>
        </tr>;
      })}</tbody></table></div>
      : <p className="mu">{t("noResetReqs")}</p>}
  </div>;
}

export function Assign() {
  const app = useApp();
  const [form, setFormState] = useState(() => ({ ...S.taskForm }));
  const [filter, setFilterState] = useState(() => S.taskFilter || "all");
  const titleRef = useRef(null);
  const employees = C.EMPLOYEES;
  const employeeId = empById(form.employeeId) ? form.employeeId
    : (employees.length ? employees[0].id : "");
  const setForm = (patch) => setFormState(f => {
    const next = { ...f, ...patch };
    S.taskForm = { ...next };
    return next;
  });
  const setFilter = (v) => { S.taskFilter = v; setFilterState(v); };
  const openAlerts = C.ALERTS.filter(a => a.status !== "resolved");
  const sevCls = { urgent: "sv1", medium: "sv2", low: "sv3" };
  const alertOpts = openAlerts.length
    ? [{ value: "", label: t("noAlert") },
      ...openAlerts.map(a => ({
        value: String(a.id), cls: sevCls[a.sev] || "sv2",
        label: t(a.sev) + " — " + nm(a.title),
        sub: nm(a.asset) + (a.cost ? " · " + fmt(a.cost) + " " + t("jod") : ""),
      }))]
    : [{ value: "", label: t("noOpenAlerts") }];
  const pickAlert = (v) => {
    if (!v) {
      setForm({ related: (form.related || "").startsWith("alert:") ? "" : form.related });
      return;
    }
    const a = openAlerts.find(x => String(x.id) === String(v));
    if (!a) return;
    const desc = [
      a.cause ? t("cause") + ": " + nm(a.cause) : "",
      a.action ? t("action") + ": " + nm(a.action) : "",
      a.asset ? t("assetCol") + ": " + nm(a.asset) : "",
      a.cost ? t("costCol") + ": " + fmt(a.cost) + " " + t("jod") : "",
    ].filter(Boolean).join("\n");
    setForm({ title: nm(a.title), desc, related: "alert:" + a.id });
  };
  const relatedOpts = [{ value: "", label: t("relatedNone") },
    ...[...TANKS, ...GENS].map(x => ({ value: "asset:" + nm(x.n), label: nm(x.n) }))];
  const list = C.TASKS.filter(tk => filter === "all" || tk.status === filter);
  const create = () => {
    if (!form.title.trim()) {
      app.toast(t("taskTitleRequired"), "warn");
      if (titleRef.current) titleRef.current.focus();
      return;
    }
    if (!empById(employeeId)) { app.toast(t("noEmployees"), "warn"); return; }
    const rel = form.related || "";
    const relAlert = rel.startsWith("alert:")
      ? C.ALERTS.find(x => String(x.id) === rel.slice(6)) : null;
    const existing = relAlert ? C.openTaskForAlert(relAlert.id) : null;
    const created = C.createTask({
      title: form.title.trim(), desc: form.desc.trim(), employeeId,
      priority: form.priority, due: form.due,
      alertId: relAlert ? relAlert.id : null,
      related: (form.asset || "").startsWith("asset:") ? form.asset.slice(6) : "",
    });
    const duplicate = !!created.duplicate || (!!existing && existing.employeeId === employeeId);
    const transferred = !!created.transferred || (!!existing && !duplicate);
    if (relAlert) {
      relAlert.employeeId = employeeId;
      if (relAlert.status === "open") relAlert.status = "assigned";
    }
    setForm({ title: "", desc: "", employeeId, priority: form.priority, due: "", related: "", asset: "" });
    app.toast(t(duplicate ? "taskAlreadyAssigned" : transferred ? "taskTransferred" : "assigned"), duplicate ? "warn" : "assign");
    app.bump();
  };
  return <>
    <div className="rg task-form"><h3>{t("createTask")}</h3>
      <div className="tf"><label>{t("pickAlert")}</label>
        <Dropdown options={alertOpts}
          value={(form.related || "").startsWith("alert:") ? form.related.slice(6) : ""}
          onPick={pickAlert} /></div>
      <div className="tf"><label>{t("taskTitle")}</label>
        <input type="text" ref={titleRef} value={form.title} placeholder={t("taskTitle")}
          onChange={e => setForm({ title: e.target.value })} /></div>
      <div className="tf"><label>{t("taskDesc")}</label>
        <textarea rows="2" value={form.desc} placeholder={t("taskDesc")}
          onChange={e => setForm({ desc: e.target.value })} /></div>
      <div className="fg">
        <div><label>{t("assignee")}</label>
          {employees.length
            ? <Dropdown options={employees.map(e => ({
                value: e.id, label: empName(e),
                sub: empTypeLabel(e.type) + " · " + branchName(e.branch),
              }))} value={employeeId} onPick={v => setForm({ employeeId: v })} />
            : <Empty msg={t("startAddEmp")}>
                <button className="btn btn-add btn-sm"
                  onClick={() => app.go("employees")}>{t("addEmployee")}</button>
              </Empty>}
        </div>
        <div><label>{t("priority")}</label>
          <Dropdown options={[
            { value: "urgent", label: t("urgent"), cls: "sv1" },
            { value: "medium", label: t("medium"), cls: "sv2" },
            { value: "low", label: t("low"), cls: "sv3" },
          ]} value={form.priority} onPick={v => setForm({ priority: v })} />
        </div>
      </div>
      <div className="fg">
        <div><label>{t("dueDate")}</label>{" "}
          <DatePicker value={form.due} onChange={v => setForm({ due: v })} /></div>
        <div><label>{t("related")}</label>
          <Dropdown options={relatedOpts} value={form.asset || ""}
            onPick={v => setForm({ asset: v })} /></div>
      </div>
      <button className="btn btn-assign btn-bl" id="createTaskBtn"
        disabled={!employees.length} onClick={create}>
        <Icon name="tasks" /> {t("assignTask")}</button>
    </div>
    <div className="rg mt">
      <div className="fx sp">
        <div><h3>{t("tasksList")} <span className="ch ch-blue">{list.length}</span></h3></div>
        <Dropdown options={[
          { value: "all", label: t("all") },
          { value: "open", label: t("inProgress") },
          { value: "done", label: t("doneStatus") },
        ]} value={filter} onPick={setFilter} />
      </div>
      <TasksTable list={list} showEmp={true} empty={t("noTasks")} />
    </div>
  </>;
}

function daysLabel(n) {
  if (!ar()) return n + " " + t("daysWord");
  if (n === 1) return "يوم واحد";
  if (n === 2) return "يومان";
  if (n >= 3 && n <= 10) return n + " أيام";
  return n + " يوماً";
}

export function assetLists() {
  const multi = S.activeFacs.length > 1;
  const comb = (list) => S.activeFacs.flatMap(id =>
    list.map(x => multi ? { ...x, fac: oneFacName(id) } : x));
  return { tanks: comb(TANKS), gens: comb(GENS), fleet: comb(FLEET) };
}
export const assetLabel = (x) => nm(x.n) + (x.fac ? " — " + x.fac : "");

function TankSvg({ x }) {
  const uid = "tk" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const pct = Math.max(0, Math.min(100, num(x.pct)));
  const fill = pct < 25 ? "var(--r)" : pct < 55 ? "var(--a)" : "var(--fuel)";
  const fillH = (132 * pct / 100).toFixed(1), fillY = (176 - fillH).toFixed(1);
  const outline = "M38 44 L38 176 Q38 184 48 184 L104 184 Q114 184 114 176 L114 44 Q76 30 38 44 Z";
  return <svg className="tk-svg" viewBox="0 0 160 214" role="img"
    aria-label={nm(x.n) + " " + pct + "%"}>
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
    <text className="tk-pct" x="76" y="118" textAnchor="middle">{pct}%</text>
  </svg>;
}

export function Assets() {
  const head = (title, count, cls) =>
    <div className="as-head"><h3>{title}</h3><span className={"ch " + (cls || "ch-blue")}>{count}</span></div>;
  const { tanks, gens, fleet } = assetLists();
  const idCell = (x, cls) => <span className="as-id">
    <b className={cls || "as-name"} title={assetLabel(x)}>{nm(x.n)}</b>
    {x.fac ? <small className="sub-label">{x.fac}</small> : null}</span>;
  return <>
    <div className="rg">{head(t("tanks"), tanks.length, "ch-fuel")}
      <div className="tk-row">{tanks.map((x, i) =>
        <div className="tk-card" key={i}><TankSvg x={x} />
          {idCell(x, "tk-name")}
          <span className={"tk-meta " + (num(x.pct) < 25 ? "bad" : "mu")}>
            {t("level")}: <b>{Math.round(num(x.pct))}%</b> · {t("runOut")}: {daysLabel(x.days)}
          </span></div>)}
      </div></div>
    <div className="as-split mt">
      <div className="rg">{head(t("generators"), gens.length, "ch-gen")}
        <div className="as-rows">{gens.map((g, i) => {
          const due = g.svc && g.svc.en === "This week";
          return <div className="as-row" key={i}>{idCell(g)}
            <span className="as-val"><small>{t("hours")}</small><b>{fmt(g.h)}</b></span>
            <span className="as-val"><small>{t("nextService")}</small><b>{nm(g.svc)}</b></span>
            <span className={"ch " + (due ? "ch-amber" : "ch-green")}>
              {due ? t("serviceDue") : t("ready")}</span></div>;
        })}</div></div>
      <div className="rg">{head(t("fleet"), fleet.length, "ch-fleet")}
        <div className="as-rows">{fleet.map((v, i) => {
          const high = parseFloat(v.v) > 10;
          return <div className="as-row as-row-3" key={i}>{idCell(v)}
            <span className="as-val"><small>{t("consumption")}</small><b dir="ltr">{v.v}</b></span>
            <span className={"ch " + (high ? "ch-amber" : "ch-green")}>
              {high ? t("highCons") : t("normalCons")}</span></div>;
        })}</div></div>
    </div>
  </>;
}
export const AssetsHtml = Assets;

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
const wasteColor = (w) => w > 5.5 ? "var(--r)" : w > 4 ? "var(--a)" : "var(--g)";

function JordanMap({ active, setActive }) {
  const path = JORDAN_BORDER.map((p, i) =>
    (i ? "L" : "M") + mapX(p[0]).toFixed(1) + " " + mapY(p[1]).toFixed(1)).join(" ") + " Z";
  const nb = (x, y, arT, enT, anchor) =>
    <text className="mp-neighbor" x={x} y={y} textAnchor={anchor || "middle"}>{ar() ? arT : enT}</text>;
  const ax = mapX(35.93), ay = mapY(31.95);
  const seaX = mapX(35.50), seaY = mapY(31.45);
  return <svg className="jordan-map" viewBox="0 0 440 480" role="img" aria-label={t("branchMap")}>
    <defs><clipPath id="joClip"><path d={path} /></clipPath></defs>
    <path className="mp-land" d={path} />
    <g clipPath="url(#joClip)">
      {[35, 36, 37, 38, 39].map(lng =>
        <line key={"lng" + lng} className="mp-grid" x1={mapX(lng)} y1="8" x2={mapX(lng)} y2="472" />)}
      {[30, 31, 32, 33].map(lat =>
        <line key={"lat" + lat} className="mp-grid" x1="8" y1={mapY(lat)} x2="432" y2={mapY(lat)} />)}
    </g>
    <ellipse className="mp-sea" cx={seaX} cy={seaY} rx="5" ry="30"
      transform={"rotate(4 " + seaX + " " + seaY + ")"} />
    <text className="mp-sea-label" x={seaX - 13} y={seaY} textAnchor="middle"
      transform={"rotate(-84 " + (seaX - 13) + " " + seaY + ")"}>
      {ar() ? "البحر الميت" : "Dead Sea"}</text>
    {nb(215, 88, "سوريا", "SYRIA")}{nb(408, 72, "العراق", "IRAQ")}
    {nb(338, 372, "السعودية", "SAUDI ARABIA")}{nb(112, 472, "خليج العقبة", "Gulf of Aqaba")}
    <text className="mp-country" x="252" y="302">{ar() ? "الأردن" : "JORDAN"}</text>
    <g transform="translate(416 36)">
      <path d="M0 -14 L5 4 L0 0 L-5 4 Z" fill="var(--m)" />
      <text className="mp-north" x="0" y="20" textAnchor="middle">N</text></g>
    <rect className="mp-capital" x={ax - 4} y={ay - 4} width="8" height="8" />
    <text className="mp-capital-label" x={ax - 10} y={ay + 4} textAnchor="end">
      {ar() ? "عمّان" : "Amman"}</text>
    {BRANCHES.map(b => {
      const x = mapX(b.lng), y = mapY(b.lat);
      const lb = b.label || [14, -8, "start"], lx = x + lb[0], ly = y + lb[1];
      return <React.Fragment key={b.id}>
        <line className="mp-leader" x1={x} y1={y} x2={lx} y2={ly - 4} />
        <g className={"mp-pin" + (active === b.id ? " active" : "")} tabIndex="0" role="button"
          aria-label={nm(b.name) + " — " + pct1(b.waste) + " " + t("jod") + "/m²"}
          onMouseEnter={() => setActive(b.id)} onFocus={() => setActive(b.id)}
          onClick={() => setActive(b.id)}
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(b.id); } }}>
          <circle className="pin-halo" cx={x} cy={y} r="14" fill={wasteColor(b.waste)} />
          <circle className="pin-dot" cx={x} cy={y} r="7" fill={wasteColor(b.waste)} />
        </g>
        <text className="mp-label" x={lx} y={ly} textAnchor={lb[2]}>
          <title>{nm(b.name)}</title>{nm(b.name)}</text>
        <text className="mp-value" x={lx} y={ly + 16} textAnchor={lb[2]}>
          {pct1(b.waste)} {t("jod")}/m²</text>
      </React.Fragment>;
    })}
  </svg>;
}

export function Branches() {
  const sorted = [...BRANCHES].sort((a, b) => b.waste - a.waste);
  const [active, setActive] = useState(() => sorted[0] && sorted[0].id);
  const max = Math.max(...BRANCHES.map(b => num(b.waste)), 1);
  return <div className="branches-layout">
    <div className="rg"><h3>{t("branchMap")}</h3>
      <JordanMap active={active} setActive={setActive} />
      <div className="mp-legend">
        <span><i style={{ background: "var(--r)" }}></i>{t("wasteHigh")}</span>
        <span><i style={{ background: "var(--a)" }}></i>{t("wasteMed")}</span>
        <span><i style={{ background: "var(--g)" }}></i>{t("wasteLow")}</span>
      </div></div>
    <div className="rg"><h3>{t("branchRank")}</h3>
      <p className="sub">{t("wastePerM2")} ({t("jod")})</p>
      {sorted.map(b =>
        <div key={b.id} className={"br-row mb" + (active === b.id ? " active" : "")} tabIndex="0"
          onMouseEnter={() => setActive(b.id)} onFocus={() => setActive(b.id)}
          onClick={() => setActive(b.id)}>
          <div className="fx sp">
            <b className="br-name" title={nm(b.name)}>
              <Icon name="branches" /><span className="trunc">{nm(b.name)}</span></b>
            <span><b>{pct1(b.waste)}</b> {t("jod")}/m² · {fmt(b.cost)} {t("jod")}</span>
          </div>
          <div className="bar"><i style={{
            width: Math.min(100, num(b.waste) / max * 100).toFixed(0) + "%",
            background: wasteColor(b.waste),
          }}></i></div>
        </div>)}
    </div>
  </div>;
}
