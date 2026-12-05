/* لوحة التحكم — إحصائيات المتجر والأكثر مبيعاً (من الدالة dk_store_stats؛ الإيراد = الطلبات المكتملة فقط) */
import { sb, $, esc, ico, nf, guard } from "./core.js";
import { ORDER_ST } from "./orders.js";

const dzd = (n) => `${nf(n)} دج`;
const PAL = ["#2f8bff", "#ffc21a", "#25d366", "#a855f7", "#ff6b3d", "#14b8a6", "#94a3b8", "#f43f5e"];
const charts = [];
const kill = () => { while (charts.length) charts.pop().destroy(); };

function theme() {
  const light = document.documentElement.dataset.theme === "light";
  Chart.defaults.color = light ? "#4b5d8a" : "#9db3e6";
  Chart.defaults.font.family = "Cairo, sans-serif";
  Chart.defaults.borderColor = light ? "rgba(30,80,200,.12)" : "rgba(110,165,255,.15)";
}

export default async function storestats(view) {
  let days = 30;
  view.innerHTML = `<div class="tabs" id="ssTabs">${[[7, "7 أيام"], [30, "30 يوماً"], [90, "90 يوماً"]].map(([d, l]) => `<button data-d="${d}" class="${d === days ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="ssBody"><div class="empty">جارٍ التحميل…</div></div>`;
  $("#ssTabs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-d]"); if (!b) return;
    days = +b.dataset.d; for (const x of $("#ssTabs").children) x.classList.toggle("on", x === b); load();
  });

  async function load() {
    kill();
    const { data: s } = await guard(sb.rpc("dk_store_stats", { p_days: days }));
    const cards = [
      ["s-green", "cart", dzd(s.revenue), "الإيراد (الطلبات المكتملة)"],
      ["s-blue", "inbox", nf(s.orders_active), "الطلبات (بدون الملغاة)"],
      ["s-gold", "star", dzd(s.avg_order), "متوسط قيمة الطلب"],
      ["s-blue", "users", nf(s.new_customers), "زبائن جدد"],
      ["s-gold", "clock", dzd(s.pending_value), "قيمة الطلبات قيد المعالجة"],
      ["s-red", "x", nf(s.orders_cancelled), "طلبات ملغاة"],
    ];
    const tbl = (head, rows, empty) => rows.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>` : `<div class="empty"><p>${empty}</p></div>`;
    $("#ssBody").innerHTML = `<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">${cards.map(([cl, ic, v, l]) => `<div class="stat ${cl}">${ico(ic)}<div><b style="font-size:1.25rem;white-space:nowrap">${v}</b><small>${l}</small></div></div>`).join("")}</div>
      <div class="grid2"><div class="card"><h3 class="sec-h">الطلبات والإيراد اليومي</h3><div style="height:280px"><canvas id="ssDaily"></canvas></div></div>
        <div class="card"><h3 class="sec-h">توزيع حالات الطلبات</h3>${Object.keys(s.by_status).length ? '<div style="height:280px"><canvas id="ssStatus"></canvas></div>' : '<div class="empty"><p>لا طلبات في هذه الفترة</p></div>'}</div></div>
      <div class="card"><h3 class="sec-h">الأكثر مبيعاً</h3>${tbl(["المنتج", "الكمية", "المبلغ"], s.top_products.map((p) => `<tr><td><b>${esc(p.name)}</b><div class="t-sub" dir="ltr">${esc(p.sku || "")}</div></td><td>${nf(p.qty)}</td><td>${dzd(p.amount)}</td></tr>`), "لا مبيعات في هذه الفترة")}</div>
      <div class="grid2"><div class="card"><h3 class="sec-h">أكثر الولايات طلباً</h3>${tbl(["الولاية", "الطلبات"], s.top_wilayas.map((w) => `<tr><td>${esc(w.name)}</td><td>${nf(w.count)}</td></tr>`), "لا بيانات")}</div>
        <div class="card"><h3 class="sec-h">أفضل الزبائن</h3>${tbl(["الزبون", "الطلبات", "المشتريات"], s.top_customers.map((c) => `<tr><td><b>${esc(c.name)}</b><div class="t-sub" dir="ltr">${esc(c.phone)}</div></td><td>${nf(c.orders)}</td><td>${dzd(c.spent)}</td></tr>`), "لا بيانات")}</div></div>
      <div class="card"><h3 class="sec-h">منتجات قاربت على النفاد <a class="btn btn-ghost btn-sm" href="#store">${ico("cart")} إدارة المنتجات</a></h3>${tbl(["المنتج", "المتوفر"], s.low_stock.map((p) => `<tr><td><b>${esc(p.name)}</b><div class="t-sub" dir="ltr">${esc(p.sku || "")}</div></td><td>${p.quantity <= 0 ? '<span class="badge tn-bad">نفد</span>' : `<span class="badge tn-warn">${nf(p.quantity)}</span>`}</td></tr>`), "المخزون جيد")}</div>`;
    theme();
    const labels = s.daily.map((d) => d.day.slice(5));
    charts.push(new Chart($("#ssDaily"), {
      data: { labels, datasets: [
        { type: "bar", label: "الإيراد (دج)", data: s.daily.map((d) => d.revenue), backgroundColor: "rgba(47,139,255,.55)", borderRadius: 6, yAxisID: "y" },
        { type: "line", label: "عدد الطلبات", data: s.daily.map((d) => d.orders), borderColor: "#ffc21a", tension: .3, pointRadius: s.daily.length > 40 ? 0 : 3, yAxisID: "y1" },
      ] },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false }, scales: { y: { beginAtZero: true }, y1: { beginAtZero: true, position: "right", grid: { drawOnChartArea: false }, ticks: { precision: 0 } }, x: { ticks: { maxTicksLimit: 8 } } } },
    }));
    const st = Object.entries(s.by_status);
    if (st.length) charts.push(new Chart($("#ssStatus"), {
      type: "doughnut",
      data: { labels: st.map(([k]) => ORDER_ST[k] || k), datasets: [{ data: st.map(([, v]) => v), backgroundColor: PAL, borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: "62%", plugins: { legend: { position: "bottom", labels: { boxWidth: 12 } } } },
    }));
  }
  load();
}
