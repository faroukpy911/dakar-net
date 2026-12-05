/* إدارة المتجر: المنتجات + التصنيفات (كل شيء من قاعدة البيانات، لا بيانات ثابتة في الكود) */
import { sb, $, $$, esc, ico, toast, guard, dbError, openModal, confirmBox, nf, mediaUrl, uploadFile, compressImage, debounce, tone } from "./core.js";
import { MEDIA_BUCKET } from "../../js/supabase-config.js";

export const AV_LABEL = { available: "متوفر", limited: "كمية محدودة", out_of_stock: "نفد المخزون", unavailable: "غير متوفر مؤقتاً", hidden: "مخفي", archived: "مؤرشف" };
const STATUS_CHOICES = [
  ["available", "متوفر (تلقائي حسب الكمية)"], ["limited", "كمية محدودة"], ["out_of_stock", "نفد المخزون"],
  ["unavailable", "غير متوفر مؤقتاً"], ["hidden", "مخفي عن الزوار"],
];
const PAGE = 12;
const dzd = (n) => `${nf(n)} دج`;
const num = (v) => (v === "" || v == null ? null : Number(v));

/* ====================== المنتجات ====================== */
export async function products(view, { can }) {
  const { data: cats } = await guard(sb.from("dk_product_categories").select("id,name,active").order("sort_order"));
  const catName = Object.fromEntries(cats.map((c) => [c.id, c.name]));
  const q = { page: 0, search: "", cat: "", av: "" };

  view.innerHTML = `
    <div class="card"><div class="toolbar">
      <div class="grow"><input type="search" id="fSearch" placeholder="بحث بالاسم أو SKU…" aria-label="بحث"></div>
      <select id="fCat" aria-label="التصنيف"><option value="">كل التصنيفات</option>${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
      <select id="fAv" aria-label="الحالة"><option value="">كل الحالات</option>${Object.entries(AV_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      ${can("admin") ? `<button class="btn btn-ghost" id="cfgBtn">${ico("gear")} إعدادات المتجر</button>` : ""}
      <button class="btn btn-y" id="addBtn">${ico("plus")} إضافة منتج</button>
    </div></div>
    <div class="card"><div id="tbl"></div><div class="pager" id="pager"></div></div>`;

  let rows = {};
  async function load() {
    const tbl = $("#tbl");
    tbl.innerHTML = '<div class="skeleton"></div><br><div class="skeleton" style="width:80%"></div>';
    let r = sb.from("dk_products").select("*, dk_product_images(id,path,sort_order)", { count: "exact" })
      .order("created_at", { ascending: false }).range(q.page * PAGE, q.page * PAGE + PAGE - 1);
    if (q.cat) r = r.eq("category_id", q.cat);
    if (q.av) r = r.eq("availability", q.av);
    if (q.search) { const s = q.search.replace(/[%_,()*]/g, " ").trim(); if (s) r = r.or(`name.ilike.%${s}%,sku.ilike.%${s}%`); }
    const { data, count, error } = await r;
    if (error) { toast(dbError(error), "err"); tbl.innerHTML = `<div class="empty">${esc(dbError(error))}</div>`; return; }
    rows = Object.fromEntries(data.map((d) => [d.id, d]));
    if (!data.length) {
      tbl.innerHTML = `<div class="empty">${ico("box")}<p>${q.search || q.cat || q.av ? "لا توجد منتجات مطابقة." : "لا توجد منتجات بعد. اضغط «إضافة منتج» لإضافة أول منتج."}</p></div>`;
      $("#pager").innerHTML = ""; return;
    }
    tbl.innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>الصورة</th><th>المنتج</th><th>التصنيف</th><th>السعر</th><th>الكمية</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${data.map(row).join("")}</tbody></table></div>`;
    const pages = Math.ceil(count / PAGE);
    $("#pager").innerHTML = pages > 1 ? `<button class="btn btn-ghost btn-sm" ${q.page ? "" : "disabled"} data-p="-1">السابق</button><span class="muted">${q.page + 1} / ${pages} (${count})</span><button class="btn btn-ghost btn-sm" ${q.page + 1 < pages ? "" : "disabled"} data-p="1">التالي</button>` : `<span class="muted">${count} منتج</span>`;
  }
  const mainImg = (p) => [...(p.dk_product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.path;
  const row = (p) => `<tr data-id="${p.id}">
    <td>${mainImg(p) ? `<img class="thumb" loading="lazy" src="${esc(mediaUrl(mainImg(p)))}" alt="">` : '<div class="thumb"></div>'}</td>
    <td><div class="t-title">${esc(p.name)}</div><div class="t-sub" dir="ltr">${esc(p.sku)}${p.brand ? " · " + esc(p.brand) : ""}</div>
      ${p.is_featured ? '<span class="badge tn-gold">مميز</span> ' : ""}${p.is_new ? '<span class="badge tn-info">جديد</span>' : ""}</td>
    <td>${esc(catName[p.category_id] || "—")}</td>
    <td><b>${dzd(p.price)}</b>${p.discount_percent ? `<div class="t-sub"><s>${dzd(p.old_price)}</s> · <span dir="ltr">-${p.discount_percent}%</span></div>` : ""}</td>
    <td>${nf(p.quantity)}</td>
    <td><span class="badge tn-${tone(p.availability)}">${AV_LABEL[p.availability]}</span></td>
    <td><div class="row-acts">
      <button class="btn btn-ghost btn-sm" data-a="edit" title="تعديل">${ico("edit")}</button>
      ${p.status === "hidden" ? `<button class="btn btn-ghost btn-sm" data-a="show" title="إظهار">إظهار</button>` : p.status !== "archived" ? `<button class="btn btn-ghost btn-sm" data-a="hide" title="إخفاء">إخفاء</button>` : `<button class="btn btn-ghost btn-sm" data-a="unarchive">استرجاع</button>`}
      ${p.status !== "archived" ? `<button class="btn btn-ghost btn-sm" data-a="archive" title="أرشفة">${ico("archive")}</button>` : ""}
      ${can("admin") ? `<button class="btn btn-danger btn-sm" data-a="delete" title="حذف">${ico("trash")}</button>` : ""}
    </div></td></tr>`;

  $("#tbl").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const p = rows[b.closest("tr").dataset.id];
    const setStatus = async (status, msg) => { await guard(sb.from("dk_products").update({ status }).eq("id", p.id), msg); load(); };
    switch (b.dataset.a) {
      case "edit": return openForm(p);
      case "hide": return setStatus("hidden", "أُخفي المنتج من المتجر");
      case "show": return setStatus("available", "ظهر المنتج في المتجر");
      case "unarchive": return setStatus("hidden", "استُرجع المنتج (مخفي — اضغط إظهار عند الجاهزية)");
      case "archive": if (await confirmBox(`أرشفة «${p.name}»؟ يختفي من المتجر ويبقى في سجل المبيعات.`, { okText: "أرشفة" })) setStatus("archived", "تمت الأرشفة"); return;
      case "delete":
        if (await confirmBox(`حذف «${p.name}» نهائياً؟ إن كان له طلبات سابقة فلن يُحذف (أرشفه بدلاً من ذلك).`, { danger: true, okText: "حذف نهائي", title: "حذف نهائي" })) {
          try { await guard(sb.from("dk_products").delete().eq("id", p.id), "تم الحذف"); load(); } catch { /* ظهرت الرسالة */ }
        }
    }
  });
  $("#pager").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) { q.page += +b.dataset.p; load(); } });
  $("#fSearch").addEventListener("input", debounce((e) => { q.search = e.target.value.trim(); q.page = 0; load(); }));
  $("#fCat").addEventListener("change", (e) => { q.cat = e.target.value; q.page = 0; load(); });
  $("#fAv").addEventListener("change", (e) => { q.av = e.target.value; q.page = 0; load(); });
  $("#addBtn").addEventListener("click", () => openForm(null));
  $("#cfgBtn")?.addEventListener("click", openSettings);

  /* ---------- إعدادات واجهة المتجر (dk_site_settings.store) ---------- */
  async function openSettings() {
    const { data } = await guard(sb.from("dk_site_settings").select("value").eq("key", "store").maybeSingle());
    const v = data?.value || {}; let banner = v.banner || "";
    const m = openModal(`<h3>إعدادات واجهة المتجر</h3><form class="form" id="sForm" novalidate>
      <label>العبارة تحت العنوان<input name="subtitle" maxlength="120" value="${esc(v.subtitle || "")}" placeholder="كل ما تحتاجه من عالم التقنية في مكان واحد"></label>
      <div class="grid3"><label>ميزة 1<input name="t0" maxlength="40" value="${esc(v.trust?.[0] || "")}" placeholder="توصيل سريع"></label>
      <label>ميزة 2<input name="t1" maxlength="40" value="${esc(v.trust?.[1] || "")}" placeholder="دعم فني"></label>
      <label>ميزة 3<input name="t2" maxlength="40" value="${esc(v.trust?.[2] || "")}" placeholder="طلب سهل وآمن"></label></div>
      <p class="hint">اكتب فقط ما تلتزم به فعلاً (مثلاً لا تكتب «توصيل سريع» إن لم يكن متاحاً). اترك الحقل فارغاً لاستعمال النص الافتراضي.</p>
      <div class="drop"><img id="bPrev" alt="" ${banner ? `src="${esc(mediaUrl(banner))}"` : "hidden"} style="width:120px;height:60px;object-fit:cover;border-radius:8px"><div class="meta"><b>صورة البانر (اختياري)</b><span class="hint">تظهر في ترويسة المتجر. يُفضّل عرضية بخلفية داكنة.</span><input type="file" id="bFile" accept="image/jpeg,image/png,image/webp"><button type="button" class="btn btn-ghost btn-sm" id="bClear">إزالة الصورة</button></div></div>
      <div class="actions"><button class="btn btn-primary" type="submit">حفظ</button><button class="btn btn-ghost" type="button" data-close>إلغاء</button></div></form>`);
    $("#bFile", m.el).addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { banner = await uploadFile(await compressImage(f, { max: 1800 }), "store", "image"); const im = $("#bPrev", m.el); im.src = mediaUrl(banner); im.hidden = false; } catch (ex) { toast(ex.message, "err"); }
    });
    $("#bClear", m.el).addEventListener("click", () => { banner = ""; $("#bPrev", m.el).hidden = true; });
    $("#sForm", m.el).addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      const value = { subtitle: f.subtitle.value.trim(), trust: [f.t0.value.trim(), f.t1.value.trim(), f.t2.value.trim()], banner };
      try { await guard(sb.from("dk_site_settings").upsert({ key: "store", value }, { onConflict: "key" }), "تم حفظ إعدادات المتجر"); m.close(); } catch { /* ظهرت */ }
    });
  }

  /* ---------- نموذج المنتج ---------- */
  function openForm(p) {
    if (!cats.length) return toast("أضف تصنيفاً أولاً من «تصنيفات المتجر»", "err");
    const v = p || { status: "available", quantity: 0, low_stock_threshold: 3, discount_enabled: false, specs: [], is_featured: false, is_new: false, sort_order: 0, category_id: cats[0].id };
    const original = (p?.dk_product_images || []).slice().sort((a, b) => a.sort_order - b.sort_order);
    let imgs = original.map((i) => ({ id: i.id, path: i.path }));
    let specs = (v.specs || []).map((s) => ({ label: s.label || "", value: s.value || "" }));
    const m = openModal(`
      <h3>${p ? "تعديل منتج" : "إضافة منتج"}</h3>
      <form class="form" id="pForm" novalidate>
        <div class="grid2">
          <label>اسم المنتج *<input name="name" maxlength="200" required value="${esc(v.name || "")}"></label>
          <label>رقم المنتج SKU *<input name="sku" maxlength="60" dir="ltr" required value="${esc(v.sku || "")}"></label>
          <label>التصنيف *<select name="category_id">${cats.map((c) => `<option value="${c.id}" ${c.id === v.category_id ? "selected" : ""}>${esc(c.name)}${c.active ? "" : " (معطّل)"}</option>`).join("")}</select></label>
          <label>العلامة التجارية<input name="brand" maxlength="80" value="${esc(v.brand || "")}" placeholder="AMD، Intel، MSI…"></label>
        </div>
        <label>وصف قصير<input name="short_desc" maxlength="300" value="${esc(v.short_desc || "")}"></label>
        <label>وصف تفصيلي<textarea name="description" rows="5" maxlength="8000">${esc(v.description || "")}</textarea></label>

        <h3 style="margin:6px 0 0">السعر</h3>
        <div class="grid3">
          <label>السعر الحالي (دج) *<input type="number" name="price" min="0" step="1" inputmode="numeric" required value="${v.price ?? ""}"></label>
          <label class="chk" style="align-self:end"><input type="checkbox" name="discount_enabled" ${v.discount_enabled ? "checked" : ""}> تفعيل التخفيض</label>
          <label>السعر القديم (دج)<input type="number" name="old_price" min="1" step="1" inputmode="numeric" value="${v.old_price ?? ""}"></label>
        </div>
        <div class="pprice" id="pPrev" aria-live="polite"></div>

        <h3 style="margin:6px 0 0">المخزون والحالة</h3>
        <div class="grid3">
          <label>الكمية المتوفرة<input type="number" name="quantity" min="0" step="1" value="${v.quantity ?? 0}"></label>
          <label>حد «كمية محدودة»<input type="number" name="low_stock_threshold" min="0" step="1" value="${v.low_stock_threshold ?? 3}"></label>
          <label>حالة المنتج<select name="status">${STATUS_CHOICES.map(([k, t]) => `<option value="${k}" ${k === v.status ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        </div>
        <p class="hint">«متوفر» تتحول تلقائياً إلى «كمية محدودة» ثم «نفد المخزون» حسب الكمية. اختر «نفد المخزون» أو «مخفي» لفرضها يدوياً.</p>
        <div class="grid2">
          <label class="chk"><input type="checkbox" name="is_featured" ${v.is_featured ? "checked" : ""}> منتج مميز</label>
          <label class="chk"><input type="checkbox" name="is_new" ${v.is_new ? "checked" : ""}> منتج جديد</label>
        </div>

        <h3 style="margin:6px 0 0">الصور <span class="hint">(حتى 8 — الأولى هي الرئيسية — تُضغط تلقائياً WebP)</span></h3>
        <div class="pgal" id="pGal"></div>
        <label>إضافة صور<input type="file" id="pFiles" accept="image/jpeg,image/png,image/webp,image/gif" multiple></label>
        <p class="hint" id="pUp"></p>

        <h3 style="margin:6px 0 0">المواصفات التقنية</h3>
        <div id="pSpecs"></div>
        <button class="btn btn-ghost btn-sm" type="button" id="addSpec">${ico("plus")} إضافة مواصفة</button>

        <p class="form-err" id="pErr" role="alert"></p>
        <div class="actions"><button class="btn btn-primary" type="submit">حفظ</button><button class="btn btn-ghost" type="button" data-close>إلغاء</button></div>
      </form>`, { wide: true });
    const form = $("#pForm", m.el);

    const prev = () => {
      const price = num(form.price.value), old = num(form.old_price.value), on = form.discount_enabled.checked;
      form.old_price.disabled = !on;
      const pct = on && old > price ? Math.round(((old - price) * 1000) / old) / 10 : 0;
      $("#pPrev", m.el).innerHTML = on && pct
        ? `<span class="pct" dir="ltr">-${pct}%</span><span class="now">${dzd(price)}</span><span class="old">${dzd(old)}</span>`
        : `<span class="now">${price != null ? dzd(price) : "—"}</span>` + (on ? '<span class="hint" style="color:#ff9aa8">السعر القديم يجب أن يكون أكبر من الحالي</span>' : "");
    };
    ["price", "old_price", "discount_enabled"].forEach((n) => form.elements[n].addEventListener("input", prev)); prev();

    const gal = () => {
      $("#pGal", m.el).innerHTML = imgs.map((im, i) => `<div class="pi ${i ? "" : "main"}">${i ? "" : '<span class="pm">رئيسية</span>'}<img src="${esc(mediaUrl(im.path))}" alt="">
        <div class="pa"><button type="button" class="btn btn-ghost btn-sm" data-mv="-1" data-i="${i}" ${i ? "" : "disabled"} aria-label="تقديم">${ico("right")}</button><button type="button" class="btn btn-danger btn-sm" data-rm data-i="${i}" aria-label="إزالة">${ico("x")}</button><button type="button" class="btn btn-ghost btn-sm" data-mv="1" data-i="${i}" ${i < imgs.length - 1 ? "" : "disabled"} aria-label="تأخير">${ico("left")}</button></div></div>`).join("")
        || '<span class="hint">لا توجد صور بعد.</span>';
    };
    gal();
    $("#pGal", m.el).addEventListener("click", (e) => {
      const b = e.target.closest("button[data-i]"); if (!b) return; const i = +b.dataset.i;
      if (b.hasAttribute("data-rm")) imgs.splice(i, 1);
      else { const j = i + +b.dataset.mv; [imgs[i], imgs[j]] = [imgs[j], imgs[i]]; }
      gal();
    });
    $("#pFiles", m.el).addEventListener("change", async (e) => {
      const st = $("#pUp", m.el);
      for (const file of e.target.files) {
        if (imgs.length >= 8) { toast("الحد الأقصى 8 صور", "err"); break; }
        try { st.textContent = `جارٍ ضغط ورفع ${file.name}…`; const path = await uploadFile(await compressImage(file), "products", "image"); imgs.push({ path }); gal(); }
        catch (ex) { toast(ex.message, "err"); }
      }
      st.textContent = ""; e.target.value = "";
    });

    const specs$ = () => {
      $("#pSpecs", m.el).innerHTML = specs.map((s, i) => `<div class="specrow"><input data-k="label" data-i="${i}" placeholder="الاسم (مثال: عدد الأنوية)" maxlength="80" value="${esc(s.label)}"><input data-k="value" data-i="${i}" placeholder="القيمة (مثال: 8)" maxlength="200" value="${esc(s.value)}"><button type="button" class="btn btn-danger btn-sm" data-rs="${i}" aria-label="حذف">${ico("x")}</button></div>`).join("");
    };
    specs$();
    $("#pSpecs", m.el).addEventListener("input", (e) => { const t = e.target; if (t.dataset.k) specs[+t.dataset.i][t.dataset.k] = t.value; });
    $("#pSpecs", m.el).addEventListener("click", (e) => { const b = e.target.closest("[data-rs]"); if (b) { specs.splice(+b.dataset.rs, 1); specs$(); } });
    $("#addSpec", m.el).addEventListener("click", () => { if (specs.length >= 40) return; specs.push({ label: "", value: "" }); specs$(); });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const g = (n) => form.elements[n].value.trim();
      const on = form.discount_enabled.checked, price = num(g("price")), old = num(g("old_price"));
      const o = {
        name: g("name"), sku: g("sku"), category_id: g("category_id"), brand: g("brand") || null,
        short_desc: g("short_desc") || null, description: form.description.value.trim() || null,
        price, discount_enabled: on, old_price: old, quantity: num(g("quantity")) ?? 0, low_stock_threshold: num(g("low_stock_threshold")) ?? 3,
        status: g("status"), is_featured: form.is_featured.checked, is_new: form.is_new.checked,
        specs: specs.map((s) => ({ label: s.label.trim(), value: s.value.trim() })).filter((s) => s.label && s.value),
      };
      const err = o.name.length < 3 ? "اسم المنتج قصير (3 أحرف على الأقل)"
        : !o.sku ? "رقم المنتج SKU مطلوب"
        : price == null || !Number.isInteger(price) || price < 0 ? "السعر الحالي غير صالح (عدد صحيح بالدينار)"
        : on && !(old > price) ? "السعر القديم يجب أن يكون أكبر من السعر الحالي"
        : !Number.isInteger(o.quantity) || o.quantity < 0 ? "الكمية غير صالحة" : "";
      $("#pErr", m.el).textContent = err; if (err) return;
      const btn = $("button[type=submit]", form); btn.disabled = true;
      try {
        let id = p?.id;
        if (p) await guard(sb.from("dk_products").update(o).eq("id", id));
        else { const { data } = await guard(sb.from("dk_products").insert(o).select("id").single()); id = data.id; }
        // مزامنة الصور: حذف المُزالة، إعادة ترتيب الباقية، إضافة الجديدة
        const keep = new Set(imgs.filter((i) => i.id).map((i) => i.id));
        const gone = original.filter((i) => !keep.has(i.id));
        if (gone.length) {
          await guard(sb.from("dk_product_images").delete().in("id", gone.map((i) => i.id)));
          sb.storage.from(MEDIA_BUCKET).remove(gone.map((i) => i.path)).catch(() => {}); // قد يرفض الـ Editor — لا يضر
        }
        for (const [i, im] of imgs.entries()) {
          if (im.id) { const old0 = original.findIndex((x) => x.id === im.id); if (old0 !== i) await guard(sb.from("dk_product_images").update({ sort_order: i }).eq("id", im.id)); }
          else await guard(sb.from("dk_product_images").insert({ product_id: id, path: im.path, sort_order: i }));
        }
        toast(p ? "تم حفظ المنتج" : "تمت إضافة المنتج"); m.close(); load();
      } catch { /* الرسالة ظهرت */ } finally { btn.disabled = false; }
    });
  }
  await load();
}

