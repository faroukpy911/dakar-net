/* ==========================================================================
   Dakar.net Store — واجهة المتجر العامة (قراءة فقط من Supabase عبر RLS).
   - لا بيانات ثابتة: المنتجات والتصنيفات والصور والأسعار كلها من قاعدة البيانات.
   - الزائر يقرأ أعمدة محددة فقط (لا الكمية الدقيقة) — راجع supabase/migrations/005.
   - الطلب في هذه المرحلة عبر واتساب (رسالة جاهزة). السلة ونموذج الطلب في المرحلة 4.
   ========================================================================== */
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js";
import { mediaUrl, loadSiteData } from "./data.js";
import { registerProducts } from "./cart.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dzd = (n) => `${Number(n).toLocaleString("en-US")} دج`;
const ico = (n, c = "") => `<svg class="ico ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

const PCOLS = "id,sku,name,brand,category_id,short_desc,price,discount_enabled,old_price,discount_percent,availability,is_featured,is_new,sort_order,created_at";
const IMG = "dk_product_images(path,sort_order)";
const KEY = "dk-store-v1", CACHE_MS = 60_000, TIMEOUT_MS = 7_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const AV = {
  available: ["متوفر في المخزون", "ok"], limited: ["كمية محدودة", "warn"],
  out_of_stock: ["نفد المخزون", "bad"], unavailable: ["غير متوفر مؤقتاً", "off"],
};
const canBuy = (p) => p.availability === "available" || p.availability === "limited";
const TRUST_ICONS = ["truck", "headphones", "shield-check"];
const DEFAULTS = { subtitle: "كل ما تحتاجه من عالم التقنية في مكان واحد", trust: ["توصيل سريع", "دعم فني", "طلب سهل وآمن"] };

let getWA = () => "";
export const initStore = ({ whatsapp }) => { getWA = whatsapp; };

/* ---------- جلب البيانات ---------- */
async function get(path) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY }, signal: ctl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
let catalog = null, pending = null;
async function loadCatalog(force = false) {
  if (!force && catalog && Date.now() - catalog.t < CACHE_MS) return catalog;
  if (!force) { try { const c = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (c && Date.now() - c.t < CACHE_MS) return (catalog = c); } catch { /* */ } }
  pending ||= (async () => {
    try {
      const [cats, prods] = await Promise.all([
        get("dk_product_categories?select=id,slug,name,group_name,icon,sort_order&order=sort_order.asc"),
        get(`dk_products?select=${PCOLS},${IMG}&order=sort_order.asc,created_at.desc&limit=500`),
      ]);
      catalog = { t: Date.now(), cats, prods };
      try { sessionStorage.setItem(KEY, JSON.stringify(catalog)); } catch { /* */ }
      return catalog;
    } finally { pending = null; }
  })();
  return pending;
}
const storeSettings = async () => { const d = await loadSiteData().catch(() => null); const s = d?.settings?.store || {}; return { subtitle: s.subtitle || DEFAULTS.subtitle, trust: [0, 1, 2].map((i) => s.trust?.[i] || DEFAULTS.trust[i]), banner: s.banner || "" }; };

/* ---------- أدوات العرض ---------- */
const images = (p) => (p.dk_product_images || []).slice().sort((a, b) => a.sort_order - b.sort_order).map((i) => mediaUrl(i.path));
const norm = (s) => String(s || "").toLowerCase().replace(/[ً-ٰٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
function waLink(p) {
  const base = getWA(); if (!base) return "#";
  const msg = `مرحباً Dakar.net، أريد طلب المنتج: ${p.name} (SKU: ${p.sku}) — السعر: ${dzd(p.price)}`;
  return base + (base.includes("?") ? "&" : "?") + "text=" + encodeURIComponent(msg);
}
const priceHtml = (p, big = false) => `<div class="price ${big ? "price--big" : ""}"><span class="now">${dzd(p.price)}</span>${p.discount_percent ? `<s class="old">${dzd(p.old_price)}</s>` : ""}</div>`;
const badges = (p) => `<span class="pc-badges">${p.discount_percent ? `<span class="bdg bdg-sale" dir="ltr">${ico("percent")}<b>-${p.discount_percent}%</b></span>` : ""}${p.is_new ? `<span class="bdg bdg-new">${ico("sparkles")}جديد</span>` : ""}${p.is_featured ? `<span class="bdg bdg-feat">${ico("star")}مميز</span>` : ""}</span>`;
const avPill = (p) => { const [t, k] = AV[p.availability] || AV.unavailable; return `<span class="av av-${k}">${t}</span>`; };

function card(p) {
  const im = images(p)[0], out = !canBuy(p);
  return `<article class="pc ${out ? "is-out" : ""}">
    <a class="pc-img" href="#product/${p.id}" data-product="${p.id}" aria-label="${esc(p.name)}">${im ? `<img src="${esc(im)}" alt="${esc(p.name)}" loading="lazy" decoding="async">` : `<span class="noimg">${ico("image")}</span>`}${badges(p)}</a>
    <div class="pc-body">
      ${p.brand ? `<small class="pc-brand">${esc(p.brand)}</small>` : ""}
      <h3 class="pc-name"><a href="#product/${p.id}" data-product="${p.id}">${esc(p.name)}</a></h3>
      ${p.short_desc ? `<p class="pc-short">${esc(p.short_desc)}</p>` : ""}
      ${priceHtml(p)}${avPill(p)}
      <div class="pc-actions">
        ${canBuy(p) ? `<button class="pc-buy" type="button" data-add="${p.id}">${ico("shopping-cart")}<span>أضف إلى السلة</span></button>` : `<span class="pc-buy is-disabled">${ico("shopping-cart")}<span>غير متوفر</span></span>`}
        <a class="pc-more" href="#product/${p.id}" data-product="${p.id}"><span>التفاصيل</span></a>
      </div>
    </div></article>`;
}
const reg = (list) => registerProducts(list.map((p) => ({ id: p.id, name: p.name, price: p.price, sku: p.sku, img: images(p)[0] || "" })));
const grid = (list) => `<div class="pgrid">${list.map(card).join("")}</div>`;
const emptyBox = (ic, title, text, extra = "") => `<div class="st-empty">${ico(ic)}<h3>${title}</h3><p>${text}</p>${extra}</div>`;
const backBtn = (to, txt) => `<button class="back" type="button" data-goto="${to}">${ico("chevron-left")}<span>${txt}</span></button>`;

/* ======================== صفحة المتجر ======================== */
const st = { cat: "", q: "", more: 24 };
let storeData = null, storeCfg = null;

export async function renderStore() {
  const root = $("#storeRoot");
  if (!storeData) root.innerHTML = '<div class="st-loading" role="status">جارٍ تحميل المتجر…</div>';
  try {
    [storeData, storeCfg] = await Promise.all([loadCatalog(), storeSettings()]);
  } catch (e) {
    console.warn("[store]", e.message);
    if (!storeData) { root.innerHTML = emptyBox("box", "تعذّر تحميل المتجر", "تحقق من اتصالك بالإنترنت ثم أعد المحاولة.", '<button class="pc-buy" type="button" data-retry>إعادة المحاولة</button>'); return; }
  }
  reg(storeData.prods);
  paintStore(root);
}

function paintStore(root) {
  const { cats, prods } = storeData, cfg = storeCfg || { ...DEFAULTS, banner: "" };
  const groups = [...new Set(cats.map((c) => c.group_name || ""))];
  const catBtn = (c) => `<button type="button" class="${st.cat === c.slug ? "is-on" : ""}" data-cat="${esc(c.slug)}">${ico(c.icon || "grid")}<span>${esc(c.name)}</span></button>`;
  const banner = cfg.banner ? `<img class="st-banner" src="${esc(mediaUrl(cfg.banner))}" alt="" decoding="async">` : "";
  root.innerHTML = `
    <header class="st-hero">
      <div class="st-hero-text">
        <h1 id="store-title"><span class="st-cart">${ico("shopping-cart")}</span><span dir="ltr">Dakar<i>.net</i> <b>Store</b></span></h1>
        <p class="st-ribbon">${esc(cfg.subtitle)}</p>
        <ul class="st-trust">${cfg.trust.map((t, i) => `<li>${ico(TRUST_ICONS[i])}<span>${esc(t)}</span></li>`).join("")}</ul>
      </div>
      ${banner}
    </header>
    <form class="st-search" role="search" id="stSearch"><input type="search" id="stQ" placeholder="ابحث عن منتج…" autocomplete="off" aria-label="ابحث عن منتج" value="${esc(st.q)}"><button type="submit" aria-label="بحث">${ico("search")}</button></form>
    <nav class="st-chips" aria-label="التصنيفات"><button type="button" class="${st.cat ? "" : "is-on"}" data-cat="">${ico("grid")}<span>الكل</span></button>${cats.map(catBtn).join("")}</nav>
    <div class="st-layout">
      <aside class="st-side" aria-label="أقسام المتجر"><h2>${ico("flame")}أقسام المتجر</h2>
        <button type="button" class="${st.cat ? "" : "is-on"}" data-cat=""><span>كل المنتجات</span><b>${prods.length}</b></button>
        ${groups.map((g) => `${g ? `<h3>${esc(g)}</h3>` : ""}${cats.filter((c) => (c.group_name || "") === g).map((c) => `<button type="button" class="${st.cat === c.slug ? "is-on" : ""}" data-cat="${esc(c.slug)}"><span>${esc(c.name)}</span><b>${prods.filter((p) => p.category_id === c.id).length}</b></button>`).join("")}`).join("")}
      </aside>
      <div class="st-main" id="stMain" aria-live="polite"></div>
    </div>`;
  paintResults();
}

function paintResults() {
  const { cats, prods } = storeData, main = $("#stMain");
  if (!main) return;
  $$("#storeRoot [data-cat]").forEach((b) => b.classList.toggle("is-on", b.dataset.cat === st.cat));
  if (!prods.length) {
    main.innerHTML = emptyBox("box", "المتجر قيد التجهيز", "ستظهر المنتجات هنا قريباً. للاستفسار تواصل معنا مباشرة.", `<a class="pc-buy" href="${esc(getWA() || "#contact")}" target="_blank" rel="noopener noreferrer">${ico("shopping-cart")}<span>تواصل عبر واتساب</span></a>`);
    return;
  }
  const cat = cats.find((c) => c.slug === st.cat), q = norm(st.q).trim();
  if (cat || q) {
    let list = prods;
    if (cat) list = list.filter((p) => p.category_id === cat.id);
    if (q) list = list.filter((p) => norm([p.name, p.brand, p.sku, p.short_desc].join(" ")).includes(q));
    const shown = list.slice(0, st.more);
    main.innerHTML = `<h2 class="st-h">${cat ? esc(cat.name) : "نتائج البحث"} <small>(${list.length})</small></h2>${list.length ? grid(shown) : emptyBox("search", "لا توجد نتائج", "جرّب كلمة أخرى أو تصنيفاً مختلفاً.")}${list.length > shown.length ? '<button class="st-more" type="button" data-more>عرض المزيد</button>' : ""}`;
    return;
  }
  const sec = (title, ic, list) => list.length ? `<section class="st-sec"><h2 class="st-h">${ico(ic)}${title}</h2>${grid(list.slice(0, 8))}</section>` : "";
  const shown = prods.slice(0, st.more);
  main.innerHTML = sec("العروض والتخفيضات", "percent", prods.filter((p) => p.discount_percent && canBuy(p)))
    + sec("المنتجات المميزة", "star", prods.filter((p) => p.is_featured))
    + sec("وصل حديثاً", "sparkles", prods.filter((p) => p.is_new))
    + `<section class="st-sec"><h2 class="st-h">${ico("box")}جميع المنتجات <small>(${prods.length})</small></h2>${grid(shown)}${prods.length > shown.length ? '<button class="st-more" type="button" data-more>عرض المزيد</button>' : ""}</section>`;
}

