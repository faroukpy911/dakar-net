import { SITE_CONFIG } from "./config.js";
import { SERVICES } from "./services.js";
import { GAMES } from "./games.js";
import { initAds, renderAdPage } from "./ads.js";
import { startAnalytics, trackView } from "./analytics.js";
import { initStore, renderStore, renderProduct } from "./store.js";
import { initCart } from "./cart.js";
import { initDev, renderDev, renderProject } from "./dev.js";
import { mediaUrl } from "./data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const { contact, brand } = SITE_CONFIG;

/* ---------------------------------------------------------------
   1) ربط روابط التواصل بملف config.js
   --------------------------------------------------------------- */
const digits = (v) => String(v).replace(/[^\d+]/g, "");

function withText(url, text) {
  if (!text) return url;
  return url + (url.includes("?") ? "&" : "?") + "text=" + encodeURIComponent(text);
}

const LINKS = {
  whatsapp: contact.whatsapp,
  telegram: contact.telegram,
  gmail: "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(contact.email),
  email: "mailto:" + contact.email,
  phone: "tel:" + digits(contact.phone),
  facebook: (SITE_CONFIG.social || {}).facebook || "",
};
initStore({ whatsapp: () => LINKS.whatsapp });
initCart({ whatsapp: () => LINKS.whatsapp });
initDev({ whatsapp: LINKS.whatsapp, telegram: LINKS.telegram, email: contact.email });

function applyConfig() {
  $$("[data-link]").forEach((a) => {
    const href = LINKS[a.dataset.link];
    if (href) a.setAttribute("href", href);
    if (a.dataset.link === "facebook") a.hidden = !href;   // يظهر فقط عند وجود رابط الصفحة
  });
  $$("[data-text]").forEach((el) => {
    const v = contact[el.dataset.text];
    if (v) el.textContent = v;
  });
  $$('[data-brand="slogan"]').forEach((el) => (el.textContent = brand.slogan));
}
applyConfig();

/* ---------------------------------------------------------------
   2) الوضع الليلي / النهاري
   --------------------------------------------------------------- */
const root = document.documentElement;
function setTheme(t) {
  root.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = t === "dark" ? "#050c24" : "#06164a";
  $("#themeBtn")?.setAttribute("aria-pressed", String(t === "dark"));
}
let saved = null;
try { saved = localStorage.getItem("dakar-theme"); } catch (_) {}
setTheme(saved === "dark" ? "dark" : "light");
$("#themeBtn").addEventListener("click", () => {
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  setTheme(next);
  try { localStorage.setItem("dakar-theme", next); } catch (_) {}
});

/* ---------------------------------------------------------------
   3) التنقل بين الصفحات الداخلية (بدون إعادة تحميل) مع انتقال ناعم
      الصفحات: home • contact • games • pubg • freefire
   --------------------------------------------------------------- */
const views = Object.fromEntries($$("[data-view]").map((v) => [v.dataset.view, v]));
const TITLES = {
  home: "Dakar.net | طباعة • برمجة • أمن سيبراني • شحن ألعاب",
  contact: "اتصل بنا | Dakar.net",
  games: "شحن الألعاب | Dakar.net",
  pubg: "شحن شدات PUBG Mobile | Dakar.net",
  freefire: "شحن جواهر Free Fire | Dakar.net",
  register: "التسجيلات الإلكترونية | Dakar.net",
  ad: "تفاصيل الإعلان | Dakar.net",
  store: "متجر Dakar.net | حواسيب وقطع وشاشات وملحقات",
  product: "المنتج | Dakar.net Store",
  dev: "التصميم والتطوير | Dakar.net — مواقع وتطبيقات وبرامج وتصميم",
  project: "مشروع | Dakar.net",
};
/* يدعم أيضاً #ad/<id> لصفحة تفاصيل الإعلان */
const routeFromHash = () => {
  let h = location.hash.slice(1);
  try { h = decodeURIComponent(h); } catch (_) {}
  if (h.startsWith("ad/")) return { name: "ad", param: h.slice(3) };
  if (h.startsWith("product/")) return { name: "product", param: h.slice(8) };
  if (h.startsWith("project/")) return { name: "project", param: h.slice(8) };
  return { name: views[h] ? h : "home" };
};
let current = "home";
let busy = false;

function replayReveal(view) {
  $$(".r", view).forEach((el) => {
    el.classList.remove("r");
    void el.offsetWidth;
    el.classList.add("r");
  });
}

