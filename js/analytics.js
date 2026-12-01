/* ==========================================================================
   Dakar.net — إحصائيات الزوار الداخلية (Supabase، بدون Google Analytics)
   الخصوصية: معرّف جلسة عشوائي في sessionStorage فقط (يزول بإغلاق التبويب)،
   لا IP ولا كوكيز ولا بصمة جهاز ولا بيانات شخصية. نحترم Do-Not-Track،
   ونتجاهل المتصفحات الآلية وزيارات /admin. الروبوتات تُستبعد أيضاً في القاعدة.
   ⚠️ عدد «الزوار» تقريبي: يعدّ جلسات المتصفح لا الأشخاص.
   ========================================================================== */
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js";

let on = false, sid = null, first = true;
const t0 = Date.now();

function sessionId() {
  try {
    let s = sessionStorage.getItem("dk-sid");
    if (!s) {
      s = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
      sessionStorage.setItem("dk-sid", s);
    }
    return s;
  } catch { return null; }
}
const device = () => {
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "tablet";
  return /Mobi|iPhone|Android/i.test(ua) ? "mobile" : "desktop";
};
const browser = () => {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung";
  if (/Firefox\//.test(ua)) return "Firefox";
  if (/Chrome\/|CriOS/.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  return "Other";
};

function send(event, f = {}) {
  if (!on) return;
  try {
    fetch(`${SUPABASE_URL}/rest/v1/rpc/dk_track`, {
      method: "POST", keepalive: true,
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_session: sid, p_event: event, p_path: f.path ?? null, p_target: f.target ?? null, p_referrer: f.referrer ?? null, p_device: device(), p_browser: browser(), p_duration: f.duration ?? null }),
    }).catch(() => {});
  } catch { /* لا نكسر الموقع أبداً بسبب الإحصائيات */ }
}

export function trackView(name, param) {
  if (!on) return;
  const path = "#" + name + (param ? "/" + param : "");
  let referrer = null;
  if (first) {
    first = false;
    try { const h = new URL(document.referrer).host; if (h && h !== location.host) referrer = h; } catch { /* */ }
  }
  send("page_view", { path, referrer });
  if (name === "register") send("open_register", { path });
  if (name === "games") send("open_games", { path });
  if (name === "ad") send("open_ad", { path, target: param });
}

export function startAnalytics(settings, view, param) {
  if (on || settings?.analytics?.enabled === false) return;
  if (navigator.webdriver || navigator.doNotTrack === "1" || /(^|\/)admin(\/|$)/.test(location.pathname)) return;
  sid = sessionId();
  if (!sid) return;
  on = true;
  trackView(view, param);
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='http']");
    if (!a) return;
    try { const h = new URL(a.href).host; if (h !== location.host) send("external_click", { path: location.hash || "#home", target: h }); } catch { /* */ }
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") send("session_ping", { path: location.hash || "#home", duration: Math.round((Date.now() - t0) / 1000) });
  });
}
