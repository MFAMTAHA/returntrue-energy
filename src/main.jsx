import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "../styles.css";

export function clearSavedSession() {
  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      Object.keys(store)
        .filter((k) => k.startsWith("rt-") || k.startsWith("sb-"))
        .forEach((k) => store.removeItem(k));
    }
  } catch (e) {}
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    try { console.error(error); } catch (e) {}
    try {
      const last = +window.sessionStorage.getItem("rt-crash-retry") || 0;
      if (Date.now() - last > 60000) {
        window.sessionStorage.setItem("rt-crash-retry", String(Date.now()));
        clearSavedSession();
        window.location.replace(window.location.pathname + "?rt=" + Date.now());
      }
    } catch (e) {}
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div dir="rtl" lang="ar" style={{ fontFamily: "Alexandria, Tahoma, sans-serif", minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "#F9FBFB", color: "#264653" }}>
        <div style={{ maxWidth: 440, width: "100%", background: "#fff", border: "1px solid #d8e4e2", padding: 28, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: "0 0 10px" }}>صار خطأ بعرض الصفحة</h1>
          <p style={{ margin: "0 0 20px", lineHeight: 1.8, fontSize: 14 }}>غالباً بيانات جلسة قديمة بمتصفحك. جرّب إعادة التحميل، وإذا ضلّت المشكلة امسح الجلسة المحفوظة وسجّل دخولك من جديد.</p>
          <button type="button" onClick={() => window.location.replace(window.location.pathname + "?rt=" + Date.now())} style={{ display: "block", width: "100%", padding: "12px 16px", marginBottom: 10, border: 0, background: "#2A9D8F", color: "#fff", fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>إعادة تحميل الصفحة</button>
          <button type="button" onClick={() => { clearSavedSession(); window.location.replace(window.location.pathname + "?rt=" + Date.now()); }} style={{ display: "block", width: "100%", padding: "12px 16px", border: "1px solid #b42318", background: "#fff", color: "#b42318", fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>مسح الجلسة المحفوظة والدخول من جديد</button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
