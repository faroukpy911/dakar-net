/* أساسيات لوحة التحكم: عميل Supabase + أدوات واجهة (Toast / Modal / Confirm / تواريخ / رفع ملفات) */
import { SUPABASE_URL, SUPABASE_KEY, MEDIA_BUCKET, SUPABASE_ESM } from "../../js/supabase-config.js";
const { createClient } = await import(SUPABASE_ESM);

// "تذكرني": الجلسة تُحفظ في localStorage (تبقى بعد إغلاق المتصفح) أو sessionStorage (تنتهي بإغلاقه)
const FLAG = "dk_remember";
const safe = (fn, d = null) => { try { return fn(); } catch { return d; } };
export const getRemember = () => safe(() => localStorage.getItem(FLAG) !== "0", true);
export const setRemember = (v) => safe(() => localStorage.setItem(FLAG, v ? "1" : "0"));
const authStorage = {
  getItem: (k) => safe(() => localStorage.getItem(k) ?? sessionStorage.getItem(k)),
  setItem: (k, v) => safe(() => {
    const [use, other] = getRemember() ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    use.setItem(k, v); other.removeItem(k);
  }),
  removeItem: (k) => safe(() => { localStorage.removeItem(k); sessionStorage.removeItem(k); }),
};

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: authStorage },
});
export const state = { user: null, admin: null };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* أيقونات (Lucide) */
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1.2 1.2C7.8 18.5 7 19.8 7 21M14 14.7V17c0 .6.5 1 1.2 1.2 1 .3 1.8 1.6 1.8 2.8M18 2H6v7a6 6 0 0 0 12 0z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16V9M12 16V5M17 16v-4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
  archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3zM12 9v4M12 17h.01"/>',
  cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};
