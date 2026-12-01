/* ==========================================================================
   Dakar.net — عرض الإعلانات: Slider تلقائي + بطاقات «أحدث الإعلانات»
   + صفحة «قيد التطوير» المؤقتة لتفاصيل الإعلان.
   البيانات في js/announcements.js
   ========================================================================== */
import { ADS_SETTINGS, CATEGORIES, getFeatured, getLatest, getAd, isExpired, formatDate, timeAgo, useLiveAds, setCategories, store } from "./announcements.js";
import { loadSiteData, toAd, mediaUrl } from "./data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const icon = (n, cls = "ico") => `<svg class="${cls}"><use href="#i-${n}"/></svg>`;

/** رابط الإعلان: صفحة التفاصيل الحقيقية إن وُجدت، وإلا صفحة «قيد التطوير» الداخلية */
const hrefFor = (ad) => ad.detailsUrl || `#ad/${encodeURIComponent(ad.id)}`;
const linkAttrs = (ad) => (ad.detailsUrl ? "" : ` data-ad="${esc(ad.id)}"`);
const cat = (ad) => CATEGORIES[ad.category] || { label: "إعلان", icon: "megaphone" };

/* ---------------------------------------------------------------
   Slider
   --------------------------------------------------------------- */
function slideHTML(ad, i, n) {
  const c = cat(ad);
  const deadline = ad.expiresAt
    ? `<span class="s-deadline">${icon("calendar-days")}<span>آخر أجل للتسجيل : ${esc(formatDate(ad.expiresAt))}</span></span>`
    : `<span class="s-deadline s-open">${icon("check")}<span>التسجيل مفتوح</span></span>`;
  return `
  <div class="slide" role="group" aria-roledescription="شريحة" aria-label="${i + 1} من ${n}" ${i ? 'aria-hidden="true"' : ""}>
    <a class="slide-link" href="${esc(hrefFor(ad))}"${linkAttrs(ad)} tabindex="${i ? -1 : 0}">
      <span class="slide-body">
        <span class="s-tag">${icon(c.icon)}<span>${esc(c.label)}</span></span>
        <strong class="s-title">${esc(ad.title)}</strong>
        ${ad.subtitle ? `<span class="s-sub">${esc(ad.subtitle)}</span>` : ""}
        ${deadline}
        <span class="s-btn"><span>تفاصيل الإعلان</span>${icon("chevron-left")}</span>
      </span>
      <span class="slide-art ${ad.imageFit === "cover" ? "is-cover" : "is-contain"}">
        <img src="${esc(ad.image)}" alt="" decoding="async" ${i ? 'loading="lazy"' : ""}>
      </span>
      ${ad.demo ? '<span class="demo-chip">نموذج تجريبي</span>' : ""}
    </a>
  </div>`;
}

