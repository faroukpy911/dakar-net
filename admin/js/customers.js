/* لوحة التحكم — زبائن المتجر: بحث، عدد الطلبات والإنفاق، الزبون المميز (VIP) والخصم الخاص */
import { sb, $, esc, ico, toast, guard, dbError, openModal, nf, fmtDateTime, debounce, tone, download, toCSV } from "./core.js";
import { ORDER_ST } from "./orders.js";

const dzd = (n) => `${nf(n)} دج`;

export default async function customers(view, { can }) {
  const isAdmin = can("admin");
  let all = [], agg = {};
  view.innerHTML = `<div class="stats" id="cStats"></div>
    <div class="card"><div class="toolbar"><div class="grow"><input type="search" id="cS" placeholder="بحث بالاسم أو الهاتف…" aria-label="بحث"></div>
      <select id="cF" aria-label="التصفية"><option value="">كل الزبائن</option><option value="vip">المميزون فقط</option><option value="repeat">زبائن متكررون</option></select>
      <button class="btn btn-ghost" id="cCsv">${ico("download")} تصدير CSV</button></div></div>
    <div class="card"><div id="cList"></div></div>`;

  async function load() {
    const [c, o] = await Promise.all([
      guard(sb.from("dk_customers").select("*").order("created_at", { ascending: false }).limit(2000)),
      guard(sb.from("dk_orders").select("customer_id,total,status,created_at").limit(10000)),
    ]);
    all = c.data; agg = {};
    for (const x of o.data) {
      const a = (agg[x.customer_id] ||= { n: 0, spent: 0, last: null });
      if (x.status !== "cancelled") a.n++;
      if (x.status === "completed") a.spent += x.total;
      if (!a.last || x.created_at > a.last) a.last = x.created_at;
    }
    const vip = all.filter((x) => x.is_vip).length, rep = all.filter((x) => (agg[x.id]?.n || 0) > 1).length;
    $("#cStats").innerHTML = [["s-blue", "users", all.length, "إجمالي الزبائن"], ["s-gold", "star", vip, "زبائن مميزون"], ["s-green", "cart", rep, "زبائن متكررون"]]
      .map(([cl, ic, v, l]) => `<div class="stat ${cl}">${ico(ic)}<div><b>${nf(v)}</b><small>${l}</small></div></div>`).join("");
    draw();
  }

  const filtered = () => {
    const q = $("#cS").value.trim().toLowerCase(), f = $("#cF").value;
    return all.filter((x) => (!q || x.name.toLowerCase().includes(q) || x.phone.includes(q.replace(/\s/g, "")))
      && (!f || (f === "vip" ? x.is_vip : (agg[x.id]?.n || 0) > 1)));
  };
  function draw() {
    const L = filtered();
    $("#cList").innerHTML = L.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الزبون</th><th>الولاية</th><th>الطلبات</th><th>إجمالي المشتريات</th><th>الحالة</th><th></th></tr></thead><tbody>${L.map((x) => {
      const a = agg[x.id] || { n: 0, spent: 0 };
      return `<tr data-id="${x.id}"><td><b>${esc(x.name)}</b><div class="t-sub" dir="ltr">${esc(x.phone)}</div></td><td>${esc(x.wilaya || "—")}</td><td>${a.n}</td><td>${dzd(a.spent)}</td>
        <td>${x.is_vip ? `<span class="badge tn-gold">مميز ${x.discount_percent > 0 ? `· خصم ${x.discount_percent}%` : ""}</span>` : '<span class="badge tn-off">عادي</span>'}</td>
        <td class="row-acts"><button class="btn btn-ghost btn-sm" data-open>${ico("edit")} فتح</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/${x.phone.replace(/\D/g, "")}">${ico("phone")} واتساب</a></td></tr>`;
    }).join("")}</tbody></table></div>` : `<div class="empty">${ico("users")}<p>${all.length ? "لا توجد نتائج" : "لا يوجد زبائن بعد — يُضاف الزبون تلقائياً عند أول طلب"}</p></div>`;
  }

  async function open(id) {
    const x = all.find((c) => c.id === id);
    const { data: ords } = await guard(sb.from("dk_orders").select("id,ref,status,total,created_at").eq("customer_id", id).order("created_at", { ascending: false }).limit(20));
    const m = openModal(`<h3>${esc(x.name)} <span dir="ltr" class="t-sub">${esc(x.phone)}</span></h3><form class="form" novalidate>
      <div class="grid2"><label>الاسم<input name="name" maxlength="80" value="${esc(x.name)}"></label><label>الولاية<input name="wilaya" maxlength="40" value="${esc(x.wilaya)}"></label></div>
      <div class="card"><label class="chk"><input type="checkbox" name="vip" ${x.is_vip ? "checked" : ""} ${isAdmin ? "" : "disabled"}> زبون مميز (VIP)</label>
        <label>نسبة الخصم الخاص % (يُطبَّق تلقائياً على كل طلباته الجديدة)<input type="number" name="disc" min="0" max="50" step="0.5" value="${x.discount_percent}" ${isAdmin ? "" : "disabled"}></label>
        ${isAdmin ? '<p class="hint">الخصم يعمل فقط للزبون المميز. الحد الأقصى 50%.</p>' : '<p class="hint">تعديل الزبون المميز والخصم للمدير فقط.</p>'}</div>
      <label>ملاحظات داخلية<textarea name="notes" rows="2" maxlength="1000">${esc(x.notes)}</textarea></label>
      <b>آخر الطلبات</b>${ords.length ? `<div class="list">${ords.map((o) => `<a class="item" href="#orders"><div class="grow"><b dir="ltr">${esc(o.ref)}</b><div class="t-sub">${fmtDateTime(o.created_at)}</div></div><b>${dzd(o.total)}</b><span class="badge tn-${tone(o.status)}">${ORDER_ST[o.status]}</span></a>`).join("")}</div>` : '<p class="muted">لا طلبات</p>'}
      <p class="form-err" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">حفظ</button><button type="button" class="btn btn-ghost" data-close>إغلاق</button></div></form>`, { wide: true });
    $("form", m.el).addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target, err = $(".form-err", m.el);
      const v = { name: f.name.value.trim(), wilaya: f.wilaya.value.trim() || null, notes: f.notes.value.trim() || null };
      if (v.name.length < 3) { err.textContent = "اكتب اسم الزبون"; return; }
      if (isAdmin) {
        const d = parseFloat(f.disc.value) || 0;
        if (d < 0 || d > 50) { err.textContent = "الخصم بين 0 و 50%"; return; }
        v.is_vip = f.vip.checked; v.discount_percent = v.is_vip ? d : 0;
      }
      try { await guard(sb.from("dk_customers").update(v).eq("id", id), "تم الحفظ"); m.close(); load(); } catch (ex) { err.textContent = dbError(ex); }
    });
  }

  $("#cS").addEventListener("input", debounce(draw, 200)); $("#cF").addEventListener("change", draw);
  $("#cCsv").addEventListener("click", () => {
    const rows = filtered().map((x) => ({ name: x.name, phone: x.phone, wilaya: x.wilaya || "", orders: agg[x.id]?.n || 0, spent: agg[x.id]?.spent || 0, vip: x.is_vip ? "نعم" : "لا", discount: x.discount_percent }));
    download(`dakar-customers-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(rows), "text/csv;charset=utf-8"); toast(`تم تصدير ${nf(rows.length)} زبون`);
  });
  view.addEventListener("click", (e) => { const tr = e.target.closest("tr[data-id]"); if (tr && e.target.closest("[data-open]")) open(tr.dataset.id); });
  await load();
}
