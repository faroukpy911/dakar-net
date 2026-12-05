/* ==========================================================================
   Dakar.net — صفحة «التصميم والتطوير» + تفاصيل المشروع.
   كل المحتوى من Supabase (خدمات، مشاريع، نصوص الـ Hero). طلبات العملاء تُرسل عبر
   الدالة dk_submit_project_request فقط — الزائر لا يقرأ أي طلب (RLS).
   ========================================================================== */
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js";
import { mediaUrl, loadSiteData } from "./data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ico = (n, c = "") => `<svg class="ico ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const KEY = "dk-dev-v1", CACHE_MS = 60_000, TIMEOUT_MS = 7_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_ICON = /^[a-z0-9-]{2,30}$/;
const BUDGETS = ["أقل من 50,000 دج", "50,000 – 150,000 دج", "150,000 – 400,000 دج", "أكثر من 400,000 دج", "لم أحدد بعد"];
const D = { hero_title: "التصميم والتطوير", hero_accent: "نحوّل أفكارك إلى واقع رقمي", hero_text: "نصمم ونطوّر مواقع وتطبيقات وبرامج وتصاميم احترافية تناسب نشاطك.",
  cta_text: "اطلب مشروعك الآن", services_title: "خدماتنا", projects_title: "أعمالنا ومشاريعنا", form_title: "اطلب مشروعك", form_note: "سنتواصل معك في أقرب وقت." };

let links = { whatsapp: "", telegram: "", email: "" };
export const initDev = (l) => { links = { ...links, ...l }; };

