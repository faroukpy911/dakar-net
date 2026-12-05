/* لوحة التحكم — طلبات المتجر: عرض وفلترة وتأكيد (خصم المخزون) وإلغاء (إرجاعه) وطباعة وتصدير */
import { sb, $, $$, esc, ico, toast, guard, dbError, openModal, confirmBox, nf, fmtDateTime, debounce, tone, download, toCSV } from "./core.js";

export const ORDER_ST = { new: "جديد", confirmed: "مؤكد", shipped: "قيد التوصيل", completed: "مكتمل", cancelled: "ملغى" };
const NEXT = { new: [["confirmed", "تأكيد الطلب", "btn-primary"]], confirmed: [["shipped", "تم الشحن", "btn-primary"], ["completed", "تم التسليم", "btn-y"]], shipped: [["completed", "تم التسليم", "btn-y"]] };
const CAN_CANCEL = ["new", "confirmed", "shipped"];
const dzd = (n) => `${nf(n)} دج`;
const PAGE = 25;
const waHref = (o, txt) => `https://wa.me/${String(o.customer_phone).replace(/\D/g, "")}?text=${encodeURIComponent(txt)}`;
const waText = (o) => `مرحباً ${o.customer_name}، معك Dakar.net بخصوص طلبك ${o.ref}${o.status === "confirmed" ? " — تم تأكيد طلبك وسنرتب التسليم." : o.status === "shipped" ? " — طلبك في الطريق إليك." : o.status === "completed" ? " — شكراً لثقتك بنا." : "."}`;

