/* لوحة التحكم — صفحة «التصميم والتطوير»: المشاريع • خدمات الصفحة • طلبات المشاريع • محتوى الصفحة */
import { sb, state, $, $$, esc, ico, toast, guard, dbError, openModal, confirmBox, nf, fmtDateTime, mediaUrl, uploadFile, compressImage, debounce } from "./core.js";

const ICONS = { globe: "موقع ويب", smartphone: "هاتف", monitor: "سطح المكتب", "code-xml": "برمجة", palette: "تصميم", printer: "طباعة", "shield-check": "حماية", briefcase: "أعمال", zap: "سرعة", sparkles: "إبداع" };
const ST = { new: "جديد", review: "قيد المراجعة", contacted: "تم التواصل", done: "مكتمل", rejected: "مرفوض" };
const ST_CLS = { new: "warn", review: "info", contacted: "info", done: "ok", rejected: "bad" };
const cleanList = (s) => String(s || "").split(/[,،\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 20);
const waHref = (r, txt) => `https://wa.me/${String(r.phone).replace(/\D/g, "")}?text=${encodeURIComponent(txt || `مرحباً ${r.name}، معك Dakar.net بخصوص طلب مشروعك (${r.ref}).`)}`;

/* ====================== المشاريع ====================== */
export async function projects(view, { can }) {
  view.innerHTML = `<div class="card"><div class="toolbar"><div class="grow"><input type="search" id="fq" placeholder="بحث باسم المشروع…" aria-label="بحث"></div>
    <select id="fs" aria-label="الحالة"><option value="">الكل</option><option value="1">منشور</option><option value="0">مخفي</option></select>
    <button class="btn btn-y" id="add">${ico("plus")} إضافة مشروع</button></div></div>
    <div class="card"><div id="list"></div></div>`;
  let rows = [];
  const draw = () => {
    const q = $("#fq").value.trim().toLowerCase(), s = $("#fs").value;
    const L = rows.filter((r) => (!q || r.title.toLowerCase().includes(q)) && (!s || String(+r.published) === s));
    $("#list").innerHTML = L.length ? `<div class="list">${L.map((r) => `<div class="item" data-id="${r.id}">
      ${r.cover ? `<img class="thumb" src="${esc(mediaUrl(r.cover))}" alt="">` : `<span class="thumb" style="display:grid;place-items:center">${ico("image")}</span>`}
      <div class="grow"><b>${esc(r.title)}</b><div class="t-sub">${esc(r.category || "—")} · <span class="badge tn-${r.published ? "ok" : "off"}">${r.published ? "منشور" : "مخفي"}</span>${r.show_home ? ' <span class="badge tn-info">في الواجهة</span>' : ""}</div></div>
      <div class="row-acts"><button class="btn btn-ghost btn-sm" data-up title="أعلى">${ico("up")}</button><button class="btn btn-ghost btn-sm" data-down title="أسفل">${ico("down")}</button>
      <button class="btn btn-ghost btn-sm" data-tog>${r.published ? "إخفاء" : "نشر"}</button><button class="btn btn-ghost btn-sm" data-edit>${ico("edit")}</button>
      ${can("admin") ? `<button class="btn btn-ghost btn-sm" data-del>${ico("trash")}</button>` : ""}</div></div>`).join("")}</div>` : `<div class="empty">${ico("briefcase")}<p>لا توجد مشاريع بعد. اضغط «إضافة مشروع».</p></div>`;
  };
  async function load() {
    const { data } = await guard(sb.from("dk_projects").select("*").order("sort_order").order("created_at", { ascending: false }));
    rows = data; draw();
  }
  function form(r = null) {
    let cover = r?.cover || "", gal = [...(r?.gallery || [])];
    const m = openModal(`<h3>${r ? "تعديل مشروع" : "مشروع جديد"}</h3><form class="form" novalidate>
      <label>اسم المشروع *<input name="title" maxlength="120" value="${esc(r?.title)}"></label>
      <label>وصف قصير (يظهر في البطاقة)<input name="summary" maxlength="300" value="${esc(r?.summary)}"></label>
      <label>الوصف الكامل (صفحة التفاصيل)<textarea name="description" rows="5" maxlength="10000">${esc(r?.description)}</textarea></label>
      <div class="grid2"><label>التصنيف<input name="category" maxlength="60" value="${esc(r?.category)}" placeholder="موقع ويب / تطبيق / تصميم…"></label>
      <label>رابط المشروع (اختياري)<input name="url" dir="ltr" value="${esc(r?.url)}" placeholder="https://"></label></div>
      <label>التقنيات المستخدمة (مفصولة بفاصلة)<input name="tech" value="${esc((r?.technologies || []).join("، "))}" placeholder="HTML، CSS، JavaScript"></label>
      <div class="drop"><img id="cv" alt="" ${cover ? `src="${esc(mediaUrl(cover))}"` : "hidden"} style="width:120px;height:80px;object-fit:cover;border-radius:8px"><div class="meta"><b>صورة الغلاف</b><input type="file" id="cvf" accept="image/jpeg,image/png,image/webp"></div></div>
      <div><b>صور إضافية (حتى 10)</b><div id="gal" class="list"></div><input type="file" id="galf" accept="image/jpeg,image/png,image/webp" multiple></div>
      <div class="grid3"><label class="chk"><input type="checkbox" name="published" ${r?.published ? "checked" : ""}> منشور</label>
      <label class="chk"><input type="checkbox" name="show_home" ${r?.show_home ? "checked" : ""}> يظهر في الواجهة</label>
      <label>الترتيب<input type="number" name="sort_order" value="${r?.sort_order ?? rows.length + 1}"></label></div>
      <p class="form-err" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">حفظ</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div></form>`, { wide: true });
    const err = $(".form-err", m.el);
    const drawGal = () => { $("#gal", m.el).innerHTML = gal.map((p, i) => `<div class="item"><img class="thumb" src="${esc(mediaUrl(p))}" alt=""><div class="grow t-sub">${esc(p.split("/").pop())}</div><button type="button" class="btn btn-ghost btn-sm" data-rm="${i}">${ico("trash")}</button></div>`).join(""); };
    drawGal();
    $("#gal", m.el).addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { gal.splice(+b.dataset.rm, 1); drawGal(); } });
    $("#cvf", m.el).addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { cover = await uploadFile(await compressImage(f, { max: 1600 }), "projects", "image"); const im = $("#cv", m.el); im.src = mediaUrl(cover); im.hidden = false; } catch (ex) { toast(ex.message, "err"); }
    });
    $("#galf", m.el).addEventListener("change", async (e) => {
      for (const f of e.target.files) {
        if (gal.length >= 10) { toast("الحد الأقصى 10 صور إضافية", "err"); break; }
        try { gal.push(await uploadFile(await compressImage(f, { max: 1600 }), "projects", "image")); drawGal(); } catch (ex) { toast(ex.message, "err"); }
      }
      e.target.value = "";
    });
    $("form", m.el).addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target; err.textContent = "";
      const v = { title: f.title.value.trim(), summary: f.summary.value.trim() || null, description: f.description.value.trim() || null, category: f.category.value.trim() || null,
        url: f.url.value.trim() || null, technologies: cleanList(f.tech.value), cover: cover || null, gallery: gal, published: f.published.checked, show_home: f.show_home.checked, sort_order: parseInt(f.sort_order.value) || 0 };
      if (v.title.length < 3) { err.textContent = "اكتب اسم المشروع (3 أحرف على الأقل)"; return; }
      if (v.url && !/^https?:\/\//i.test(v.url)) { err.textContent = "الرابط يجب أن يبدأ بـ https://"; return; }
      try { await guard(r ? sb.from("dk_projects").update(v).eq("id", r.id) : sb.from("dk_projects").insert(v), "تم الحفظ"); m.close(); load(); } catch (ex) { err.textContent = dbError(ex); }
    });
  }
  const swap = async (id, d) => {
    const i = rows.findIndex((r) => r.id === id), j = i + d; if (j < 0 || j >= rows.length) return;
    const a = rows[i], b = rows[j];
    const so = a.sort_order === b.sort_order ? [i + 1, j + 1] : [b.sort_order, a.sort_order];
    await guard(Promise.all([sb.from("dk_projects").update({ sort_order: so[0] }).eq("id", a.id), sb.from("dk_projects").update({ sort_order: so[1] }).eq("id", b.id)]));
    load();
  };
  $("#add").addEventListener("click", () => form());
  $("#fq").addEventListener("input", debounce(draw, 200)); $("#fs").addEventListener("change", draw);
  view.addEventListener("click", async (e) => {
    const it = e.target.closest(".item[data-id]"); if (!it) return; const r = rows.find((x) => x.id === it.dataset.id);
    try {
      if (e.target.closest("[data-edit]")) form(r);
      else if (e.target.closest("[data-tog]")) { await guard(sb.from("dk_projects").update({ published: !r.published }).eq("id", r.id), r.published ? "تم الإخفاء" : "تم النشر"); load(); }
      else if (e.target.closest("[data-up]")) await swap(r.id, -1);
      else if (e.target.closest("[data-down]")) await swap(r.id, 1);
      else if (e.target.closest("[data-del]") && await confirmBox(`حذف المشروع «${r.title}» نهائياً؟ (يمكنك إخفاءه بدل الحذف)`, { okText: "حذف", danger: true })) { await guard(sb.from("dk_projects").delete().eq("id", r.id), "تم الحذف"); load(); }
    } catch { /* ظهرت الرسالة */ }
  });
  load();
}