function initSlider() {
  const root = $("#adSlider");
  if (!root) return;
  const ads = getFeatured();
  const track = $(".slides", root);
  const dotsBox = $(".dots-row .dots-list", root.parentElement);
  const bar = $(".s-progress i", root);
  const controls = [$(".s-prev", root), $(".s-next", root), $(".dots-row", root.parentElement)];

  if (!ads.length) {
    track.innerHTML = '<div class="slides-empty">لا توجد إعلانات مميّزة حالياً.</div>';
    controls.forEach((c) => c && (c.hidden = true));
    root.classList.add("is-empty");
    return;
  }

  track.innerHTML = ads.map((a, i) => slideHTML(a, i, ads.length)).join("");
  const slides = $$(".slide", track);
  slides[0].classList.add("is-active");
  let cur = 0;
  let userPaused = false;

  const multi = ads.length > 1;
  controls.forEach((c) => c && (c.hidden = !multi));
  if (!multi) { root.classList.add("is-single"); return; }

  dotsBox.innerHTML = ads.map((a, i) => `<button type="button" class="dot${i ? "" : " is-on"}" aria-label="الإعلان ${i + 1} من ${ads.length}" ${i ? "" : 'aria-current="true"'}></button>`).join("");
  const dots = $$(".dot", dotsBox);
  root.style.setProperty("--dur", ADS_SETTINGS.sliderInterval + "ms");

  function restartBar() {
    bar.classList.remove("run");
    void bar.offsetWidth;
    bar.classList.add("run");
  }

  function go(i, dir) {
    i = (i + slides.length) % slides.length;
    if (i === cur) return;
    const old = slides[cur], nw = slides[i];
    old.classList.remove("is-active");
    old.classList.add("is-leaving");
    old.dataset.dir = nw.dataset.dir = dir;
    old.setAttribute("aria-hidden", "true"); $("a", old).tabIndex = -1;
    nw.classList.add("is-active");
    nw.removeAttribute("aria-hidden"); $("a", nw).tabIndex = 0;
    setTimeout(() => old.classList.remove("is-leaving"), 750);
    dots[cur].classList.remove("is-on"); dots[cur].removeAttribute("aria-current");
    dots[i].classList.add("is-on"); dots[i].setAttribute("aria-current", "true");
    cur = i;
    restartBar();
  }
  const next = () => go(cur + 1, "next");
  const prev = () => go(cur - 1, "prev");

  // الانتقال التلقائي: ينتهي شريط التقدّم فننتقل للتالي (يتوقف الشريط عند مرور الفأرة)
  bar.addEventListener("animationend", next);
  restartBar();

  $(".s-next", root).addEventListener("click", next);
  $(".s-prev", root).addEventListener("click", prev);
  dots.forEach((d, i) => d.addEventListener("click", () => go(i, i > cur ? "next" : "prev")));

  const pauseBtn = $(".pause-btn", root.parentElement);
  pauseBtn.addEventListener("click", () => {
    userPaused = !userPaused;
    root.classList.toggle("is-user-paused", userPaused);
    pauseBtn.setAttribute("aria-pressed", String(userPaused));
    pauseBtn.setAttribute("aria-label", userPaused ? "تشغيل التبديل التلقائي" : "إيقاف التبديل التلقائي مؤقتاً");
    pauseBtn.innerHTML = icon(userPaused ? "play" : "pause");
  });

  if (ADS_SETTINGS.autoplay === false) pauseBtn.click();   // التشغيل التلقائي مُعطَّل من لوحة التحكم

  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); next(); }     // اتجاه RTL: اليسار = التالي
    if (e.key === "ArrowRight") { e.preventDefault(); prev(); }
  });

  // السحب بالإصبع على الهاتف
  let x0 = null, swiped = false;
  root.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") x0 = e.clientX; });
  root.addEventListener("pointerup", (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 45) { swiped = true; dx > 0 ? next() : prev(); }
  });
  root.addEventListener("pointercancel", () => (x0 = null));
  root.addEventListener("click", (e) => { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);
}

/* ---------------------------------------------------------------
   بطاقات «أحدث الإعلانات»
   --------------------------------------------------------------- */
function initLatest() {
  const grid = $("#adsGrid");
  if (!grid) return;
  const ads = getLatest();
  if (!ads.length) { grid.innerHTML = '<p class="ads-empty">لا توجد إعلانات حالياً.</p>'; return; }
  grid.innerHTML = ads.map((ad, i) => {
    const c = cat(ad);
    const exp = isExpired(ad);
    return `
    <article class="ad-card cat-${esc(ad.category)}${exp ? " is-expired" : ""}" style="--i:${i}">
      <a class="ad-link" href="${esc(hrefFor(ad))}"${linkAttrs(ad)}>
        <span class="ad-body">
          <span class="ad-tag">${icon(c.icon)}<span>${esc(c.label)}</span></span>
          <h3>${esc(ad.title)}</h3>
          <span class="ad-date">${icon("calendar-days")}<span>${esc(timeAgo(ad.publishedAt))}</span></span>
          <span class="ad-btn"><span>تفاصيل الإعلان</span>${icon("chevron-left")}</span>
        </span>
        <span class="ad-img ${ad.imageFit === "cover" ? "is-cover" : "is-contain"}"><img src="${esc(ad.image)}" alt="" loading="lazy" decoding="async"></span>
        ${exp && ADS_SETTINGS.showExpiredBadge ? '<span class="exp-badge">انتهى التسجيل</span>' : ""}
        ${ad.demo ? '<span class="demo-chip demo-chip--sm">تجريبي</span>' : ""}
      </a>
    </article>`;
  }).join("");
}