export const ico = (n, c = "") => `<svg class="ico ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

/* Toast */
export function toast(msg, type = "ok") {
  let box = $("#toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.append(box); }
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.textContent = msg;
  box.append(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, type === "err" ? 6000 : 3200);
}

/* Modal */
export function openModal(html, { wide = false, onClose } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `<div class="modal${wide ? " wide" : ""}" role="dialog" aria-modal="true"><button type="button" class="modal-x" data-close aria-label="إغلاق">${ico("x")}</button>${html}</div>`;
  document.body.append(wrap);
  document.body.classList.add("no-scroll");
  const close = () => { wrap.remove(); if (!$(".modal-wrap")) document.body.classList.remove("no-scroll"); document.removeEventListener("keydown", onKey); onClose?.(); };
  const onKey = (e) => { if (e.key === "Escape" && wrap === [...$$(".modal-wrap")].pop()) close(); };
  document.addEventListener("keydown", onKey);
  wrap.addEventListener("mousedown", (e) => { if (e.target === wrap) close(); });
  $$("[data-close]", wrap).forEach((b) => b.addEventListener("click", close));
  return { el: wrap, close };
}

export function confirmBox(message, { okText = "تأكيد", danger = false, title = "تأكيد العملية" } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal(`<h3>${esc(title)}</h3><p class="muted">${esc(message)}</p>
      <div class="actions"><button class="btn ${danger ? "btn-danger" : "btn-primary"}" data-ok>${esc(okText)}</button><button class="btn btn-ghost" data-close>إلغاء</button></div>`,
      { onClose: () => { if (!done) resolve(false); } });
    $("[data-ok]", m.el).addEventListener("click", () => { done = true; m.close(); resolve(true); });
    $("[data-ok]", m.el).focus();
  });
}

/* مساعدات */
export const publicUrl = (path) => sb.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
export function mediaUrl(path) {
  if (!path) return "";
  if (/^https?:/i.test(path)) return path;
  if (path.startsWith("assets/")) return "../" + path;
  return publicUrl(path);
}
const fmt = new Intl.DateTimeFormat("ar-DZ-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Algiers" });
const fmtD = new Intl.DateTimeFormat("ar-DZ-u-nu-latn", { dateStyle: "medium", timeZone: "Africa/Algiers" });
export const fmtDateTime = (v) => (v ? fmt.format(new Date(v)) : "—");
export const fmtDate = (v) => (v ? fmtD.format(new Date(v)) : "—");
export const nf = (n) => new Intl.NumberFormat("en-US").format(Number(n) || 0);
export function toLocalInput(v) {
  if (!v) return "";
  const d = new Date(v); const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

export const STATUS_LABEL = { draft: "مسودة", scheduled: "مجدول", published: "منشور", expired: "منتهي", paused: "موقوف", archived: "مؤرشف" };
/* لون الشارة لكل حالة — موحّد في كل اللوحة: ok أخضر • warn برتقالي • bad أحمر • info أزرق • off رمادي */
const TONES = { published: "ok", available: "ok", done: "ok", completed: "ok", confirmed: "info", shipped: "info", cancelled: "bad", scheduled: "info", review: "info", contacted: "info", new: "warn", limited: "warn", paused: "warn",
  expired: "bad", out_of_stock: "bad", rejected: "bad", unavailable: "off", draft: "off", hidden: "off", archived: "off" };
export const tone = (k) => TONES[k] || "off";
export const badge = (label, t = "off") => `<span class="badge tn-${t}">${esc(label)}</span>`;
export const KIND_LABEL = { ad: "إعلان", competition: "مسابقة" };

/* رفع الملفات مع التحقق من النوع والحجم */
export const UPLOAD_RULES = {
  image: { types: ["image/jpeg", "image/png", "image/webp", "image/gif"], max: 5 * 1024 * 1024, label: "صورة JPG/PNG/WebP/GIF حتى 5MB" },
  pdf: { types: ["application/pdf"], max: 10 * 1024 * 1024, label: "ملف PDF حتى 10MB" },
};
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "application/pdf": "pdf" };
export async function uploadFile(file, folder, kind = "image") {
  const rule = UPLOAD_RULES[kind];
  if (!rule.types.includes(file.type)) throw new Error(`نوع الملف غير مسموح (${rule.label})`);
  if (file.size > rule.max) throw new Error(`الحجم كبير (${(file.size / 1048576).toFixed(1)}MB) — ${rule.label}`);
  const rnd = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  const path = `${folder}/${Date.now()}-${rnd}.${EXT[file.type]}`;
  const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
  if (error) {
    notify("upload_failed", "danger", "فشل رفع ملف", `${file.name}: ${error.message}`, path).catch(() => {});
    throw new Error("فشل الرفع: " + error.message);
  }
  return path;
}
export async function notify(type, severity, title, body, ref) {
  await sb.from("dk_notifications").upsert({ type, severity, title, body, ref: ref || String(Date.now()) }, { onConflict: "type,ref", ignoreDuplicates: true });
}

/* خطأ قاعدة البيانات → رسالة عربية */
export function dbError(error) {
  const m = error?.message || String(error);
  if (/row-level security|permission denied|42501/i.test(m)) return "ليست لديك صلاحية لهذه العملية";
  if (/Failed to fetch|NetworkError|fetch/i.test(m)) return "تعذّر الاتصال بقاعدة البيانات — تحقق من الإنترنت";
  if (/dk_products_discount_chk/i.test(m)) return "السعر القديم يجب أن يكون أكبر من السعر الحالي";
  if (/duplicate key|23505/i.test(m)) return "القيمة مستعملة من قبل (مثلاً: رقم المنتج SKU مكرر)";
  if (/foreign key|23503/i.test(m)) return "لا يمكن الحذف لأن العنصر مرتبط ببيانات أخرى — استعمل الأرشفة";
  if (/violates check constraint/i.test(m)) return "قيمة غير صالحة (راجع التواريخ والروابط والعنوان)";
  return m;
}
export async function guard(promise, okMsg) {
  const res = await promise;
  if (res.error) { toast(dbError(res.error), "err"); throw res.error; }
  if (okMsg) toast(okMsg);
  return res;
}

export function download(name, text, mime) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function toCSV(rows) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const cell = (v) => { v = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  return "﻿" + [keys.join(","), ...rows.map((r) => keys.map((k) => cell(r[k])).join(","))].join("\r\n");
}

/* ضغط الصور في المتصفح قبل الرفع (توفير مساحة Storage المجانية: 1GB) → WebP بحد أقصى 1400px */
export async function compressImage(file, { max = 1400, quality = 0.82 } = {}) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error("نوع الصورة غير مدعوم (JPG/PNG/WebP/GIF)");
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/webp", quality));
  if (!blob) return file;
  return blob.size < file.size || file.type === "image/gif" ? new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" }) : file;
}

/* أزرار اختيار الملفات بالعربية (بدل نص المتصفح الإنجليزي/الفرنسي) */
function enhanceFiles(root = document) {
  root.querySelectorAll('input[type="file"]:not([data-enh])').forEach((inp) => {
    inp.dataset.enh = "1"; inp.classList.add("file-native");
    const wrap = document.createElement("span"); wrap.className = "filepick";
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn btn-ghost btn-sm";
    btn.textContent = inp.multiple ? "اختيار صور" : "اختيار ملف";
    const name = document.createElement("span"); name.className = "hint"; name.textContent = "لم يتم اختيار أي ملف";
    wrap.append(btn, name); inp.after(wrap);
    btn.addEventListener("click", () => inp.click());
    inp.addEventListener("change", () => { const n = inp.files?.length || 0; name.textContent = n === 0 ? "لم يتم اختيار أي ملف" : n === 1 ? inp.files[0].name : `${n} ملفات`; });
  });
}
new MutationObserver(() => enhanceFiles()).observe(document.documentElement, { childList: true, subtree: true });
