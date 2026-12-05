/* ==========================================================================
   Dakar.net Store — السلة وإرسال الطلب.
   - السلة في localStorage (اسم/سعر/صورة للعرض فقط). السعر والمجموع الحقيقيان يُحسبان في
     قاعدة البيانات داخل dk_place_order — أي تلاعب بالسلة في المتصفح لا يغيّر السعر الفعلي.
   - لا بيانات شخصية تُحفظ محلياً إلا الاسم/الهاتف/العنوان لتسهيل الطلب القادم (يمكن إلغاؤها).
   ========================================================================== */
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dzd = (n) => `${Number(n).toLocaleString("en-US")} دج`;
const ico = (n, c = "") => `<svg class="ico ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const CK = "dk-cart-v1", PK = "dk-cust-v1", MAX_QTY = 20, MAX_LINES = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WILAYAS = ["أدرار","الشلف","الأغواط","أم البواقي","باتنة","بجاية","بسكرة","بشار","البليدة","البويرة","تمنراست","تبسة","تلمسان","تيارت","تيزي وزو","الجزائر","الجلفة","جيجل","سطيف","سعيدة","سكيكدة","سيدي بلعباس","عنابة","قالمة","قسنطينة","المدية","مستغانم","المسيلة","معسكر","ورقلة","وهران","البيض","إليزي","برج بوعريريج","بومرداس","الطارف","تندوف","تيسمسيلت","الوادي","خنشلة","سوق أهراس","تيبازة","ميلة","عين الدفلى","النعامة","عين تموشنت","غرداية","غليزان","تيميمون","برج باجي مختار","أولاد جلال","بني عباس","عين صالح","عين قزام","تقرت","جانت","المغير","المنيعة"];

let getWA = () => "";
let reg = new Map();           // id -> {id,name,price,img,sku} من الصفحة الحالية
let cart = [];                 // [{id,qty,name,price,img,sku}]
let stage = "cart", busy = false, last = null;

const safe = (fn, d) => { try { return fn(); } catch { return d; } };
const loadCart = () => { cart = safe(() => JSON.parse(localStorage.getItem(CK) || "[]"), []).filter((i) => UUID.test(i?.id) && i.qty >= 1).slice(0, MAX_LINES); };
const saveCart = () => { safe(() => localStorage.setItem(CK, JSON.stringify(cart))); badge(); };
const count = () => cart.reduce((a, i) => a + i.qty, 0);
const total = () => cart.reduce((a, i) => a + i.price * i.qty, 0);

export const initCart = ({ whatsapp }) => { getWA = whatsapp; loadCart(); badge(); };
export const registerProducts = (list) => { for (const p of list) reg.set(p.id, p); };

function badge() {
  const n = count();
  $$("[data-cart-count]").forEach((b) => { b.textContent = n; b.hidden = !n; });
}

export function addToCart(id, qty = 1) {
  const p = reg.get(id); if (!p) return false;
  const line = cart.find((i) => i.id === id);
  if (line) line.qty = Math.min(MAX_QTY, line.qty + qty);
  else { if (cart.length >= MAX_LINES) return toast("الحد الأقصى 20 منتجاً مختلفاً في السلة"), false; cart.push({ id, qty: Math.min(MAX_QTY, qty), name: p.name, price: p.price, img: p.img || "", sku: p.sku }); }
  saveCart(); toast(`تمت إضافة «${p.name}» إلى السلة`, true);
  return true;
}

function toast(msg, withBtn = false) {
  let t = $("#cartToast");
  if (!t) { t = document.createElement("div"); t.id = "cartToast"; t.className = "ct"; t.setAttribute("role", "status"); document.body.append(t); }
  t.innerHTML = `<span>${esc(msg)}</span>${withBtn ? `<button type="button" data-cart-open>عرض السلة</button>` : ""}`;
  t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 3200);
}

/* ---------- تحديث الأسعار والتوفر من القاعدة قبل العرض ---------- */
async function refresh() {
  if (!cart.length) return;
  try {
    const ids = cart.map((i) => i.id).join(",");
    const r = await fetch(`${SUPABASE_URL}/rest/v1/dk_products?id=in.(${ids})&select=id,name,price,availability`, { headers: { apikey: SUPABASE_KEY } });
    if (!r.ok) return;
    const rows = await r.json(), m = new Map(rows.map((x) => [x.id, x]));
    for (const i of cart) {
      const x = m.get(i.id);
      i.gone = !x || !["available", "limited"].includes(x.availability);
      if (x) { i.price = x.price; i.name = x.name; }
    }
    saveCart();
  } catch { /* نبقى على النسخة المحلية */ }
}

/* ---------- النافذة ---------- */
function shell() {
  let m = $("#cartModal");
  if (m) return m;
  m = document.createElement("div"); m.id = "cartModal"; m.className = "cm"; m.hidden = true;
  m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "سلة المشتريات");
  m.innerHTML = '<div class="cm-box"><button class="cm-x" type="button" data-cart-close aria-label="إغلاق">' + ico("x") + '</button><div id="cmBody"></div></div>';
  document.body.append(m);
  return m;
}
const keyH = (e) => { if (e.key === "Escape") closeCart(); };
export async function openCart() {
  const m = shell(); stage = "cart"; last = null; $("#cartToast")?.classList.remove("on");
  m.hidden = false; document.body.style.overflow = "hidden"; document.addEventListener("keydown", keyH);
  paint(); await refresh(); if (!m.hidden && stage === "cart") paint();
}
export function closeCart() {
  const m = $("#cartModal"); if (!m) return;
  m.hidden = true; document.body.style.overflow = ""; document.removeEventListener("keydown", keyH);
}

function paint() {
  const body = $("#cmBody"); if (!body) return;
  if (stage === "done") return paintDone(body);
  if (!cart.length) { body.innerHTML = `<div class="cm-empty">${ico("shopping-cart")}<h3>سلتك فارغة</h3><p>أضف منتجات من المتجر لتظهر هنا.</p><button class="cm-btn" type="button" data-cart-close data-goto="store">تصفح المتجر</button></div>`; return; }
  const bad = cart.some((i) => i.gone);
  if (stage === "cart") {
    body.innerHTML = `<h2 class="cm-h">${ico("shopping-cart")}سلة المشتريات <small>(${count()})</small></h2>
      <ul class="cm-list">${cart.map((i) => `<li class="${i.gone ? "is-gone" : ""}" data-id="${i.id}">
        <span class="cm-img">${i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy">` : ico("image")}</span>
        <div class="cm-info"><b>${esc(i.name)}</b><small dir="ltr">${esc(i.sku || "")}</small>${i.gone ? '<em>لم يعد متوفراً — احذفه للمتابعة</em>' : `<span class="cm-p">${dzd(i.price)}</span>`}</div>
        <div class="cm-qty" role="group" aria-label="الكمية"><button type="button" data-q="-1" aria-label="إنقاص">−</button><output>${i.qty}</output><button type="button" data-q="1" aria-label="زيادة">+</button></div>
        <button class="cm-rm" type="button" data-rm aria-label="حذف">${ico("x")}</button></li>`).join("")}</ul>
      <div class="cm-sum"><span>المجموع</span><b>${dzd(cart.filter((i) => !i.gone).reduce((a, i) => a + i.price * i.qty, 0))}</b></div>
      <p class="cm-note">أي خصم خاص بك يُطبَّق عند تأكيد الطلب. التوصيل والدفع يُتفق عليهما عند الاتصال بك.</p>
      <div class="cm-act"><button class="cm-btn" type="button" data-checkout ${bad ? "disabled" : ""}>متابعة الطلب</button><button class="cm-ghost" type="button" data-cart-close>مواصلة التسوق</button></div>`;
    return;
  }
  const prof = safe(() => JSON.parse(localStorage.getItem(PK) || "{}"), {});
  body.innerHTML = `<h2 class="cm-h">${ico("check")}بيانات التسليم</h2>
    <form class="cm-form" id="cmForm" novalidate>
      <label>الاسم واللقب *<input name="name" maxlength="80" autocomplete="name" value="${esc(prof.name)}"></label>
      <label>رقم الهاتف *<input name="phone" type="tel" inputmode="tel" dir="ltr" maxlength="20" placeholder="0555 12 34 56" autocomplete="tel" value="${esc(prof.phone)}"></label>
      <label>الولاية<select name="wilaya"><option value="">اختر…</option>${WILAYAS.map((w) => `<option ${prof.wilaya === w ? "selected" : ""}>${w}</option>`).join("")}</select></label>
      <label>العنوان *<input name="address" maxlength="300" autocomplete="street-address" placeholder="البلدية، الحي، رقم المنزل" value="${esc(prof.address)}"></label>
      <label>ملاحظة (اختياري)<textarea name="note" maxlength="500" rows="2"></textarea></label>
      <label class="cm-chk"><input type="checkbox" name="remember" ${prof.name ? "checked" : ""}> تذكّر بياناتي على هذا الجهاز</label>
      <input class="cm-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="cm-sum"><span>المجموع (${count()} قطعة)</span><b>${dzd(total())}</b></div>
      <p class="cm-err" id="cmErr" role="alert"></p>
      <div class="cm-act"><button class="cm-btn" type="submit">تأكيد الطلب</button><button class="cm-ghost" type="button" data-back>رجوع للسلة</button></div>
    </form>`;
  setTimeout(() => $("#cmForm [name=name]")?.focus(), 50);
}

