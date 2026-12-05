/* الصفحة الرئيسية + صفحة الإحصائيات (أرقام حقيقية من قاعدة البيانات عبر dk_stats / dk_dashboard_counts) */
import { sb, state, $, $$, esc, ico, nf, fmtDate, fmtDateTime, guard, toast, mediaUrl, STATUS_LABEL, tone } from "./core.js";

const DEVICE_AR = { mobile: "هاتف", desktop: "حاسوب", tablet: "تابلت", unknown: "غير محدد" };
const PAGE_AR = { "": "الرئيسية", home: "الرئيسية", store: "المتجر", product: "صفحة منتج", dev: "التصميم والتطوير", project: "صفحة مشروع", contact: "اتصل بنا", games: "شحن الألعاب", pubg: "PUBG", freefire: "Free Fire", register: "التسجيلات", ad: "صفحة إعلان" };
const PAL = ["#2f8bff", "#ffc21a", "#25d366", "#a855f7", "#ff6b3d", "#14b8a6", "#94a3b8", "#f43f5e"];
const charts = [];
function chartTheme() {
  const light = document.documentElement.dataset.theme === "light";
  Chart.defaults.color = light ? "#4b5d8a" : "#9db3e6";
  Chart.defaults.font.family = "Cairo, sans-serif";
  Chart.defaults.borderColor = light ? "rgba(30,80,200,.12)" : "rgba(110,165,255,.15)";
}
function killCharts() { while (charts.length) charts.pop().destroy(); }
const noData = (el, msg = "لا توجد بيانات بعد") => { el.innerHTML = `<div class="empty">${msg}</div>`; };

function lineChart(canvas, daily, mode) {
  const ctx = canvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 280); g.addColorStop(0, "rgba(47,139,255,.45)"); g.addColorStop(1, "rgba(47,139,255,0)");
  const labels = daily.map((d) => d.day.slice(5));
  charts.push(new Chart(canvas, {
    type: "line",
    data: { labels, datasets: [
      { label: "الزوار (تقريبي)", data: daily.map((d) => d.sessions), borderColor: "#2f8bff", backgroundColor: g, fill: true, tension: .35, pointRadius: daily.length > 40 ? 0 : 3, pointHoverRadius: 6 },
      ...(mode === "both" ? [{ label: "مشاهدات الصفحات", data: daily.map((d) => d.views), borderColor: "#ffc21a", tension: .35, pointRadius: 0, borderDash: [5, 4] }] : []),
    ] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false }, plugins: { legend: { display: mode === "both" } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { ticks: { maxTicksLimit: 8 } } } },
  }));
}
function donut(canvas, items, nameMap = {}) {
  charts.push(new Chart(canvas, {
    type: "doughnut",
    data: { labels: items.map((i) => nameMap[i.name] || i.name), datasets: [{ data: items.map((i) => i.count), backgroundColor: PAL, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: "66%", plugins: { legend: { position: "bottom", labels: { boxWidth: 12 } } } },
  }));
}
function bars(canvas, items, nameMap = {}) {
  charts.push(new Chart(canvas, {
    type: "bar",
    data: { labels: items.map((i) => nameMap[i.name] || i.name), datasets: [{ data: items.map((i) => i.count), backgroundColor: "#2f8bff", borderRadius: 8 }] },
    options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } },
  }));
}

function periodTabs(cur) {
  return `<div class="tabs" id="rangeTabs">${[[7, "7 أيام"], [30, "30 يوماً"], [90, "90 يوماً"]].map(([d, l]) => `<button data-d="${d}" class="${d === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;
}