function setActiveTab(name) {
  const tab = name === "contact" ? "contact" : name === "dev" || name === "project" ? "dev" : name === "store" || name === "product" ? "store" : "home";
  $$(".tab").forEach((t) => {
    const on = t.dataset.tab === tab;
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", String(on));
  });
}

function show(name, { push = true, hash = name, param } = {}) {
  if (!views[name]) return;
  if (name === "ad") renderAdPage(param);
  if (name === "product") renderProduct(param);
  if (name === "store") renderStore();
  if (name === "dev") renderDev();
  if (name === "project") renderProject(param);
  if (name === current || busy) return;
  const from = views[current];
  const to = views[name];
  busy = true;

  setActiveTab(name);
  document.body.dataset.view = name;
  if (push && location.hash !== "#" + hash) history.pushState(null, "", "#" + hash);
  document.title = TITLES[name] || TITLES.home;

  const finish = () => {
    from.hidden = true;
    from.classList.remove("is-active", "is-leaving");
    to.hidden = false;
    to.classList.add("is-active");
    replayReveal(to);
    window.scrollTo(0, 0);
    current = name;
    busy = false;
    trackView(name, param);
  };

  if (reduceMotion) return finish();
  from.classList.add("is-leaving");
  setTimeout(finish, 260);
}

document.addEventListener("click", (e) => {
  const ad = e.target.closest("[data-ad]");
  if (ad) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const id = ad.dataset.ad;
    return show("ad", { hash: "ad/" + encodeURIComponent(id), param: id });
  }
  const pr = e.target.closest("[data-product]");
  if (pr) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const id = pr.dataset.product;
    return show("product", { hash: "product/" + encodeURIComponent(id), param: id });
  }
  const pj = e.target.closest("[data-project]");
  if (pj) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const id = pj.dataset.project;
    return show("project", { hash: "project/" + encodeURIComponent(id), param: id });
  }
  const t = e.target.closest("[data-tab], [data-goto]");
  if (!t) return;
  e.preventDefault();
  show(t.dataset.tab || t.dataset.goto);
});
window.addEventListener("popstate", () => { const r = routeFromHash(); show(r.name, { push: false, param: r.param }); });

(function initRoute() {
  const { name: start, param } = routeFromHash();
  document.body.dataset.view = start;
  if (start === "ad") renderAdPage(param);
  if (start === "product") renderProduct(param);
  if (start === "store") renderStore();
  if (start === "dev") renderDev();
  if (start === "project") renderProject(param);
  if (start === "home") return;
  views.home.hidden = true;
  views.home.classList.remove("is-active");
  views[start].hidden = false;
  views[start].classList.add("is-active");
  current = start;
  setActiveTab(start);
  document.title = TITLES[start];
})();

/* ---------------------------------------------------------------
   4) نافذة تفاصيل الخدمة (Modal)
   --------------------------------------------------------------- */
const modal = $("#modal");
const box = $(".modal-box", modal);
let lastFocus = null;

function openModal(id) {
  const s = SERVICES[id];
  if (!s) return;
  lastFocus = document.activeElement;

  $("#m-title").textContent = s.title;
  $("#m-sub").textContent = s.sub;
  $("#m-intro").textContent = s.intro;
  const icon = $("#m-icon");
  icon.className = "card-icon c-" + s.color;
  icon.innerHTML = `<svg class="ico"><use href="#i-${s.icon}"/></svg>`;
  const img = $("#m-img");
  img.src = s.img;
  img.hidden = !s.img;
  const list = $("#m-list");
  list.innerHTML = "";
  s.items.forEach((t) => {
    const li = document.createElement("li");
    li.innerHTML = `<svg class="ico"><use href="#i-check"/></svg>`;
    li.append(document.createTextNode(t));
    list.append(li);
  });
  $("#m-wa").href = withText(contact.whatsapp, (SITE_CONFIG.whatsappMessage || "") + (SITE_CONFIG.whatsappMessage ? s.title : ""));

  modal.hidden = false;
  document.body.classList.add("modal-open");
  requestAnimationFrame(() => {
    modal.classList.add("is-open");
    box.focus({ preventScroll: true });
  });
}

function closeModal() {
  if (modal.hidden) return;
  modal.classList.remove("is-open");
  document.body.classList.remove("modal-open");
  setTimeout(() => {
    modal.hidden = true;
    lastFocus?.focus?.({ preventScroll: true });
  }, reduceMotion ? 0 : 220);
}

