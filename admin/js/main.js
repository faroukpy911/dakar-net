/* لوحة تحكم Dakar.net — الدخول + التوجيه + الهيكل */
import { sb, getRemember, setRemember, state, $, $$, esc, ico, toast, dbError, openModal, confirmBox, nf, fmtDateTime } from "./core.js";

const PAGES = {
  dashboard: { g: "", t: "الرئيسية", s: "ملخص سريع واختصارات للعمل", i: "home", min: "editor", mod: "./dashboard.js" },
  ads: { g: "المحتوى", t: "الإعلانات", s: "إضافة وتعديل ونشر الإعلانات", i: "megaphone", min: "editor", mod: "./ads.js", arg: "ad" },
  competitions: { g: "المحتوى", t: "المسابقات", s: "مسابقات التوظيف والتسجيلات", i: "trophy", min: "editor", mod: "./ads.js", arg: "competition" },
  slider: { g: "المحتوى", t: "شريط الإعلانات", s: "الإعلانات المعروضة أعلى صفحة التسجيلات", i: "layers", min: "editor", mod: "./manage.js", fn: "slider" },
  orders: { g: "المتجر", t: "الطلبات", s: "طلبات الزبائن: تأكيد وشحن وإلغاء", i: "inbox", min: "editor", mod: "./orders.js" },
  customers: { g: "المتجر", t: "الزبائن", s: "الزبائن والزبون المميز والخصم الخاص", i: "users", min: "editor", mod: "./customers.js" },
  storestats: { g: "المتجر", t: "إحصائيات المتجر", s: "المبيعات والأكثر مبيعاً والمخزون", i: "chart", min: "editor", mod: "./storestats.js" },
  store: { g: "المتجر", t: "المنتجات", s: "المنتجات والأسعار والمخزون والصور", i: "cart", min: "editor", mod: "./store.js", fn: "products" },
  storecats: { g: "المتجر", t: "التصنيفات", s: "تصنيفات المتجر", i: "tag", min: "admin", mod: "./store.js", fn: "categories" },
  devprojects: { g: "التصميم والتطوير", t: "المشاريع", s: "معرض أعمالنا: إضافة ونشر وإخفاء", i: "briefcase", min: "editor", mod: "./dev.js", fn: "projects" },
  devrequests: { g: "التصميم والتطوير", t: "طلبات العملاء", s: "طلبات المشاريع الواردة من الموقع", i: "inbox", min: "editor", mod: "./dev.js", fn: "requests" },
  devpage: { g: "التصميم والتطوير", t: "إعدادات الصفحة", s: "نصوص الصفحة وصورتها وبطاقات الخدمات", i: "palette", min: "admin", mod: "./dev.js", fn: "devsettings" },
  services: { g: "الموقع", t: "خدمات الرئيسية", s: "بطاقات الخدمات في الصفحة الرئيسية", i: "grid", min: "admin", mod: "./manage.js", fn: "services" },
  media: { g: "الموقع", t: "الصور والملفات", s: "مكتبة الصور وملفات PDF", i: "image", min: "editor", mod: "./manage.js", fn: "media" },
  settings: { g: "الموقع", t: "إعدادات الموقع", s: "معلومات الموقع وروابط التواصل", i: "gear", min: "admin", mod: "./manage.js", fn: "settings" },
  stats: { g: "النظام", t: "الإحصائيات", s: "زيارات الموقع (بدون بيانات شخصية)", i: "chart", min: "editor", mod: "./dashboard.js", fn: "stats" },
  admins: { g: "النظام", t: "المشرفون", s: "الحسابات والصلاحيات", i: "users", min: "super_admin", mod: "./manage.js", fn: "admins" },
  logs: { g: "النظام", t: "سجل النشاط", s: "من فعل ماذا ومتى", i: "clock", min: "admin", mod: "./manage.js", fn: "logs" },
};
const RANK = { editor: 1, admin: 2, super_admin: 3 };
const ROLE_AR = { super_admin: "المدير العام", admin: "مدير", editor: "محرر" };
const can = (min) => RANK[state.admin?.role] >= RANK[min];

const show = (id) => { for (const x of ["boot", "login", "app"]) $("#" + x).hidden = x !== id; };

/* الثيم */
const theme = localStorage.getItem("dk-admin-theme");
if (theme) document.documentElement.dataset.theme = theme;

/* ---------- الدخول ---------- */
async function loadAdmin(session) {
  const { data, error } = await sb.from("dk_admins").select("user_id,email,display_name,role,active").eq("user_id", session.user.id).maybeSingle();
  if (error) throw error;
  if (!data || !data.active) return null;
  return data;
}