/* ====================== خدمات الصفحة ====================== */
async function devservices(view) {
  view.innerHTML = `<div class="card"><div class="toolbar"><div class="grow muted">بطاقات «خدماتنا» في صفحة التصميم والتطوير</div><button class="btn btn-y" id="add">${ico("plus")} إضافة خدمة</button></div></div><div class="card"><div id="list"></div></div>`;
  let rows = [];
  const draw = () => { $("#list").innerHTML = rows.length ? `<div class="list">${rows.map((r) => `<div class="item" data-id="${r.id}"><span class="thumb" style="display:grid;place-items:center">${ico(({ globe: "globe", smartphone: "phone", monitor: "box", "code-xml": "code", palette: "palette" })[r.icon] || "grid")}</span>
    <div class="grow"><b>${esc(r.title)}</b><div class="t-sub">${esc(r.description || "")} · <span class="badge tn-${r.visible ? "ok" : "off"}">${r.visible ? "ظاهرة" : "مخفية"}</span></div></div>
    <div class="row-acts"><button class="btn btn-ghost btn-sm" data-up>${ico("up")}</button><button class="btn btn-ghost btn-sm" data-down>${ico("down")}</button><button class="btn btn-ghost btn-sm" data-edit>${ico("edit")}</button><button class="btn btn-ghost btn-sm" data-del>${ico("trash")}</button></div></div>`).join("")}</div>` : '<div class="empty">لا توجد خدمات</div>'; };
  async function load() { const { data } = await guard(sb.from("dk_dev_services").select("*").order("sort_order")); rows = data; draw(); }
  function form(r = null) {
    let img = r?.image || "";
    const m = openModal(`<h3>${r ? "تعديل خدمة" : "خدمة جديدة"}</h3><form class="form" novalidate>
      <label>العنوان *<input name="title" maxlength="80" value="${esc(r?.title)}"></label>
      <label>وصف قصير<input name="description" maxlength="200" value="${esc(r?.description)}"></label>
      <div class="grid2"><label>الأيقونة<select name="icon">${Object.entries(ICONS).map(([k, v]) => `<option value="${k}" ${r?.icon === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>الترتيب<input type="number" name="sort_order" value="${r?.sort_order ?? rows.length + 1}"></label></div>
      <div class="drop"><img id="svi" alt="" ${img ? `src="${esc(mediaUrl(img))}"` : "hidden"} style="width:120px;height:84px;object-fit:cover;border-radius:8px"><div class="meta"><b>صورة البطاقة (اختياري)</b><span class="hint">إن لم تضع صورة تظهر الأيقونة. إذا كانت الصورة تحتوي على العنوان فسيظهر الوصف فقط تحتها.</span><input type="file" id="svf" accept="image/jpeg,image/png,image/webp"><button type="button" class="btn btn-ghost btn-sm" id="svc">إزالة الصورة</button></div></div>
      <label class="chk"><input type="checkbox" name="visible" ${r?.visible !== false ? "checked" : ""}> ظاهرة في الصفحة</label>
      <p class="form-err" role="alert"></p><div class="actions"><button class="btn btn-primary" type="submit">حفظ</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div></form>`);
    $("#svf", m.el).addEventListener("change", async (e) => { const f = e.target.files[0]; if (!f) return; try { img = await uploadFile(await compressImage(f, { max: 1200 }), "dev", "image"); const p = $("#svi", m.el); p.src = mediaUrl(img); p.hidden = false; } catch (ex) { toast(ex.message, "err"); } });
    $("#svc", m.el).addEventListener("click", () => { img = ""; $("#svi", m.el).hidden = true; });
    $("form", m.el).addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target, err = $(".form-err", m.el);
      const v = { image: img || null, title: f.title.value.trim(), description: f.description.value.trim() || null, icon: f.icon.value, sort_order: parseInt(f.sort_order.value) || 0, visible: f.visible.checked };
      if (v.title.length < 2) { err.textContent = "اكتب عنوان الخدمة"; return; }
      try { await guard(r ? sb.from("dk_dev_services").update(v).eq("id", r.id) : sb.from("dk_dev_services").insert(v), "تم الحفظ"); m.close(); load(); } catch (ex) { err.textContent = dbError(ex); }
    });
  }
  $("#add").addEventListener("click", () => form());
  view.addEventListener("click", async (e) => {
    const it = e.target.closest(".item[data-id]"); if (!it) return; const i = rows.findIndex((x) => x.id === it.dataset.id), r = rows[i];
    try {
      if (e.target.closest("[data-edit]")) form(r);
      else if (e.target.closest("[data-up],[data-down]")) {
        const j = i + (e.target.closest("[data-up]") ? -1 : 1); if (j < 0 || j >= rows.length) return;
        await guard(Promise.all(rows.map((x, k) => { const n = k === i ? j : k === j ? i : k; return sb.from("dk_dev_services").update({ sort_order: n + 1 }).eq("id", x.id); }))); load();
      } else if (e.target.closest("[data-del]") && await confirmBox(`حذف الخدمة «${r.title}»؟`, { okText: "حذف", danger: true })) { await guard(sb.from("dk_dev_services").delete().eq("id", r.id), "تم الحذف"); load(); }
    } catch { /* */ }
  });
  load();
}

/* ====================== طلبات المشاريع ====================== */
export async function requests(view, { can, refreshBell }) {
  view.innerHTML = `<div class="card"><div class="toolbar"><div class="grow"><input type="search" id="fq" placeholder="بحث بالاسم أو الهاتف أو المرجع…" aria-label="بحث"></div>
    <select id="fs" aria-label="الحالة"><option value="">كل الحالات</option>${Object.entries(ST).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
    <div id="sum" class="t-sub"></div></div><div class="card"><div id="list"></div></div>`;
  let rows = [];
  const draw = () => {
    const q = $("#fq").value.trim().toLowerCase(), s = $("#fs").value;
    const L = rows.filter((r) => (!s || r.status === s) && (!q || [r.name, r.phone, r.ref, r.project_type].some((x) => String(x).toLowerCase().includes(q))));
    $("#sum").textContent = `${nf(rows.length)} طلب · جديد: ${nf(rows.filter((r) => r.status === "new").length)}`;
    $("#list").innerHTML = L.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>المرجع</th><th>العميل</th><th>المشروع</th><th>التاريخ</th><th>الحالة</th><th></th></tr></thead><tbody>${L.map((r) => `<tr data-id="${r.id}">
      <td dir="ltr">${esc(r.ref)}</td><td><b>${esc(r.name)}</b><div class="t-sub" dir="ltr">${esc(r.phone)}</div></td><td>${esc(r.project_type)}${r.budget ? `<div class="t-sub">${esc(r.budget)}</div>` : ""}</td>
      <td>${fmtDateTime(r.created_at)}</td><td><span class="badge tn-${ST_CLS[r.status]}">${ST[r.status]}</span></td>
      <td class="row-acts"><button class="btn btn-ghost btn-sm" data-open>${ico("eye")} فتح</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href="${esc(waHref(r))}">${ico("phone")} واتساب</a></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">${ico("inbox")}<p>لا توجد طلبات</p></div>`;
  };
  async function load() { const { data } = await guard(sb.from("dk_project_requests").select("*").order("created_at", { ascending: false }).limit(500)); rows = data; draw(); }
  function open(r) {
    const m = openModal(`<h3>طلب ${esc(r.ref)}</h3><div class="form">
      <p><b>${esc(r.name)}</b> — <span dir="ltr">${esc(r.phone)}</span>${r.email ? ` — <span dir="ltr">${esc(r.email)}</span>` : ""}</p>
      <p class="t-sub">${esc(r.project_type)}${r.budget ? " · الميزانية: " + esc(r.budget) : ""} · ${fmtDateTime(r.created_at)}</p>
      <div class="card" style="white-space:pre-wrap">${esc(r.details)}</div>
      <label>الحالة<select id="st">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${r.status === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>ملاحظة داخلية (لا يراها العميل)<textarea id="nt" rows="3" maxlength="2000">${esc(r.admin_note)}</textarea></label>
      <div class="actions"><button class="btn btn-primary" id="sv">حفظ</button><a class="btn btn-y" target="_blank" rel="noopener noreferrer" href="${esc(waHref(r))}">${ico("phone")} مراسلة عبر واتساب</a>
      ${can("admin") ? `<button class="btn btn-danger" id="dl">${ico("trash")} حذف</button>` : ""}<button class="btn btn-ghost" data-close>إغلاق</button></div></div>`, { wide: true });
    $("#sv", m.el).addEventListener("click", async () => {
      try { await guard(sb.from("dk_project_requests").update({ status: $("#st", m.el).value, admin_note: $("#nt", m.el).value.trim() || null }).eq("id", r.id), "تم الحفظ"); m.close(); load(); } catch { /* */ }
    });
    $("#dl", m.el)?.addEventListener("click", async () => {
      if (!await confirmBox("حذف الطلب نهائياً؟", { okText: "حذف", danger: true })) return;
      try { await guard(sb.from("dk_project_requests").delete().eq("id", r.id), "تم الحذف"); m.close(); load(); } catch { /* */ }
    });
  }
  $("#fq").addEventListener("input", debounce(draw, 200)); $("#fs").addEventListener("change", draw);
  view.addEventListener("click", (e) => { const tr = e.target.closest("tr[data-id]"); if (tr && e.target.closest("[data-open]")) open(rows.find((x) => x.id === tr.dataset.id)); });
  await load();
  if (rows.some((r) => r.status === "new")) await sb.from("dk_notifications").update({ is_read: true }).eq("type", "project_request").eq("is_read", false).then(() => refreshBell?.(), () => {});
}

/* ====================== محتوى الصفحة (Hero + العناوين) ====================== */
async function devpage(view) {
  const { data } = await guard(sb.from("dk_site_settings").select("value").eq("key", "devpage").maybeSingle());
  const v = data?.value || {}; let img = v.hero_image || "";
  const F = [["hero_title", "عنوان الـ Hero (السطر الأول)", "التصميم والتطوير"], ["hero_accent", "السطر الأصفر", "نحوّل أفكارك إلى واقع رقمي"], ["hero_text", "نص الـ Hero", "نصمم ونطوّر مواقع وتطبيقات وبرامج وتصاميم احترافية تناسب نشاطك."],
    ["cta_text", "نص الزر الأصفر", "اطلب مشروعك الآن"], ["services_title", "عنوان قسم الخدمات", "خدماتنا"], ["projects_title", "عنوان قسم المشاريع", "أعمالنا ومشاريعنا"], ["form_title", "عنوان نموذج الطلب", "اطلب مشروعك"], ["form_note", "ملاحظة أسفل النموذج", "سنتواصل معك في أقرب وقت."]];
  view.innerHTML = `<div class="card"><form class="form" id="f" novalidate>
    ${F.map(([k, l, ph]) => `<label>${l}${k === "hero_text" || k === "form_note" ? `<textarea name="${k}" rows="2" maxlength="300" placeholder="${esc(ph)}">${esc(v[k])}</textarea>` : `<input name="${k}" maxlength="100" value="${esc(v[k])}" placeholder="${esc(ph)}">`}</label>`).join("")}
    <p class="hint">اترك الحقل فارغاً لاستعمال النص الافتراضي (المعروض كمثال).</p>
    <div class="drop"><img id="pv" alt="" ${img ? `src="${esc(mediaUrl(img))}"` : "hidden"} style="width:140px;height:80px;object-fit:cover;border-radius:8px"><div class="meta"><b>صورة الـ Hero (اختياري)</b><input type="file" id="pf" accept="image/jpeg,image/png,image/webp"><button type="button" class="btn btn-ghost btn-sm" id="pc">إزالة الصورة</button></div></div>
    <div class="actions"><button class="btn btn-primary" type="submit">حفظ</button></div></form></div>`;
  $("#pf").addEventListener("change", async (e) => { const f = e.target.files[0]; if (!f) return; try { img = await uploadFile(await compressImage(f, { max: 1800 }), "dev", "image"); const p = $("#pv"); p.src = mediaUrl(img); p.hidden = false; } catch (ex) { toast(ex.message, "err"); } });
  $("#pc").addEventListener("click", () => { img = ""; $("#pv").hidden = true; });
  $("#f").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.target, val = { hero_image: img };
    F.forEach(([k]) => { val[k] = f[k].value.trim(); });
    try { await guard(sb.from("dk_site_settings").upsert({ key: "devpage", value: val, updated_by: state.user.id }, { onConflict: "key" }), "تم حفظ محتوى الصفحة"); } catch { /* */ }
  });
}

/* صفحة واحدة: نصوص الصفحة + بطاقات الخدمات */
export async function devsettings(view, ctx) {
  view.innerHTML = '<div id="dsA"></div><h2 class="sec-h">بطاقات الخدمات</h2><div id="dsB"></div>';
  await devpage($("#dsA", view), ctx);
  await devservices($("#dsB", view), ctx);
}