function paintDone(body) {
  const o = last;
  const msg = `مرحباً Dakar.net، لقد أرسلت الطلب رقم ${o.ref}.\n${o.items.map((i) => `• ${i.name} × ${i.qty}`).join("\n")}\nالمجموع: ${dzd(o.total)}\nالاسم: ${o.name}`;
  const wa = getWA(), href = wa ? wa + (wa.includes("?") ? "&" : "?") + "text=" + encodeURIComponent(msg) : "";
  body.innerHTML = `<div class="cm-done">${ico("circle-check")}<h2>تم استلام طلبك</h2>
    ${o.ref !== "DK-OK" ? `<p>رقم الطلب</p><b class="cm-ref" dir="ltr">${esc(o.ref)}</b><p class="cm-total">المجموع: <b>${dzd(o.total)}</b>${o.discount ? ` <small>(بعد خصم ${dzd(o.discount)})</small>` : ""}</p>` : ""}
    <p>سنتصل بك قريباً لتأكيد الطلب وترتيب التسليم. يمكنك تسريع التأكيد بمراسلتنا على واتساب.</p>
    <div class="cm-act">${href ? `<a class="cm-btn cm-wa" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${ico("phone")}<span>أرسل التفاصيل عبر واتساب</span></a>` : ""}<button class="cm-ghost" type="button" data-cart-close>إغلاق</button></div></div>`;
}