async function get(path) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY }, signal: ctl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
let cache = null, pending = null;
async function load(force = false) {
  if (!force && cache && Date.now() - cache.t < CACHE_MS) return cache;
  if (!force) { try { const c = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (c && Date.now() - c.t < CACHE_MS) return (cache = c); } catch { /* */ } }
  pending ||= (async () => {
    try {
      const [services, projects] = await Promise.all([
        get("dk_dev_services?select=id,title,description,icon,image,sort_order&order=sort_order.asc"),
        get("dk_projects?select=id,title,summary,category,cover,show_home,sort_order&order=sort_order.asc,created_at.desc&limit=200"),
      ]);
      cache = { t: Date.now(), services, projects };
      try { sessionStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* */ }
      return cache;
    } finally { pending = null; }
  })();
  return pending;
}
const cfg = async () => { const d = await loadSiteData().catch(() => null); const s = d?.settings?.devpage || {}; const o = {}; for (const k in D) o[k] = (s[k] || "").trim() || D[k]; o.hero_image = s.hero_image === undefined ? "assets/images/dev/hero.webp" : s.hero_image || ""; return o; };
const norm = (s) => String(s || "").toLowerCase().replace(/[ً-ٰٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const withText = (u, t) => (u ? u + (u.includes("?") ? "&" : "?") + "text=" + encodeURIComponent(t) : "#");

/* ======================== الصفحة ======================== */
let data = null, conf = null, showAll = false, q = "";

export async function renderDev() {
  const root = $("#devRoot");
  if (!data) root.innerHTML = '<div class="dv-loading" role="status">جارٍ التحميل…</div>';
  try { [data, conf] = await Promise.all([load(), cfg()]); }
  catch (e) {
    console.warn("[dev]", e.message);
    if (!data) { root.innerHTML = `<div class="dv-empty">تعذّر تحميل الصفحة. تحقق من اتصالك ثم <button class="dv-more" type="button" data-dv-retry>أعد المحاولة</button></div>`; return; }
  }
  paint(root);
}

const svcCard = (s) => s.image
  ? `<article class="dv-svc has-img"><img src="${esc(mediaUrl(s.image))}" alt="${esc(s.title)}" loading="lazy" decoding="async"><h3 class="sr">${esc(s.title)}</h3>${s.description ? `<p>${esc(s.description)}</p>` : ""}</article>`
  : `<article class="dv-svc"><span class="si">${ico(SAFE_ICON.test(s.icon) ? s.icon : "code-xml")}</span><h3>${esc(s.title)}</h3>${s.description ? `<p>${esc(s.description)}</p>` : ""}</article>`;
const projCard = (p) => `<a class="dv-proj" href="#project/${p.id}" data-project="${p.id}"><span class="pi">${p.cover ? `<img src="${esc(mediaUrl(p.cover))}" alt="${esc(p.title)}" loading="lazy" decoding="async">` : ico("image")}</span>
  <span class="pb">${p.category ? `<span class="dv-tag">${esc(p.category)}</span>` : ""}<h3>${esc(p.title)}</h3>${p.summary ? `<p>${esc(p.summary)}</p>` : ""}</span></a>`;

function projectsHtml() {
  const all = data.projects, nq = norm(q);
  let list = nq ? all.filter((p) => norm(p.title + " " + (p.summary || "") + " " + (p.category || "")).includes(nq)) : all;
  const feat = list.filter((p) => p.show_home);
  const base = nq || showAll || !feat.length ? list : feat;
  const more = !nq && !showAll && feat.length && list.length > feat.length;
  if (!all.length) return `<div class="dv-empty">${ico("briefcase")}<p>سيتم عرض أعمالنا هنا قريباً.</p></div>`;
  if (!base.length) return `<div class="dv-empty"><p>لا توجد نتائج مطابقة.</p></div>`;
  return `<div class="dv-projs">${base.map(projCard).join("")}</div>${more ? `<button class="dv-more" type="button" data-dv-all>عرض كل المشاريع (${list.length})</button>` : ""}`;
}
function servicesHtml() {
  const nq = norm(q), list = nq ? data.services.filter((s) => norm(s.title + " " + (s.description || "")).includes(nq)) : data.services;
  return list.length ? `<div class="dv-svcs">${list.map(svcCard).join("")}</div>` : `<div class="dv-empty"><p>${nq ? "لا توجد خدمات مطابقة." : "سيتم عرض خدماتنا هنا قريباً."}</p></div>`;
}

function paint(root) {
  const c = conf, types = [...data.services.map((s) => s.title), "أخرى"];
  const wa = withText(links.whatsapp, "مرحباً Dakar.net، أريد الاستفسار عن مشروع تصميم/تطوير."), tg = links.telegram || "#", em = links.email ? "mailto:" + links.email : "#";
  root.innerHTML = `
  <header class="dv-hero r"><div class="dv-hero-text"><h1 id="dv-title">${esc(c.hero_title)}<b>${esc(c.hero_accent)}</b></h1><p>${esc(c.hero_text)}</p>
      <button class="dv-cta" type="button" data-dv-cta>${esc(c.cta_text)}${ico("chevron-left")}</button></div>
    <div class="dv-hero-art">${c.hero_image ? `<img src="${esc(mediaUrl(c.hero_image))}" alt="" decoding="async">` : `<span class="art-ico">${ico("code-xml")}</span>`}</div></header>

  <section class="dv-sec r" aria-label="${esc(c.services_title)}"><div class="dv-head"><h2>${esc(c.services_title)}</h2>
      <label class="dv-search"><input type="search" id="dvQ" value="${esc(q)}" placeholder="ابحث عن خدماتنا" aria-label="ابحث عن خدماتنا">${ico("search")}</label></div>
    <div id="dvSvcs">${servicesHtml()}</div></section>

  <section class="dv-sec r" aria-label="${esc(c.projects_title)}"><div class="dv-head"><h2>${esc(c.projects_title)}</h2></div><div id="dvProjs">${projectsHtml()}</div></section>

  <section class="dv-sec r" id="dvForm" aria-label="${esc(c.form_title)}"><div class="dv-head"><h2>${esc(c.form_title)}</h2></div>
    <div class="dv-formwrap"><div class="dv-card" id="dvFormBox"><form class="dv-form" id="dvF" novalidate>
      <div class="row2"><label>الاسم واللقب *<input name="name" maxlength="80" autocomplete="name" required></label>
        <label>رقم الهاتف *<input name="phone" type="tel" inputmode="tel" dir="ltr" maxlength="20" placeholder="0555 12 34 56" autocomplete="tel" required></label></div>
      <div class="row2"><label>البريد الإلكتروني (اختياري)<input name="email" type="email" dir="ltr" maxlength="120" autocomplete="email"></label>
        <label>نوع المشروع *<select name="type" required><option value="">اختر…</option>${types.map((t) => `<option>${esc(t)}</option>`).join("")}</select></label></div>
      <label>الميزانية التقريبية (اختياري)<select name="budget"><option value="">—</option>${BUDGETS.map((b) => `<option>${esc(b)}</option>`).join("")}</select></label>
      <label>تفاصيل المشروع *<textarea name="details" maxlength="2000" required placeholder="اشرح فكرتك وما تحتاجه…"></textarea></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="dv-err" role="alert" id="dvErr"></p>
      <button class="dv-cta" type="submit">إرسال الطلب${ico("send")}</button>
      <small style="color:#b9ccf5">${esc(c.form_note)}</small></form></div>
    <aside class="dv-card dv-direct"><h3>تواصل مباشر</h3>
      <a class="wa" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">${ico("phone")}<span>واتساب</span></a>
      <a class="tg" href="${esc(tg)}" target="_blank" rel="noopener noreferrer">${ico("send")}<span>تيليجرام</span></a>
      <a href="${esc(em)}">${ico("mail")}<span>البريد الإلكتروني</span></a></aside></div></section>`;
}

/* ---------- إرسال الطلب ---------- */
let sending = false;
async function submit(form) {
  if (sending) return;
  const err = $("#dvErr"), f = form.elements, btn = $("button[type=submit]", form);
  err.textContent = "";
  const v = { p_name: f.name.value.trim(), p_phone: f.phone.value.trim(), p_email: f.email.value.trim(), p_type: f.type.value, p_budget: f.budget.value, p_details: f.details.value.trim(), p_hp: f.website.value };
  if (v.p_name.length < 3) return (err.textContent = "اكتب الاسم واللقب"), f.name.focus();
  if (!/^(\+|00)?[0-9\s().-]{9,18}$/.test(v.p_phone)) return (err.textContent = "رقم الهاتف غير صالح (مثال: 0555123456)"), f.phone.focus();
  if (v.p_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.p_email)) return (err.textContent = "البريد الإلكتروني غير صالح"), f.email.focus();
  if (!v.p_type) return (err.textContent = "اختر نوع المشروع"), f.type.focus();
  if (v.p_details.length < 10) return (err.textContent = "اكتب تفاصيل المشروع (10 أحرف على الأقل)"), f.details.focus();
  sending = true; btn.disabled = true;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/dk_submit_project_request`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(v) });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(typeof j?.message === "string" && /[؀-ۿ]/.test(j.message) ? j.message : "تعذّر إرسال الطلب، حاول لاحقاً أو تواصل عبر واتساب");
    const ref = String(j || "");
    $("#dvFormBox").innerHTML = `<div class="dv-ok">${ico("circle-check")}<h3>تم استلام طلبك بنجاح</h3>${ref && ref !== "DK-OK" ? `<span>رقم الطلب</span><b class="ref">${esc(ref)}</b>` : ""}<p>سنتواصل معك قريباً على رقمك. يمكنك أيضاً مراسلتنا مباشرة عبر واتساب.</p></div>`;
  } catch (e) { err.textContent = e.message || "حدث خطأ"; btn.disabled = false; }
  finally { sending = false; }
}

/* ======================== تفاصيل المشروع ======================== */
export async function renderProject(id) {
  const root = $("#projectRoot");
  const back = `<button class="dv-back" type="button" data-goto="dev">${ico("chevron-right")}<span>رجوع إلى التصميم والتطوير</span></button>`;
  if (!UUID.test(id || "")) { root.innerHTML = back + '<div class="dv-empty">المشروع غير موجود.</div>'; return; }
  root.innerHTML = back + '<div class="dv-loading" role="status">جارٍ التحميل…</div>';
  try {
    const rows = await get(`dk_projects?select=*&id=eq.${id}&limit=1`);
    const p = rows[0];
    if (!p) { root.innerHTML = back + '<div class="dv-empty">المشروع غير موجود أو غير منشور.</div>'; return; }
    const imgs = [p.cover, ...(p.gallery || [])].filter(Boolean).map(mediaUrl);
    const wa = withText(links.whatsapp, `مرحباً Dakar.net، أريد مشروعاً مشابهاً لـ «${p.title}».`);
    document.title = `${p.title} | Dakar.net`;
    root.innerHTML = back + `<div class="dv-pd"><div>${imgs.length ? `<img class="main-img" id="pdMain" src="${esc(imgs[0])}" alt="${esc(p.title)}">` : '<div class="main-img" style="display:grid;place-items:center">' + ico("image") + "</div>"}
      ${imgs.length > 1 ? `<div class="dv-thumbs">${imgs.map((u, i) => `<button type="button" class="${i ? "" : "on"}" data-img="${esc(u)}" aria-label="صورة ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}</div>
      <div>${p.category ? `<span class="dv-tag">${esc(p.category)}</span>` : ""}<h1>${esc(p.title)}</h1>
      ${p.summary ? `<p class="desc">${esc(p.summary)}</p>` : ""}${p.description ? `<p class="desc">${esc(p.description)}</p>` : ""}
      ${p.technologies?.length ? `<div class="dv-techs">${p.technologies.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
      <div class="acts">${p.url && /^https?:\/\//i.test(p.url) ? `<a class="dv-cta" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">زيارة المشروع${ico("external-link")}</a>` : ""}
        <a class="dv-more" href="${esc(wa)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center">اطلب مشروعاً مشابهاً</a></div></div></div>`;
  } catch (e) { console.warn("[project]", e.message); root.innerHTML = back + '<div class="dv-empty">تعذّر تحميل المشروع. تحقق من اتصالك.</div>'; }
}

/* ======================== الأحداث ======================== */
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-dv-cta]")) { const f = $("#dvForm"); f?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); setTimeout(() => $("#dvF [name=name]")?.focus({ preventScroll: true }), 500); }
  if (e.target.closest("[data-dv-all]")) { showAll = true; $("#dvProjs").innerHTML = projectsHtml(); }
  if (e.target.closest("[data-dv-retry]")) renderDev();
  const t = e.target.closest("#pdMain"), th = e.target.closest("[data-img]");
  if (th) { $("#pdMain").src = th.dataset.img; $$(".dv-thumbs button").forEach((b) => b.classList.toggle("on", b === th)); }
  if (t) window.open(t.src, "_blank", "noopener");
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "dvQ") return;
  q = e.target.value; $("#dvSvcs").innerHTML = servicesHtml(); $("#dvProjs").innerHTML = projectsHtml();
});
document.addEventListener("submit", (e) => { if (e.target.id === "dvF") { e.preventDefault(); submit(e.target); } });