$$("[data-service]").forEach((c) => c.addEventListener("click", () => openModal(c.dataset.service)));
modal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });
document.addEventListener("keydown", (e) => {
  if (modal.hidden) return;
  if (e.key === "Escape") return closeModal();
  if (e.key === "Tab") {
    const f = $$("a[href], button", box).filter((el) => !el.hidden && el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* ---------------------------------------------------------------
   5) تأثير الإضاءة الزرقاء الذي يتبع المؤشر على البطاقات
   --------------------------------------------------------------- */
if (!reduceMotion && matchMedia("(hover: hover)").matches) {
  $$(".card, .ccard").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", e.clientX - r.left + "px");
      c.style.setProperty("--my", e.clientY - r.top + "px");
    });
  });
  // حركة خفيفة للصورة الرئيسية مع المؤشر
  const art = $(".hero-art");
  const hero = $(".hero");
  if (art && hero) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      art.style.setProperty("--px", (x * -14).toFixed(1) + "px");
      art.style.setProperty("--py", (y * -10).toFixed(1) + "px");
    });
  }
}

/* ---------------------------------------------------------------
   6) صفحات شحن الألعاب: عرض الباقات، التحديد، وتجهيز طلب واتساب
      (لا يوجد دفع ولا شحن حقيقي هنا؛ فقط تجهيز رسالة الطلب)
   --------------------------------------------------------------- */
const ICON_BOX = { uc: "s-uc", gem: "s-gem" };

function setupGame(id) {
  const game = GAMES[id];
  const grid = $(`.packs[data-game="${id}"]`);
  const panel = $(`[data-panel="${id}"]`);
  if (!game || !grid || !panel) return;
  const out = $("[data-sel]", panel);
  const cta = $("[data-start]", panel);
  const hint = $("[data-hint]", panel);
  const view = grid.closest(".view");
  let selected = null;

  const rows = Math.ceil(game.packs.length / 2);
  grid.style.setProperty("--rows", rows);

  game.packs.forEach(([qty, price], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pack";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", "false");
    b.dataset.index = i;
    b.style.setProperty("--d", i * 45 + "ms");
    b.innerHTML =
      `<svg class="pack-ico ${game.icon}"><use href="#${ICON_BOX[game.icon]}"/></svg>` +
      `<span class="pack-qty"></span>` +
      `<span class="pack-price"><b></b> ${game.currency}</span>` +
      `<svg class="pack-tick ico"><use href="#i-check"/></svg>`;
    $(".pack-qty", b).textContent = game.unitLabel(qty);
    $(".pack-price b", b).textContent = price;
    grid.append(b);
  });

  function choose(i) {
    selected = i;
    $$(".pack", grid).forEach((b, k) => {
      const on = k === i;
      b.classList.toggle("is-selected", on);
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on || (i === null && k === 0) ? 0 : -1;
    });
    const [qty, price] = game.packs[i];
    const label = game.unitLabel(qty);
    out.textContent = `${label} — ${price} ${game.currency}`;
    panel.classList.add("has-sel");
    hint.textContent = "سيتم فتح واتساب برسالة جاهزة لإتمام طلبك.";
    hint.classList.remove("is-warn");
    const msg = `مرحباً Dakar.net، أريد شحن ${game.name}: باقة ${label} بسعر ${price} ${game.currency}.`;
    cta.href = withText(contact.whatsapp, msg);
  }

  grid.addEventListener("click", (e) => {
    const b = e.target.closest(".pack");
    if (b) choose(+b.dataset.index);
  });
  grid.addEventListener("keydown", (e) => {
    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const n = game.packs.length;
    const cur = selected ?? 0;
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const next = (cur + step + n) % n;
    choose(next);
    $$(".pack", grid)[next].focus();
  });
  $$(".pack", grid)[0].tabIndex = 0;
  $$(".pack", grid).slice(1).forEach((b) => (b.tabIndex = -1));

  cta.addEventListener("click", (e) => {
    if (selected !== null) return;           // الرابط يعمل بشكل طبيعي
    e.preventDefault();
    hint.textContent = "اختر باقة أولاً قبل المتابعة.";
    hint.classList.add("is-warn");
    grid.classList.remove("shake");
    void grid.offsetWidth;
    grid.classList.add("shake");
  });
  view.dataset.ready = "1";
}
Object.keys(GAMES).forEach(setupGame);
initAds().then(applyLive);