async function submit(form) {
  if (busy) return;
  const f = form.elements, err = $("#cmErr"), btn = $("button[type=submit]", form);
  const v = { name: f.name.value.trim(), phone: f.phone.value.trim(), wilaya: f.wilaya.value, address: f.address.value.trim(), note: f.note.value.trim() };
  err.textContent = "";
  if (v.name.length < 3) return (err.textContent = "اكتب الاسم واللقب"), f.name.focus();
  if (!/^(\+|00)?[0-9\s().-]{9,18}$/.test(v.phone)) return (err.textContent = "رقم الهاتف غير صالح (مثال: 0555123456)"), f.phone.focus();
  if (!v.address) return (err.textContent = "اكتب عنوان التسليم"), f.address.focus();
  busy = true; btn.disabled = true; btn.textContent = "جارٍ الإرسال…";
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/dk_place_order`, {
      method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_name: v.name, p_phone: v.phone, p_wilaya: v.wilaya, p_address: v.address, p_note: v.note, p_hp: f.website.value, p_items: cart.map((i) => ({ id: i.id, qty: i.qty })) }),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(typeof j?.message === "string" && /[؀-ۿ]/.test(j.message) ? j.message : "تعذّر إرسال الطلب، حاول لاحقاً أو تواصل عبر واتساب");
    safe(() => f.remember.checked ? localStorage.setItem(PK, JSON.stringify({ name: v.name, phone: v.phone, wilaya: v.wilaya, address: v.address })) : localStorage.removeItem(PK));
    last = { ref: j.ref, total: j.total, discount: j.discount || 0, name: v.name, items: cart.map((i) => ({ name: i.name, qty: i.qty })) };
    cart = []; saveCart(); stage = "done"; paint();
  } catch (e) { err.textContent = e.message || "حدث خطأ"; btn.disabled = false; btn.textContent = "تأكيد الطلب"; }
  finally { busy = false; }
}

document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]");
  if (add) { e.preventDefault(); if (addToCart(add.dataset.add, 1) && add.hasAttribute("data-open-after")) openCart(); return; }
  if (e.target.closest("[data-cart-open]")) { e.preventDefault(); openCart(); return; }
  if (e.target.closest("[data-cart-close]")) { closeCart(); return; }
  const m = $("#cartModal"); if (!m || m.hidden) return;
  if (e.target === m) return closeCart();
  const li = e.target.closest(".cm-list li");
  if (li) {
    const i = cart.find((x) => x.id === li.dataset.id); if (!i) return;
    const q = e.target.closest("[data-q]");
    if (q) { i.qty = Math.min(MAX_QTY, Math.max(1, i.qty + +q.dataset.q)); saveCart(); paint(); }
    if (e.target.closest("[data-rm]")) { cart = cart.filter((x) => x !== i); saveCart(); paint(); }
    return;
  }
  if (e.target.closest("[data-checkout]")) { stage = "form"; paint(); }
  if (e.target.closest("[data-back]")) { stage = "cart"; paint(); }
});
document.addEventListener("submit", (e) => { if (e.target.id === "cmForm") { e.preventDefault(); submit(e.target); } });
window.addEventListener("storage", (e) => { if (e.key === CK) { loadCart(); badge(); } });