/* ---------------------------------------------------------------
   صفحة «قيد التطوير» المؤقتة لتفاصيل الإعلان
   عند جاهزية صفحة التفاصيل: ضع رابطها في detailsUrl داخل announcements.js
   --------------------------------------------------------------- */
let lastAdId = null;
const nl2 = (t) => esc(t);
export function renderAdPage(id) {
  lastAdId = id;
  const ad = getAd(id);
  const chip = $("#adName"), box = $("#adDetails"), soon = $(".soon");
  if (!chip) return;
  const c = ad ? cat(ad) : null;
  if (ad && ad.live) {
    const r = ad.raw, exp = isExpired(ad);
    soon.classList.add("is-details");
    $("#ad-title").textContent = ad.title;
    $(".soon-text").hidden = true; chip.hidden = true;
    const rows = [["المؤسسة", r.organization], ["القطاع", r.sector], ["الولاية", r.wilaya], ["عدد المناصب", r.positions], ["المستوى الدراسي", r.education_level],
      ["بداية التسجيل", r.registration_start && formatDate(r.registration_start)], ["آخر أجل", ad.expiresAt && formatDate(ad.expiresAt)]].filter(([, v]) => v !== null && v !== undefined && v !== "");
    const links = [[r.registration_url, "رابط التسجيل الرسمي", "external-link"], [r.external_url, "رابط الإعلان", "external-link"], [r.pdf && mediaUrl(r.pdf), "تحميل ملف PDF", "file-text"]].filter(([u]) => u);
    box.hidden = false;
    box.innerHTML = `
      <span class="ad-d-tag">${icon(c.icon)}<span>${esc(c.label)}</span></span>
      ${exp ? '<span class="ad-d-exp">انتهى التسجيل</span>' : ""}
      ${r.image ? `<img class="ad-d-img" src="${esc(ad.image)}" alt="" decoding="async">` : ""}
      ${r.summary ? `<p class="ad-d-sum">${nl2(r.summary)}</p>` : ""}
      ${rows.length ? `<dl class="ad-d-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}
      ${r.content ? `<div class="ad-d-body">${nl2(r.content)}</div>` : ""}
      ${r.requirements ? `<h3>شروط المشاركة</h3><div class="ad-d-body">${nl2(r.requirements)}</div>` : ""}
      <p class="ad-d-date">نُشر ${esc(formatDate(ad.publishedAt))}</p>
      ${links.length ? `<div class="soon-cta">${links.map(([u, l, ic]) => `<a class="btn-y" target="_blank" rel="noopener noreferrer" href="${esc(u)}">${icon(ic)}<span>${l}</span></a>`).join("")}</div>` : ""}`;
    document.title = `${ad.title} — Dakar.net`;
    return;
  }
  // عينة تجريبية أو إعلان غير موجود → صفحة «قيد التطوير»
  soon.classList.remove("is-details");
  $("#ad-title").textContent = "قيد التطوير";
  $(".soon-text").hidden = false;
  box.hidden = true; box.innerHTML = "";
  if (ad) { chip.hidden = false; chip.innerHTML = `${icon(c.icon)}<span>${esc(c.label)} — ${esc(ad.title)}</span>`; }
  else { chip.hidden = true; chip.textContent = ""; }
}

/** يطبّق البيانات الحيّة (إن وُجدت) ثم يرسم الـ Slider والبطاقات. يعيد البيانات لباقي الموقع. */
export async function initAds() {
  const d = await loadSiteData();
  if (d) {
    const sl = d.settings.slider, ad = d.settings.ads;
    if (sl) Object.assign(ADS_SETTINGS, { sliderInterval: sl.interval ?? ADS_SETTINGS.sliderInterval, maxSlides: sl.maxSlides ?? ADS_SETTINGS.maxSlides, autoplay: sl.autoplay !== false });
    if (ad) Object.assign(ADS_SETTINGS, { latestLimit: ad.latestLimit || ADS_SETTINGS.latestLimit, hideExpired: !!ad.hideExpired, showExpiredBadge: ad.showExpiredBadge !== false });
    setCategories(d.categories || []);
    if (d.ads.length) useLiveAds(d.ads.map(toAd));   // وإلا تبقى العينات التجريبية الموسومة «تجريبي»
  }
  initSlider();
  initLatest();
  if (document.body.dataset.view === "ad" && lastAdId) renderAdPage(lastAdId);
  return d;
}