/* تحميل مسبق لصور الألعاب أثناء خمول المتصفح حتى تظهر فوراً عند فتح الصفحات */
(function preload() {
  const go = () => $$(".view-game img[loading=lazy]").forEach((i) => { const im = new Image(); im.src = i.currentSrc || i.src; });
  (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(go);
})();

/* أيقونات التواصل الاجتماعي في التذييل (تظهر فقط الروابط المكتوبة في config.js) */
function renderSocials() {
  const ul = $("#socials");
  if (!ul) return;
  ul.innerHTML = "";
  const names = { facebook: "Facebook", youtube: "YouTube", tiktok: "TikTok", discord: "Discord" };
  Object.entries(SITE_CONFIG.social || {}).forEach(([k, url]) => {
    if (!url || !names[k]) return;
    const li = document.createElement("li");
    li.innerHTML = `<a target="_blank" rel="noopener noreferrer" aria-label="${names[k]}"><svg class="ico"><use href="#b-${k}"/></svg></a>`;
    $("a", li).href = url;
    ul.append(li);
  });
  ul.hidden = !ul.children.length;
}
renderSocials();

$("#year").textContent = new Date().getFullYear();

/* ---------------------------------------------------------------
   بيانات حيّة من Supabase (الإعدادات + الخدمات). عند أي فشل يبقى الموقع كما هو.
   --------------------------------------------------------------- */
function applyServices(rows) {
  if (!rows?.length) return;
  const present = new Set(rows.map((r) => r.key));
  const holder = $(".cards");
  const cardFor = (k) => (k === "games" || k === "register" || k === "store" ? $(`.cards [data-goto="${k}"]`) : $(`.cards [data-service="${k}"]`));
  ["mobile", "store", "print", "cyber", "games", "register"].forEach((k) => { const c = cardFor(k); if (c && !present.has(k)) c.style.display = "none"; });
  rows.forEach((r) => {
    let card = cardFor(r.key);
    if (!card) {   // خدمة جديدة أضافها المشرف: نستنسخ شكل البطاقة
      const tpl = $('.cards [data-service="mobile"]');
      if (!tpl) return;
      card = tpl.cloneNode(true);
      card.dataset.service = r.key;
      card.classList.remove("r");
      holder.append(card);
    }
    card.style.display = "";
    card.style.order = r.sort_order;
    if (r.title) $("strong", card).textContent = r.title;
    if (r.card_text || r.description) $("small", card).textContent = r.card_text || r.description;
    if (r.image) { const im = $(".card-img img", card); if (im) im.src = mediaUrl(r.image); }
    if (r.color) card.className = card.className.replace(/\bc-\w+/, "c-" + r.color);
    const use = $(".card-icon use", card);
    if (use && r.icon && document.getElementById("i-" + r.icon)) use.setAttribute("href", "#i-" + r.icon);
    if (SERVICES[r.key] || card.dataset.service) {
      SERVICES[r.key] = { ...(SERVICES[r.key] || {}), icon: r.icon || SERVICES[r.key]?.icon || "file-text", color: r.color || SERVICES[r.key]?.color || "blue",
        title: r.title, sub: r.subtitle || "", img: r.image ? mediaUrl(r.image) : SERVICES[r.key]?.img || "", intro: r.description || "", items: r.items || [] };
    }
  });
}

function applyLive(d) {
  if (d) {
    const site = d.settings.site;
    if (site) {
      ["whatsapp", "telegram", "email", "phone"].forEach((k) => { if (site[k]) contact[k] = site[k]; });
      LINKS.whatsapp = contact.whatsapp; LINKS.telegram = contact.telegram;
      LINKS.gmail = "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(contact.email);
      LINKS.email = "mailto:" + contact.email; LINKS.phone = "tel:" + digits(contact.phone);
      if (site.slogan) brand.slogan = site.slogan;
      applyConfig();
    }
    const soc = d.settings.social;
    if (soc) { SITE_CONFIG.social = { ...SITE_CONFIG.social, ...Object.fromEntries(Object.entries(soc).filter(([, v]) => v)) }; LINKS.facebook = SITE_CONFIG.social.facebook || ""; applyConfig(); renderSocials(); }
    const seo = d.settings.seo;
    if (seo?.description) $('meta[name="description"]')?.setAttribute("content", seo.description);
    applyServices(d.services);
  }
  const r = routeFromHash();
  startAnalytics(d?.settings, r.name === "home" && current !== "home" ? current : current, r.param);
}