/* ---------------- الرئيسية (مبسّطة: أرقام أساسية + اختصارات + أحدث الإعلانات) ---------------- */
export default async function dashboard(view, { can } = {}) {
  killCharts(); chartTheme();
  const [counts, stats, ads, reqs, ords] = await Promise.all([
    guard(sb.rpc("dk_dashboard_counts")),
    guard(sb.rpc("dk_stats", { p_days: 30 })),
    guard(sb.from("dk_ads_effective").select("id,title,image,effective_status,publish_at,kind").order("created_at", { ascending: false }).limit(5)),
    sb.from("dk_project_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
    sb.from("dk_orders").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  const c = counts.data, s = stats.data, newReqs = reqs.count || 0, newOrds = ords.count || 0;
  const card = (cls, icon, val, label, href) => `<a class="stat ${cls}" href="${href}">${ico(icon)}<div><b>${nf(val)}</b><small>${label}</small></div></a>`;
  const ROLE = { super_admin: "المدير العام", admin: "مدير", editor: "محرر" };
  const quick = [["s-purple", "megaphone", "إضافة إعلان", "#ads?new", "editor"], ["s-blue", "trophy", "إضافة مسابقة", "#competitions?new", "editor"],
    ["s-green", "cart", `الطلبات${newOrds ? ` (${nf(newOrds)} جديد)` : ""}`, "#orders", "editor"], ["s-green", "box", "المنتجات", "#store", "editor"], ["s-gold", "briefcase", "إضافة مشروع", "#devprojects", "editor"],
    ["s-teal", "inbox", `طلبات العملاء${newReqs ? ` (${nf(newReqs)} جديد)` : ""}`, "#devrequests", "editor"]].filter((q) => !can || can(q[4]));
  view.innerHTML = `
    <div class="welcome"><h2>مرحباً ${esc(state.admin?.display_name || "")} 👋</h2><p class="muted">دورك: ${ROLE[state.admin?.role] || ""} — اختر ما تريد فعله من الاختصارات أو من القائمة الجانبية.</p></div>
    <div class="stats">
      ${card("s-blue", "users", s.today_sessions, "زوار اليوم", "#stats")}
      ${card("s-green", "eye", s.total_views, "مشاهدات الصفحات", "#stats")}
      ${card("s-gold", "megaphone", c.active, "إعلانات منشورة", "#ads")}
      ${card(newOrds ? "s-red" : "s-slate", "cart", newOrds, "طلبات متجر جديدة", "#orders")}
      ${card(newReqs ? "s-red" : "s-slate", "inbox", newReqs, "طلبات مشاريع جديدة", "#devrequests")}
    </div>
    <div class="card"><h2><span>${ico("plus")} اختصارات سريعة</span></h2><div class="quick">${quick.map(([cl, ic, t, h]) => `<a class="${cl}" href="${h}">${ico(ic)}${t}</a>`).join("")}</div></div>
    <div class="cols">
      <div class="card"><h2><span>${ico("chart")} زوار آخر 30 يوماً</span><a class="btn btn-ghost btn-sm" href="#stats">التفاصيل</a></h2><div class="chart-box" id="lineBox"><canvas id="lineC"></canvas></div>
        <p class="hint">الأرقام تقريبية ولا تتضمن أي بيانات شخصية.</p></div>
      <div class="card"><h2><span>${ico("megaphone")} آخر الإعلانات</span><a class="btn btn-ghost btn-sm" href="#ads">عرض الكل</a></h2>
        <div class="list">${ads.data.length ? ads.data.map((a) => `<a class="item" href="#${a.kind === "competition" ? "competitions" : "ads"}">${a.image ? `<img class="thumb" src="${esc(mediaUrl(a.image))}" alt="">` : ""}<div class="grow"><b>${esc(a.title)}</b><div class="t-sub">${fmtDate(a.publish_at)}</div></div><span class="badge tn-${tone(a.effective_status)}">${STATUS_LABEL[a.effective_status]}</span></a>`).join("") : '<div class="empty">لا توجد إعلانات بعد</div>'}</div></div>
    </div>`;
  lineChart($("#lineC"), s.daily, "sessions");
}
export const ACTION_AR = { insert: "أضاف", update: "عدّل", delete: "حذف" };
export const ENTITY_AR = { dk_ads: "إعلاناً/مسابقة", dk_services: "خدمة", dk_site_settings: "إعداداً", dk_admins: "مشرفاً", dk_categories: "تصنيفاً" };

/* ---------------- صفحة الإحصائيات ---------------- */
export async function stats(view) {
  killCharts(); chartTheme();
  let days = 30;
  async function load() {
    const { data: s } = await guard(sb.rpc("dk_stats", { p_days: days }));
    killCharts(); chartTheme();
    const dur = s.avg_session_seconds ? `${Math.floor(s.avg_session_seconds / 60)}د ${s.avg_session_seconds % 60}ث` : "—";
    view.innerHTML = `
      <div class="toolbar"><div class="grow muted">${s.total_views ? "" : "لم تُسجَّل أي زيارة بعد — ستظهر الأرقام هنا بمجرد زيارة الموقع العام."}</div>${periodTabs(days)}</div>
      <div class="stats">
        <div class="stat s-purple">${ico("users")}<div><b>${nf(s.total_sessions)}</b><small>إجمالي الزوار (تقريبي)</small></div></div>
        <div class="stat s-blue">${ico("users")}<div><b>${nf(s.today_sessions)}</b><small>زوار اليوم</small></div></div>
        <div class="stat s-teal">${ico("users")}<div><b>${nf(s.week_sessions)}</b><small>زوار 7 أيام</small></div></div>
        <div class="stat s-slate">${ico("users")}<div><b>${nf(s.month_sessions)}</b><small>زوار 30 يوماً</small></div></div>
        <div class="stat s-green">${ico("eye")}<div><b>${nf(s.total_views)}</b><small>مشاهدات الصفحات</small></div></div>
        <div class="stat s-gold">${ico("clock")}<div><b>${dur}</b><small>متوسط مدة الجلسة (تقريبي)</small></div></div>
      </div>
      <div class="card"><h2><span>${ico("chart")} تطور الزوار والمشاهدات</span></h2><div class="chart-box"><canvas id="c1"></canvas></div></div>
      <div class="cols3">
        <div class="card"><h2><span>الأجهزة</span></h2><div class="chart-box sm" id="b1"><canvas id="c2"></canvas></div></div>
        <div class="card"><h2><span>أكثر الصفحات مشاهدة</span></h2><div class="chart-box sm" id="b4"><canvas id="c5"></canvas></div></div>
        <div class="card"><h2><span>الأحداث المهمة</span></h2><div class="chart-box sm" id="b5"><canvas id="c6"></canvas></div></div>
      </div>
      <p class="hint">لا تُسجَّل كلمات مرور ولا بيانات شخصية ولا بصمة جهاز. الروبوتات الواضحة وزيارات لوحة التحكم مستبعدة. الأرقام تقريبية بطبيعتها.</p>`;
    lineChart($("#c1"), s.daily, "both");
    const EV = { open_register: "فتح التسجيلات", open_ad: "فتح إعلان", external_click: "رابط خارجي", open_games: "شحن الألعاب" };
    const PG = {};
    s.top_pages.forEach((p) => { PG[p.name] = PAGE_AR[p.name.replace(/^[/#]+/, "").split("/")[0]] || (p.name === "/" ? "الرئيسية" : p.name); });
    const put = (id, cv, items, fn, map) => items.length ? fn($(cv), items, map) : noData($(id));
    put("#b1", "#c2", s.devices, donut, DEVICE_AR);
    put("#b4", "#c5", s.top_pages, bars, PG); put("#b5", "#c6", s.events, bars, EV);
    $("#rangeTabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { days = +b.dataset.d; load(); } });
  }
  await load();
}