/* ====================== التصنيفات ====================== */
export async function categories(view, { can }) {
  view.innerHTML = `<div class="card"><div class="toolbar"><div class="grow muted">تصنيفات المتجر تظهر للزوار مرتبة حسب «الترتيب». التعطيل يخفي التصنيف دون حذف منتجاته.</div><button class="btn btn-y" id="addBtn">${ico("plus")} إضافة تصنيف</button></div></div><div class="card"><div id="tbl"></div></div>`;
  let list = [];
  async function load() {
    const [{ data }, { data: pr }] = await Promise.all([
      guard(sb.from("dk_product_categories").select("*").order("sort_order")),
      guard(sb.from("dk_products").select("category_id")),
    ]);
    list = data;
    const cnt = {}; (pr || []).forEach((x) => { cnt[x.category_id] = (cnt[x.category_id] || 0) + 1; });
    $("#tbl").innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>الترتيب</th><th>الاسم</th><th>المجموعة</th><th>الرمز (slug)</th><th>المنتجات</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${list.map((c) => `<tr data-id="${c.id}">
      <td>${c.sort_order}</td><td class="t-title">${esc(c.name)}</td><td>${esc(c.group_name || "—")}</td><td dir="ltr">${esc(c.slug)}</td><td>${nf(cnt[c.id] || 0)}</td>
      <td><span class="badge ${c.active ? "tn-ok" : "tn-off"}">${c.active ? "ظاهر" : "معطّل"}</span></td>
      <td><div class="row-acts"><button class="btn btn-ghost btn-sm" data-a="edit">${ico("edit")}</button><button class="btn btn-ghost btn-sm" data-a="toggle">${c.active ? "تعطيل" : "تفعيل"}</button>${can("admin") ? `<button class="btn btn-danger btn-sm" data-a="delete">${ico("trash")}</button>` : ""}</div></td></tr>`).join("")}</tbody></table></div>`;
  }
  $("#tbl").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const c = list.find((x) => x.id === b.closest("tr").dataset.id);
    if (b.dataset.a === "edit") return form(c);
    if (b.dataset.a === "toggle") { await guard(sb.from("dk_product_categories").update({ active: !c.active }).eq("id", c.id), c.active ? "عُطّل التصنيف" : "فُعّل التصنيف"); return load(); }
    if (await confirmBox(`حذف التصنيف «${c.name}»؟ لا يمكن حذف تصنيف فيه منتجات (عطّله بدلاً من ذلك).`, { danger: true, okText: "حذف" })) {
      const { error } = await sb.from("dk_product_categories").delete().eq("id", c.id);
      if (error) toast(/foreign key|23503/i.test(error.message) ? "لا يمكن حذف تصنيف يحتوي منتجات — عطّله بدلاً من ذلك" : dbError(error), "err");
      else { toast("تم الحذف"); load(); }
    }
  });
  $("#addBtn").addEventListener("click", () => form(null));
  function form(c) {
    const v = c || { name: "", slug: "", group_name: "", sort_order: (list.at(-1)?.sort_order || 0) + 1, active: true };
    const m = openModal(`<h3>${c ? "تعديل" : "إضافة"} تصنيف</h3><form class="form" id="cForm" novalidate>
      <label>اسم التصنيف *<input name="name" maxlength="80" required value="${esc(v.name)}"></label>
      <div class="grid2"><label>المجموعة (للقائمة الجانبية)<input name="group_name" maxlength="60" value="${esc(v.group_name || "")}" placeholder="قطع الحاسوب"></label>
      <label>الرمز slug (أحرف لاتينية)<input name="slug" dir="ltr" maxlength="40" value="${esc(v.slug)}" placeholder="auto"></label></div>
      <div class="grid2"><label>الترتيب<input type="number" name="sort_order" value="${v.sort_order}"></label><label class="chk" style="align-self:end"><input type="checkbox" name="active" ${v.active ? "checked" : ""}> ظاهر في المتجر</label></div>
      <p class="form-err" id="cErr" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">حفظ</button><button class="btn btn-ghost" type="button" data-close>إلغاء</button></div></form>`);
    $("#cForm", m.el).addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      const o = { name: f.name.value.trim(), group_name: f.group_name.value.trim() || null, slug: f.slug.value.trim().toLowerCase() || `cat-${Math.random().toString(36).slice(2, 8)}`, sort_order: +f.sort_order.value || 0, active: f.active.checked };
      const err = o.name.length < 2 ? "الاسم قصير" : !/^[a-z0-9-]{2,40}$/.test(o.slug) ? "الرمز: أحرف لاتينية صغيرة وأرقام وشرطة (2–40)" : "";
      $("#cErr", m.el).textContent = err; if (err) return;
      try { await guard(c ? sb.from("dk_product_categories").update(o).eq("id", c.id) : sb.from("dk_product_categories").insert(o), "تم الحفظ"); m.close(); load(); } catch { /* ظهرت */ }
    });
  }
  await load();
}