/* ======================== صفحة المنتج ======================== */
export async function renderProduct(id) {
  const root = $("#productRoot");
  root.innerHTML = '<div class="st-loading" role="status">جارٍ تحميل المنتج…</div>';
  if (!UUID.test(id || "")) return notFound(root);
  let p, cat, cfg, others = [];
  try {
    const [rows, c, s] = await Promise.all([
      get(`dk_products?id=eq.${id}&select=${PCOLS},description,specs,${IMG}`),
      loadCatalog().catch(() => null), storeSettings(),
    ]);
    p = rows[0]; cfg = s;
    if (p) reg([p]);
    if (c) { cat = c.cats.find((x) => x.id === p?.category_id); others = c.prods.filter((x) => x.category_id === p?.category_id && x.id !== id).slice(0, 10); reg(c.prods); }
  } catch (e) {
    console.warn("[store]", e.message);
    root.innerHTML = emptyBox("box", "تعذّر تحميل المنتج", "تحقق من اتصالك بالإنترنت ثم أعد المحاولة.", `<button class="pc-buy" type="button" data-retry-product="${esc(id)}">إعادة المحاولة</button>`);
    return;
  }
  if (!p) return notFound(root);
  document.title = `${p.name} | Dakar.net Store`;

  const imgs = images(p), specs = Array.isArray(p.specs) ? p.specs : [];
  let idx = 0;
  const buyable = canBuy(p);
  root.innerHTML = `
    <nav class="pd-crumb" aria-label="مسار التنقل"><a href="#home" data-goto="home">الرئيسية</a>${ico("chevron-left", "sep")}<a href="#store" data-goto="store">المتجر</a>${cat ? `${ico("chevron-left", "sep")}<a href="#store" data-store-cat="${esc(cat.slug)}">${esc(cat.name)}</a>` : ""}${ico("chevron-left", "sep")}<span aria-current="page">${esc(p.name)}</span></nav>
    <div class="pd-grid">
      <section class="pd-gallery" aria-label="صور المنتج">
        <div class="pd-main">
          ${imgs.length ? `<button type="button" class="pd-zoom" id="pdZoom" aria-label="تكبير الصورة"><img id="pdImg" src="${esc(imgs[0])}" alt="${esc(p.name)}" decoding="async"></button>` : `<span class="noimg big">${ico("image")}</span>`}
          ${badges(p)}
          ${imgs.length > 1 ? `<button type="button" class="pd-nav pd-prev" data-g="-1" aria-label="السابقة">${ico("chevron-right")}</button><button type="button" class="pd-nav pd-next" data-g="1" aria-label="التالية">${ico("chevron-left")}</button>` : ""}
        </div>
        ${imgs.length > 1 ? `<div class="pd-thumbs" id="pdThumbs">${imgs.map((u, i) => `<button type="button" data-t="${i}" class="${i ? "" : "is-on"}" aria-label="صورة ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      </section>
      <section class="pd-info">
        <h1 id="pd-title">${esc(p.name)}</h1>
        ${p.brand ? `<p class="pd-brand">${esc(p.brand)} · <span dir="ltr">${esc(p.sku)}</span></p>` : `<p class="pd-brand"><span dir="ltr">${esc(p.sku)}</span></p>`}
        ${p.short_desc ? `<p class="pd-short">${esc(p.short_desc)}</p>` : ""}
        ${specs.length ? `<ul class="pd-chips">${specs.slice(0, 3).map((s) => `<li><b>${esc(s.value)}</b><small>${esc(s.label)}</small></li>`).join("")}</ul>` : ""}
        ${p.description ? `<div class="pd-desc">${esc(p.description).replace(/\n/g, "<br>")}</div>` : ""}
      </section>
      <aside class="pd-buy" aria-label="الشراء">
        ${p.discount_percent ? `<span class="pd-ribbon">خصم خاص</span>` : ""}
        ${priceHtml(p, true)}
        ${p.discount_percent ? `<p class="pd-save" dir="ltr">-${p.discount_percent}% · وفّرت ${dzd(p.old_price - p.price)}</p>` : ""}
        ${avPill(p)}
        ${buyable
          ? `<button class="pd-cta" type="button" data-add="${p.id}">${ico("shopping-cart")}<span>أضف إلى السلة</span></button><button class="pd-ask pd-now" type="button" data-add="${p.id}" data-open-after>${ico("zap")}<span>اطلب الآن</span></button><a class="pd-wa" href="${esc(waLink(p))}" target="_blank" rel="noopener noreferrer" data-buy>${ico("phone")}<span>اطلب عبر واتساب</span></a>`
          : `<button class="pd-cta is-disabled" type="button" disabled>${ico("shopping-cart")}<span>غير متوفر حالياً</span></button><p class="pd-hint">هذا المنتج غير متوفر الآن. تواصل معنا لمعرفة موعد توفره.</p>`}
        <a class="pd-ask" href="#contact" data-goto="contact">${ico("headphones")}<span>اسأل عن المنتج</span></a>
      </aside>
    </div>
    ${specs.length ? `<section class="pd-specs"><h2>${ico("check")}المواصفات التقنية</h2><dl>${specs.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join("")}</dl></section>` : ""}
    <ul class="pd-trust">${cfg.trust.map((t, i) => `<li>${ico(TRUST_ICONS[i])}<span>${esc(t)}</span></li>`).join("")}</ul>
    ${others.length ? `<section class="pd-similar"><h2>${ico("star")}منتجات مشابهة</h2><div class="pgrid pgrid--row">${others.map(card).join("")}</div></section>` : ""}
    <div class="pd-back">${backBtn("store", "العودة إلى المتجر")}</div>`;

  const setImg = (i) => {
    idx = (i + imgs.length) % imgs.length;
    $("#pdImg", root).src = imgs[idx];
    $$("#pdThumbs button", root).forEach((b, k) => b.classList.toggle("is-on", k === idx));
  };
  root.onclick = (e) => {
    const g = e.target.closest("[data-g]"); if (g) return setImg(idx + +g.dataset.g);
    const t = e.target.closest("[data-t]"); if (t) return setImg(+t.dataset.t);
    if (e.target.closest("#pdZoom")) openLightbox(imgs, idx, setImg);
  };
}
const notFound = (root) => { root.innerHTML = emptyBox("box", "المنتج غير موجود", "قد يكون المنتج أُزيل أو لم يعد متاحاً.", backBtn("store", "العودة إلى المتجر")); document.title = "المنتج غير موجود | Dakar.net"; };

/* ---------- تكبير الصور ---------- */
function openLightbox(imgs, start, onChange) {
  let i = start;
  const el = document.createElement("div");
  el.className = "lb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "عرض الصورة");
  el.innerHTML = `<button class="lb-x" type="button" aria-label="إغلاق">${ico("x")}</button>${imgs.length > 1 ? `<button class="lb-n lb-p" type="button" data-d="-1" aria-label="السابقة">${ico("chevron-right")}</button><button class="lb-n lb-nx" type="button" data-d="1" aria-label="التالية">${ico("chevron-left")}</button>` : ""}<img alt="">`;
  const img = $("img", el), show = () => { img.src = imgs[i]; };
  const go = (d) => { i = (i + d + imgs.length) % imgs.length; show(); onChange?.(i); };
  const close = () => { document.removeEventListener("keydown", key); el.remove(); document.body.style.overflow = ""; };
  const key = (e) => { if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") go(1); else if (e.key === "ArrowRight") go(-1); };
  el.addEventListener("click", (e) => { const d = e.target.closest("[data-d]"); if (d) return go(+d.dataset.d); if (e.target === el || e.target.closest(".lb-x")) close(); });
  document.addEventListener("keydown", key); document.body.style.overflow = "hidden";
  document.body.append(el); show(); $(".lb-x", el).focus();
}

/* ---------- أحداث عامة للمتجر ---------- */
document.addEventListener("click", (e) => {
  const c = e.target.closest("#storeRoot [data-cat]");
  if (c) { st.cat = c.dataset.cat; st.more = 24; paintResults(); return; }
  if (e.target.closest("#storeRoot [data-more]")) { st.more += 24; paintResults(); return; }
  if (e.target.closest("[data-retry]")) { renderStore(); return; }
  const rp = e.target.closest("[data-retry-product]"); if (rp) { renderProduct(rp.dataset.retryProduct); return; }
  const sc = e.target.closest("[data-store-cat]");
  if (sc) { e.preventDefault(); st.cat = sc.dataset.storeCat; st.q = ""; st.more = 24; location.hash = "store"; }
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "stQ") return;
  clearTimeout(document.__stT);
  document.__stT = setTimeout(() => { st.q = e.target.value; st.more = 24; paintResults(); }, 200);
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "stSearch") return;
  e.preventDefault(); st.q = $("#stQ").value; st.more = 24; paintResults();
});