async function start() {
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return showLogin();
    const admin = await loadAdmin(session);
    if (!admin) { await sb.auth.signOut(); showLogin("هذا الحساب غير مصرّح له بدخول لوحة التحكم"); return; }
    state.user = session.user; state.admin = admin;
    mountApp();
  } catch (e) {
    showLogin(dbError(e));
  }
}

function showLogin(msg = "") {
  show("login");
  $("#loginErr").textContent = msg;
}

try { const em = localStorage.getItem("dk_admin_email"); if (em) $("#loginForm").email.value = em; } catch {}
$("#loginForm").remember.checked = getRemember();
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, btn = $("button[type=submit]", f), err = $("#loginErr");
  err.textContent = "";
  const email = f.email.value.trim(), password = f.password.value;
  if (!email || !password) { err.textContent = "أدخل البريد وكلمة المرور"; return; }
  btn.disabled = true; btn.textContent = "جارٍ الدخول…";
  try {
    setRemember(f.remember.checked);
    try { f.remember.checked ? localStorage.setItem("dk_admin_email", email) : localStorage.removeItem("dk_admin_email"); } catch {}
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const admin = await loadAdmin(data.session);
    if (!admin) { await sb.auth.signOut(); throw new Error("هذا الحساب غير مصرّح له بدخول لوحة التحكم"); }
    state.user = data.user; state.admin = admin;
    f.password.value = "";
    mountApp();
  } catch (ex) {
    err.textContent = /Invalid login/i.test(ex.message) ? "البريد أو كلمة المرور غير صحيحة" : dbError(ex);
  } finally { btn.disabled = false; btn.textContent = "تسجيل الدخول"; }
});

$("#forgotBtn").addEventListener("click", async () => {
  const email = $("#loginForm").email.value.trim();
  if (!email) { $("#loginErr").textContent = "اكتب بريدك أولاً ثم اضغط «نسيت كلمة المرور»"; return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  $("#loginErr").textContent = error ? dbError(error) : "إن كان البريد مسجّلاً فستصلك رسالة لإعادة تعيين كلمة المرور";
});

sb.auth.onAuthStateChange((ev) => {
  if (ev === "PASSWORD_RECOVERY") openPasswordModal(true);
  if (ev === "SIGNED_OUT" && !$("#login").hidden === false && !$("#app").hidden) location.reload();
});

function openPasswordModal(recovery = false) {
  const m = openModal(`<h3>${recovery ? "تعيين كلمة مرور جديدة" : "تغيير كلمة المرور"}</h3>
    <form class="form" novalidate><label>كلمة المرور الجديدة<input type="password" name="p" minlength="10" autocomplete="new-password" dir="ltr"><span class="hint">10 أحرف على الأقل</span></label>
    <p class="form-err" role="alert"></p><div class="actions"><button class="btn btn-primary">حفظ</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div></form>`);
  $("form", m.el).addEventListener("submit", async (e) => {
    e.preventDefault();
    const p = e.target.p.value;
    if (p.length < 10) { $(".form-err", m.el).textContent = "كلمة المرور قصيرة"; return; }
    const { error } = await sb.auth.updateUser({ password: p });
    if (error) { $(".form-err", m.el).textContent = dbError(error); return; }
    toast("تم تغيير كلمة المرور"); m.close(); if (recovery) location.hash = "#dashboard";
  });
}

/* ---------- الهيكل ---------- */
let mounted = false;
function mountApp() {
  show("app");
  $("#who").innerHTML = `${ico("shield")}<span>${esc(state.admin.display_name || state.admin.email)} · ${ROLE_AR[state.admin.role]}</span>`;
  $("#menuBtn").innerHTML = ico("menu");
  $("#bellBtn").insertAdjacentHTML("afterbegin", ico("bell"));
  $("#siteLink").innerHTML = ico("external");
  $("#logoutBtn").innerHTML = `${ico("logout")} تسجيل الخروج`;
  const nav = Object.entries(PAGES).filter(([, p]) => can(p.min));
  let lastG = null;
  $("#nav").innerHTML = nav.map(([k, p]) => {
    const head = p.g && p.g !== lastG ? `<div class="nav-g">${p.g}</div>` : "";
    lastG = p.g || lastG;
    return `${head}<a href="#${k}" data-k="${k}">${ico(p.i)}<span>${p.t}</span></a>`;
  }).join("") + `<div class="nav-g">الحساب</div><a href="#" data-pw>${ico("key")}<span>كلمة المرور</span></a>`;
  $("[data-pw]").addEventListener("click", (e) => { e.preventDefault(); closeSide(); openPasswordModal(); });
  if (!mounted) {
    mounted = true;
    window.addEventListener("hashchange", route);
    $("#logoutBtn").addEventListener("click", async () => { await sb.auth.signOut(); location.hash = ""; location.reload(); });
    $("#menuBtn").addEventListener("click", () => { $("#side").classList.add("open"); $("#scrim").classList.add("open"); });
    $("#scrim").addEventListener("click", closeSide);
    $("#nav").addEventListener("click", (e) => { if (e.target.closest("a[data-k]")) closeSide(); });
    $("#bellBtn").addEventListener("click", openNotifications);
    const tick = () => { $("#clock").textContent = new Intl.DateTimeFormat("ar-DZ-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Algiers" }).format(new Date()); };
    tick(); setInterval(tick, 30000);
    window.addEventListener("offline", () => setConn(false));
    window.addEventListener("online", () => setConn(true));
  }
  refreshBell(); setInterval(() => { if (!document.hidden) refreshBell(); }, 60000);
  route();
}
const closeSide = () => { $("#side").classList.remove("open"); $("#scrim").classList.remove("open"); };
function setConn(ok) { $(".status").classList.toggle("bad", !ok); $("#connState").textContent = ok ? "الموقع متصل" : "لا يوجد اتصال"; }