export default async function orders(view, { can, refreshBell }) {
  const q = { page: 0, status: "", search: "", from: "", to: "" };
  view.innerHTML = `
    <div class="stats" id="oStats"></div>
    <div class="card"><div class="toolbar">
      <div class="grow"><input type="search" id="oS" placeholder="بحث برقم الطلب أو الاسم أو الهاتف…" aria-label="بحث"></div>
      <select id="oSt" aria-label="الحالة"><option value="">كل الحالات</option>${Object.entries(ORDER_ST).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      <label class="t-sub">من <input type="date" id="oF"></label><label class="t-sub">إلى <input type="date" id="oT"></label>
      <button class="btn btn-ghost" id="oCsv">${ico("download")} تصدير CSV</button>
    </div></div>
    <div class="card"><div id="oList"></div><div class="pager" id="oPager"></div></div>`;
  let rows = {};

  async function stats() {
    const { data } = await guard(sb.from("dk_orders").select("status,total").limit(5000));
    const by = (s) => data.filter((o) => o.status === s);
    const rev = by("completed").reduce((a, o) => a + o.total, 0);
    const card = (cl, ic, v, l, st) => `<a class="stat ${cl}" href="#orders" data-st="${st}">${ico(ic)}<div><b>${v}</b><small>${l}</small></div></a>`;
    $("#oStats").innerHTML = card("s-red", "inbox", nf(by("new").length), "طلبات جديدة", "new") + card("s-blue", "clock", nf(by("confirmed").length + by("shipped").length), "قيد المعالجة", "confirmed")
      + card("s-green", "cart", nf(by("completed").length), "طلبات مكتملة", "completed") + card("s-gold", "chart", dzd(rev), "الإيرادات (المكتملة فقط)", "completed");
  }

  async function load() {
    const box = $("#oList");
    box.innerHTML = '<div class="skeleton"></div><br><div class="skeleton" style="width:80%"></div>';
    let r = sb.from("dk_orders").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(q.page * PAGE, q.page * PAGE + PAGE - 1);
    if (q.status) r = r.eq("status", q.status);
    if (q.from) r = r.gte("created_at", new Date(q.from + "T00:00:00").toISOString());
    if (q.to) r = r.lte("created_at", new Date(q.to + "T23:59:59").toISOString());
    if (q.search) { const s = q.search.replace(/[%_,()*]/g, " ").trim(); if (s) r = r.or(`ref.ilike.%${s}%,customer_name.ilike.%${s}%,customer_phone.ilike.%${s}%`); }
    const { data, count, error } = await r;
    if (error) { toast(dbError(error), "err"); box.innerHTML = `<div class="empty">${esc(dbError(error))}</div>`; return; }
    rows = Object.fromEntries(data.map((o) => [o.id, o]));
    box.innerHTML = data.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الطلب</th><th>الزبون</th><th>المجموع</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead><tbody>${data.map((o) => `<tr data-id="${o.id}">
      <td dir="ltr"><b>${esc(o.ref)}</b></td><td><b>${esc(o.customer_name)}</b><div class="t-sub" dir="ltr">${esc(o.customer_phone)}${o.wilaya ? ` · <span dir="rtl">${esc(o.wilaya)}</span>` : ""}</div></td>
      <td><b>${dzd(o.total)}</b>${o.discount ? `<div class="t-sub">خصم ${dzd(o.discount)}</div>` : ""}</td><td>${fmtDateTime(o.created_at)}</td>
      <td><span class="badge tn-${tone(o.status)}">${ORDER_ST[o.status]}</span></td>
      <td class="row-acts"><button class="btn btn-ghost btn-sm" data-open>${ico("eye")} فتح</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href="${esc(waHref(o, waText(o)))}">${ico("phone")} واتساب</a></td></tr>`).join("")}</tbody></table></div>`
      : `<div class="empty">${ico("cart")}<p>لا توجد طلبات${q.status || q.search || q.from || q.to ? " مطابقة" : " بعد — ستظهر هنا عندما يطلب الزبائن من المتجر"}</p></div>`;
    const pages = Math.ceil((count || 0) / PAGE);
    $("#oPager").innerHTML = pages > 1 ? `<button class="btn btn-ghost btn-sm" ${q.page ? "" : "disabled"} data-p="-1">السابق</button><span class="muted">${q.page + 1} / ${pages}</span><button class="btn btn-ghost btn-sm" ${q.page + 1 < pages ? "" : "disabled"} data-p="1">التالي</button>` : "";
  }

  async function open(id) {
    const [{ data: o }, { data: items }] = await Promise.all([
      guard(sb.from("dk_orders").select("*").eq("id", id).single()),
      guard(sb.from("dk_order_items").select("*").eq("order_id", id).order("name")),
    ]);
    const acts = (NEXT[o.status] || []).map(([s, l, c]) => `<button class="btn ${c}" data-set="${s}">${l}</button>`).join("") + (CAN_CANCEL.includes(o.status) ? `<button class="btn btn-danger" data-set="cancelled">إلغاء الطلب</button>` : "");
    const m = openModal(`<h3>طلب <span dir="ltr">${esc(o.ref)}</span> <span class="badge tn-${tone(o.status)}">${ORDER_ST[o.status]}</span></h3>
      <div class="form">
        <p><b>${esc(o.customer_name)}</b> — <span dir="ltr">${esc(o.customer_phone)}</span></p>
        <p class="t-sub">${o.wilaya ? esc(o.wilaya) + " — " : ""}${esc(o.address || "")}${o.note ? `<br>ملاحظة الزبون: ${esc(o.note)}` : ""}<br>${fmtDateTime(o.created_at)}</p>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>المنتج</th><th>السعر</th><th>الكمية</th><th>الإجمالي</th></tr></thead><tbody>${items.map((i) => `<tr><td>${esc(i.name)}<div class="t-sub" dir="ltr">${esc(i.sku)}</div></td><td>${dzd(i.unit_price)}</td><td>${i.qty}</td><td>${dzd(i.line_total)}</td></tr>`).join("")}</tbody></table></div>
        <div class="card"><p>المجموع الفرعي: <b>${dzd(o.subtotal)}</b></p>${o.discount ? `<p>الخصم: <b>${dzd(o.discount)}</b></p>` : ""}<p>الإجمالي: <b>${dzd(o.total)}</b></p>
          <p class="t-sub">${o.stock_deducted ? "✔ تم خصم المخزون" : "لم يُخصم المخزون بعد — يُخصم عند التأكيد"}</p></div>
        <label>ملاحظة داخلية (لا يراها الزبون)<textarea id="oNote" rows="2" maxlength="1000">${esc(o.admin_note)}</textarea></label>
        <p class="form-err" role="alert" id="oErr"></p>
        <div class="actions">${acts}<button class="btn btn-ghost" id="oSave">حفظ الملاحظة</button>
          <a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="${esc(waHref(o, waText(o)))}">${ico("phone")} واتساب</a><button class="btn btn-ghost" id="oPrint">${ico("file")} طباعة</button></div></div>`, { wide: true });
    const err = $("#oErr", m.el);
    $("#oSave", m.el).addEventListener("click", async () => {
      try { await guard(sb.from("dk_orders").update({ admin_note: $("#oNote", m.el).value.trim() || null }).eq("id", o.id), "تم حفظ الملاحظة"); } catch { /* */ }
    });
    $("#oPrint", m.el).addEventListener("click", () => printOrder(o, items));
    $$("[data-set]", m.el).forEach((b) => b.addEventListener("click", async () => {
      const s = b.dataset.set;
      if (s === "cancelled" && !await confirmBox(o.stock_deducted ? "سيُلغى الطلب وتُعاد الكميات إلى المخزون. متابعة؟" : "إلغاء هذا الطلب؟", { okText: "إلغاء الطلب", danger: true })) return;
      b.disabled = true; err.textContent = "";
      const { error } = await sb.rpc("dk_set_order_status", { p_id: o.id, p_status: s });
      if (error) { err.textContent = dbError(error); b.disabled = false; return; }
      toast(`تم تغيير الحالة إلى «${ORDER_ST[s]}»`); m.close(); load(); stats();
    }));
  }

  function printOrder(o, items) {
    const w = window.open("", "_blank", "width=800,height=900"); if (!w) return toast("اسمح بالنوافذ المنبثقة للطباعة", "err");
    w.document.write(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${esc(o.ref)}</title><style>body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#111}h1{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #999;padding:8px;text-align:right}.t{font-size:18px;font-weight:700}small{color:#555}</style>
      <h1>Dakar.net — طلب ${esc(o.ref)}</h1><small>${esc(fmtDateTime(o.created_at))} — ${esc(ORDER_ST[o.status])}</small>
      <p><b>${esc(o.customer_name)}</b><br><span dir="ltr">${esc(o.customer_phone)}</span><br>${esc(o.wilaya || "")} ${esc(o.address || "")}</p>
      <table><tr><th>المنتج</th><th>السعر</th><th>الكمية</th><th>الإجمالي</th></tr>${items.map((i) => `<tr><td>${esc(i.name)} <small>${esc(i.sku)}</small></td><td>${dzd(i.unit_price)}</td><td>${i.qty}</td><td>${dzd(i.line_total)}</td></tr>`).join("")}</table>
      ${o.discount ? `<p>الخصم: ${dzd(o.discount)}</p>` : ""}<p class="t">الإجمالي: ${dzd(o.total)}</p>${o.note ? `<p>ملاحظة: ${esc(o.note)}</p>` : ""}<script>onload=()=>print()<\/script></html>`);
    w.document.close();
  }

  async function exportCsv() {
    let r = sb.from("dk_orders").select("ref,created_at,status,customer_name,customer_phone,wilaya,address,subtotal,discount,total").order("created_at", { ascending: false }).limit(5000);
    if (q.status) r = r.eq("status", q.status);
    const { data, error } = await r;
    if (error) return toast(dbError(error), "err");
    download(`dakar-orders-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(data.map((o) => ({ ...o, status: ORDER_ST[o.status] }))), "text/csv;charset=utf-8");
    toast(`تم تصدير ${nf(data.length)} طلب`);
  }

  const reload = () => { q.page = 0; load(); };
  $("#oS").addEventListener("input", debounce((e) => { q.search = e.target.value.trim(); reload(); }, 300));
  $("#oSt").addEventListener("change", (e) => { q.status = e.target.value; reload(); });
  $("#oF").addEventListener("change", (e) => { q.from = e.target.value; reload(); });
  $("#oT").addEventListener("change", (e) => { q.to = e.target.value; reload(); });
  $("#oCsv").addEventListener("click", exportCsv);
  view.addEventListener("click", (e) => {
    const st = e.target.closest("[data-st]"); if (st) { e.preventDefault(); q.status = st.dataset.st; $("#oSt").value = q.status; return reload(); }
    const p = e.target.closest("[data-p]"); if (p) { q.page += +p.dataset.p; return load(); }
    const tr = e.target.closest("tr[data-id]"); if (tr && e.target.closest("[data-open]")) open(tr.dataset.id);
  });
  await Promise.all([stats(), load()]);
  sb.from("dk_notifications").update({ is_read: true }).eq("type", "store_order").eq("is_read", false).then(() => refreshBell?.(), () => {});
}
