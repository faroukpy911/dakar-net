import { SITE_CONFIG } from "./config.js";
import { SERVICES } from "./services.js";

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
};

function applyConfig() {
  $$("[data-link]").forEach((a) => {
    const href = LINKS[a.dataset.link];
    if (href) a.setAttribute("href", href);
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
   3) التبويبات (الرئيسية / اتصل بنا) مع انتقال ناعم
   --------------------------------------------------------------- */
const views = { home: $("#view-home"), contact: $("#view-contact") };
let current = "home";
let busy = false;

function replayReveal(view) {
  $$(".r", view).forEach((el) => {
    el.classList.remove("r");
    void el.offsetWidth;
    el.classList.add("r");
  });
}

function show(name, { push = true } = {}) {
  if (!views[name] || name === current || busy) return;
  const from = views[current];
  const to = views[name];
  busy = true;

  $$(".tab").forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", String(on));
  });
  document.body.dataset.view = name;
  if (push && location.hash !== "#" + name) history.pushState(null, "", "#" + name);
  document.title = name === "contact"
    ? "اتصل بنا | Dakar.net"
    : "Dakar.net | طباعة • برمجة • أمن سيبراني • شحن ألعاب";

  const finish = () => {
    from.hidden = true;
    from.classList.remove("is-active", "is-leaving");
    to.hidden = false;
    to.classList.add("is-active");
    replayReveal(to);
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    current = name;
    busy = false;
  };

  if (reduceMotion) return finish();
  from.classList.add("is-leaving");
  setTimeout(finish, 260);
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab]");
  if (!t) return;
  e.preventDefault();
  show(t.dataset.tab);
});
window.addEventListener("popstate", () => {
  show(location.hash === "#contact" ? "contact" : "home", { push: false });
});
if (location.hash === "#contact") {
  views.home.hidden = true; views.home.classList.remove("is-active");
  views.contact.hidden = false; views.contact.classList.add("is-active");
  current = "contact";
  document.body.dataset.view = "contact";
  $$(".tab").forEach((t) => {
    const on = t.dataset.tab === "contact";
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", String(on));
  });
} else {
  document.body.dataset.view = "home";
}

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

$("#year").textContent = new Date().getFullYear();