let routeSeq = 0;
async function route() {
  const key = (location.hash.slice(1).split("?")[0]) || "dashboard";
  let page = PAGES[key];
  if (!page || !can(page.min)) { location.hash = "#dashboard"; return; }
  const seq = ++routeSeq;
  $$(".modal-wrap").forEach((w) => w.remove()); document.body.classList.remove("no-scroll");
  $$("#nav a[data-k]").forEach((a) => a.classList.toggle("on", a.dataset.k === key));
  $("#pageTitle").textContent = page.t; $("#pageSub").textContent = page.s;
  document.title = `${page.t} — Dakar.net`;
  const view = $("#view");
  view.innerHTML = `<div class="card"><div class="skeleton" style="width:40%"></div><br><div class="skeleton"></div><br><div class="skeleton" style="width:70%"></div></div>`;
  try {
    const mod = await import(page.mod);
    if (seq !== routeSeq) return;
    view.innerHTML = "";
    const fn = page.fn ? mod[page.fn] : mod.default;
    await fn(view, { arg: page.arg, state, can, refreshBell });
    setConn(true);
  } catch (e) {
    console.error(e);
    if (seq !== routeSeq) return;
    setConn(false);
    view.innerHTML = `<div class="card empty">${ico("alert")}<p>${esc(dbError(e))}</p><button class="btn btn-primary" onclick="location.reload()">إعادة المحاولة</button></div>`;
    toast(dbError(e), "err");
  }
}

/* ---------- التنبيهات ---------- */
async function refreshBell() {
  try {
    await sb.rpc("dk_refresh_notifications");
    const { count } = await sb.from("dk_notifications").select("id", { count: "exact", head: true }).eq("is_read", false);
    const b = $("#bellCount"); b.textContent = nf(count); b.hidden = !count;
  } catch { /* لا نعطل اللوحة */ }
}
async function openNotifications() {
  const { data, error } = await sb.from("dk_notifications").select("*").order("created_at", { ascending: false }).limit(40);
  if (error) return toast(dbError(error), "err");
  const m = openModal(`<h3>${ico("bell")} التنبيهات</h3><div class="list">${data.length ? data.map((n) => `<div class="item nt ${n.severity}${n.is_read ? "" : " unread"}"><div class="grow"><b>${esc(n.title)}</b><div class="t-sub">${esc(n.body || "")} · ${fmtDateTime(n.created_at)}</div></div></div>`).join("") : '<div class="empty">لا توجد تنبيهات</div>'}</div>
    <div class="actions"><button class="btn btn-primary" data-read>تعليم الكل كمقروء</button><button class="btn btn-ghost" data-close>إغلاق</button></div>`, { wide: false });
  $("[data-read]", m.el).addEventListener("click", async () => {
    const { error: e2 } = await sb.from("dk_notifications").update({ is_read: true }).eq("is_read", false);
    if (e2) return toast(dbError(e2), "err");
    m.close(); refreshBell();
  });
}

start();
