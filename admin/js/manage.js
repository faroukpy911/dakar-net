/* أقسام الإدارة: Slider · الخدمات · الملفات · الإعدادات · المشرفون · السجل */
import { sb, state, $, $$, esc, ico, toast, guard, dbError, openModal, confirmBox, fmtDate, fmtDateTime, mediaUrl, uploadFile, UPLOAD_RULES, STATUS_LABEL, publicUrl, download, toCSV, nf } from "./core.js";
import { ACTION_AR, ENTITY_AR } from "./dashboard.js";

const ROLE_AR = { super_admin: "Super Admin", admin: "Admin", editor: "Editor" };
const getSetting = async (key) => { const { data } = await sb.from("dk_site_settings").select("value").eq("key", key).maybeSingle(); return data?.value || {}; };
const saveSetting = (key, value) => guard(sb.from("dk_site_settings").upsert({ key, value, updated_by: state.user.id }), "تم حفظ الإعدادات");

/* ===================== Slider ===================== */
export async function slider(view, { can }) {
  const cfg = { interval: 5000, maxSlides: 5, autoplay: true, ...(await getSetting("slider")) };
  const { data: rows } = await guard(sb.from("dk_ads_effective").select("id,title,image,kind,effective_status,is_slider,slider_order,expires_at,category")
    .neq("effective_status", "archived").order("is_slider", { ascending: false }).order("slider_order").order("created_at", { ascending: false }).limit(100));
  let list = rows;
  const sel = () => list.filter((x) => x.is_slider).sort((a, b) => a.slider_order - b.slider_order);

  function draw() {
    view.innerHTML = `
      <div class="card"><h2><span>${ico("gear")} إعدادات Slider</span></h2>
        <form class="grid3" id="sForm">
          <label>مدة عرض الإعلان (ثوانٍ)<input type="number" name="interval" min="2" max="30" step="0.5" value="${cfg.interval / 1000}" ${can("admin") ? "" : "disabled"}></label>
          <label>أقصى عدد شرائح<input type="number" name="maxSlides" min="1" max="10" value="${cfg.maxSlides}" ${can("admin") ? "" : "disabled"}></label>
          <label class="chk"><input type="checkbox" name="autoplay" ${cfg.autoplay ? "checked" : ""} ${can("admin") ? "" : "disabled"}> تشغيل تلقائي</label>
          ${can("admin") ? '<div class="full"><button class="btn btn-primary">حفظ إعدادات Slider</button></div>' : '<p class="hint full">تعديل الإعدادات للمشرف (Admin) فقط.</p>'}
        </form></div>
      <div class="cols">
        <div class="card"><h2><span>${ico("layers")} الإعلانات المختارة (حسب الترتيب)</span></h2>
          <div class="list" id="selList">${sel().map((x, i) => `<div class="item" data-id="${x.id}"><b>${i + 1}</b>${x.image ? `<img class="thumb" src="${esc(mediaUrl(x.image))}" alt="">` : ""}<div class="grow"><b>${esc(x.title)}</b><div class="t-sub"><span class="badge b-${x.effective_status}">${STATUS_LABEL[x.effective_status]}</span> ${i === 0 ? '<span class="badge b-slider">رئيسي</span>' : ""}</div></div>
            <button class="btn btn-ghost btn-sm" data-up title="أعلى">${ico("up")}</button><button class="btn btn-ghost btn-sm" data-down title="أسفل">${ico("down")}</button><button class="btn btn-danger btn-sm" data-off title="إزالة من Slider">${ico("x")}</button></div>`).join("") || '<div class="empty">لم تختر أي إعلان بعد — اختر من القائمة المجاورة.</div>'}</div>
          <h2 style="margin-top:18px"><span>معاينة</span></h2><div class="preview" id="pv"></div></div>
        <div class="card"><h2><span>${ico("megaphone")} أضف إلى Slider</span></h2>
          <div class="list">${list.filter((x) => !x.is_slider).map((x) => `<div class="item" data-id="${x.id}">${x.image ? `<img class="thumb" src="${esc(mediaUrl(x.image))}" alt="">` : ""}<div class="grow"><b>${esc(x.title)}</b><div class="t-sub"><span class="badge b-${x.effective_status}">${STATUS_LABEL[x.effective_status]}</span></div></div><button class="btn btn-y btn-sm" data-on ${x.image ? "" : "disabled title=\"يحتاج صورة\""}>${ico("plus")}</button></div>`).join("") || '<div class="empty">لا إعلانات أخرى.</div>'}</div></div>
      </div>`;
    preview();
  }
  let pvTimer;
  function preview() {
    clearInterval(pvTimer);
    const s = sel().filter((x) => x.image), box = $("#pv");
    if (!s.length) { box.innerHTML = '<div class="pb muted">لا توجد شرائح للمعاينة</div>'; return; }
    let i = 0;
    const show = () => { const x = s[i % s.length]; box.innerHTML = `<div class="pb"><span class="pv-tag">${esc(x.kind === "competition" ? "مسابقة" : "إعلان")}</span><b>${esc(x.title)}</b><span class="pv-dead">${x.expires_at ? "آخر أجل: " + fmtDate(x.expires_at) : "التسجيل مفتوح"}</span><span class="muted">${i % s.length + 1}/${s.length}</span></div><img src="${esc(mediaUrl(x.image))}" alt="">`; i++; };
    show(); if (s.length > 1) pvTimer = setInterval(() => { if (!document.body.contains(box)) return clearInterval(pvTimer); show(); }, cfg.interval);
  }
  async function reorder(ids) { await Promise.all(ids.map((id, i) => sb.from("dk_ads").update({ slider_order: i + 1, is_slider: true }).eq("id", id))); }
  view.addEventListener("submit", async (e) => {
    if (e.target.id !== "sForm") return; e.preventDefault();
    const f = e.target.elements;
    const v = { interval: Math.round(Math.min(30, Math.max(2, +f.interval.value || 5)) * 1000), maxSlides: Math.min(10, Math.max(1, +f.maxSlides.value || 5)), autoplay: f.autoplay.checked };
    await saveSetting("slider", v); Object.assign(cfg, v); preview();
  });
  view.addEventListener("click", async (e) => {
    const it = e.target.closest(".item"); if (!it) return; const id = it.dataset.id;
    try {
      if (e.target.closest("[data-on]")) {
        if (sel().length >= cfg.maxSlides) return toast(`الحد الأقصى ${cfg.maxSlides} شرائح (يمكن تغييره أعلاه)`, "err");
        await guard(sb.from("dk_ads").update({ is_slider: true, slider_order: sel().length + 1 }).eq("id", id));
        const x = list.find((r) => r.id === id); x.is_slider = true; x.slider_order = sel().length + 1; draw();
      } else if (e.target.closest("[data-off]")) {
        await guard(sb.from("dk_ads").update({ is_slider: false }).eq("id", id));
        list.find((r) => r.id === id).is_slider = false; draw();
      } else if (e.target.closest("[data-up],[data-down]")) {
        const ids = sel().map((x) => x.id), i = ids.indexOf(id), j = i + (e.target.closest("[data-up]") ? -1 : 1);
        if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]];
        await reorder(ids); ids.forEach((d, k) => { list.find((r) => r.id === d).slider_order = k + 1; }); draw();
      }
    } catch { /* ظهرت الرسالة */ }
  });
  draw();
}

/* ===================== الخدمات ===================== */
const ICONS = ["printer", "code-xml", "smartphone", "lock", "gamepad-2", "file-text"];
const COLORS = ["blue", "purple", "green", "emerald", "orange", "violet"];
export async function services(view) {
  async function load() {
    const { data } = await guard(sb.from("dk_services").select("*").order("sort_order"));
    view.innerHTML = `<div class="card"><div class="toolbar"><div class="grow muted">خدمات PUBG وFree Fire وأسعارها تبقى كما هي (تُدار من صفحة شحن الألعاب).</div><button class="btn btn-y" id="addSvc">${ico("plus")} إضافة خدمة</button></div></div>
      <div class="list">${data.map((s, i) => `<div class="item" data-id="${s.id}">${s.image ? `<img class="thumb" src="${esc(mediaUrl(s.image))}" alt="">` : ""}<div class="grow"><b>${esc(s.title)}</b> <span class="muted">${esc(s.subtitle || "")}</span><div class="t-sub">${esc(s.key)} · ${s.visible ? '<span class="badge b-published">ظاهرة</span>' : '<span class="badge b-draft">مخفية</span>'}</div></div>
        <button class="btn btn-ghost btn-sm" data-mv="-1" ${i ? "" : "disabled"}>${ico("up")}</button><button class="btn btn-ghost btn-sm" data-mv="1" ${i < data.length - 1 ? "" : "disabled"}>${ico("down")}</button>
        <button class="btn btn-ghost btn-sm" data-edit>${ico("edit")}</button></div>`).join("")}</div>`;
    view.dataset.rows = JSON.stringify(data);
    view.__rows = data;
  }
  view.addEventListener("click", async (e) => {
    const rows = view.__rows || [];
    if (e.target.closest("#addSvc")) return form(null);
    const it = e.target.closest(".item"); if (!it) return;
    const i = rows.findIndex((r) => r.id === it.dataset.id);
    if (e.target.closest("[data-edit]")) return form(rows[i]);
    const mv = e.target.closest("[data-mv]");
    if (mv) {
      const j = i + +mv.dataset.mv; if (j < 0 || j >= rows.length) return;
      const a = rows[i], b = rows[j];
      await guard(Promise.all([sb.from("dk_services").update({ sort_order: b.sort_order }).eq("id", a.id), sb.from("dk_services").update({ sort_order: a.sort_order }).eq("id", b.id)]).then(() => ({})), "تم تغيير الترتيب");
      load();
    }
  });
  function form(s) {
    const v = s || { visible: true, items: [], sort_order: (view.__rows?.length || 0) + 1, color: "blue", icon: "file-text" };
    let img = v.image || "";
    const m = openModal(`<h3>${s ? "تعديل" : "إضافة"} خدمة</h3><form class="form" novalidate>
      <div class="grid2"><label>الاسم *<input name="title" value="${esc(v.title || "")}"></label><label>الاسم الإنجليزي<input name="subtitle" dir="ltr" value="${esc(v.subtitle || "")}"></label></div>
      ${s ? "" : `<label>المعرّف (key) *<input name="key" dir="ltr" pattern="[a-z0-9-]+" placeholder="design-logo" value=""><span class="hint">أحرف إنجليزية صغيرة وأرقام وشرطة — لا يتغيّر لاحقاً</span></label>`}
      <label>نص البطاقة القصير (يظهر في الصفحة الرئيسية)<input name="card_text" maxlength="120" value="${esc(v.card_text || "")}"></label>
      <label>الوصف (يظهر في نافذة التفاصيل)<textarea name="description">${esc(v.description || "")}</textarea></label>
      <label>البنود (بند في كل سطر)<textarea name="items" rows="4">${esc((v.items || []).join("\n"))}</textarea></label>
      <div class="grid3"><label>الأيقونة<select name="icon">${ICONS.map((x) => `<option ${x === v.icon ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      <label>اللون<select name="color">${COLORS.map((x) => `<option ${x === v.color ? "selected" : ""}>${x}</option>`).join("")}</select></label>
      <label class="chk"><input type="checkbox" name="visible" ${v.visible ? "checked" : ""}> ظاهرة في الموقع</label></div>
      <div class="drop"><img id="sImg" alt="" ${img ? `src="${esc(mediaUrl(img))}"` : "hidden"}><div class="meta"><b>صورة الخدمة</b><span class="hint">${UPLOAD_RULES.image.label}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" id="sFile"></div></div>
      <p class="form-err" role="alert"></p><div class="actions"><button class="btn btn-primary">حفظ</button>${s ? '<button type="button" class="btn btn-danger" id="delSvc">حذف</button>' : ""}<button type="button" class="btn btn-ghost" data-close>إلغاء</button></div></form>`, { wide: true });
    $("#sFile", m.el).addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try { img = await uploadFile(file, "services", "image"); const el = $("#sImg", m.el); el.src = publicUrl(img); el.hidden = false; toast("تم رفع الصورة"); } catch (ex) { toast(ex.message, "err"); e.target.value = ""; }
    });
    $("#delSvc", m.el)?.addEventListener("click", async () => {
      if (await confirmBox(`حذف الخدمة «${v.title}» نهائياً؟ (يمكنك إخفاءها بدلاً من ذلك)`, { danger: true, okText: "حذف نهائي" })) { await guard(sb.from("dk_services").delete().eq("id", s.id), "تم الحذف"); m.close(); load(); }
    });
    $("form", m.el).addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target.elements, err = $(".form-err", m.el);
      const o = { title: f.title.value.trim(), subtitle: f.subtitle.value.trim() || null, description: f.description.value.trim() || null, card_text: f.card_text.value.trim() || null, items: f.items.value.split("\n").map((x) => x.trim()).filter(Boolean), icon: f.icon.value, color: f.color.value, visible: f.visible.checked, image: img || null };
      if (o.title.length < 2) { err.textContent = "اكتب اسم الخدمة"; return; }
      try {
        if (s) await guard(sb.from("dk_services").update(o).eq("id", s.id), "تم الحفظ");
        else { const key = f.key.value.trim(); if (!/^[a-z0-9-]{2,40}$/.test(key)) { err.textContent = "المعرّف غير صالح"; return; } await guard(sb.from("dk_services").insert({ ...o, key, sort_order: v.sort_order }), "تمت الإضافة"); }
        m.close(); load();
      } catch { /* */ }
    });
  }
  await load();
}

/* ===================== مكتبة الملفات ===================== */
const FOLDERS = { ads: "الإعلانات", competitions: "المسابقات", services: "الخدمات", pdf: "ملفات PDF", site: "الموقع" };
export async function media(view, { can }) {
  let folder = "ads";
  const { data: ads } = await guard(sb.from("dk_ads").select("image,extra_images,pdf"));
  const { data: svc } = await guard(sb.from("dk_services").select("image"));
  const { data: site } = await sb.from("dk_site_settings").select("value").eq("key", "site").maybeSingle();
  const used = new Set([...ads.flatMap((a) => [a.image, a.pdf, ...(a.extra_images || [])]), ...svc.map((s) => s.image), site?.value?.logo].filter(Boolean));

  async function load() {
    view.innerHTML = `<div class="card"><div class="toolbar"><div class="tabs">${Object.entries(FOLDERS).map(([k, l]) => `<button data-f="${k}" class="${k === folder ? "on" : ""}">${l}</button>`).join("")}</div><div class="grow"></div>
      <label class="btn btn-y" style="cursor:pointer">${ico("upload")} رفع ملف<input type="file" id="mFile" hidden accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"></label></div>
      <p class="hint">${UPLOAD_RULES.image.label} · ${UPLOAD_RULES.pdf.label}</p></div><div class="card" id="mBox"><div class="skeleton"></div></div>`;
    const { data, error } = await sb.storage.from("dakar-media").list(folder, { limit: 200, sortBy: { column: "created_at", order: "desc" } });
    const box = $("#mBox");
    if (error) { box.innerHTML = `<div class="empty">${esc(dbError(error))}</div>`; return; }
    const files = data.filter((f) => f.name && f.id);
    box.innerHTML = files.length ? `<div class="media-grid">${files.map((f) => { const p = `${folder}/${f.name}`, isPdf = f.name.endsWith(".pdf"), u = used.has(p);
      return `<div class="m-item" data-p="${esc(p)}">${isPdf ? `<div class="pdf">${ico("file")}</div>` : `<img loading="lazy" src="${esc(publicUrl(p))}" alt="">`}<div class="mi"><span class="nm" title="${esc(f.name)}">${esc(f.name)}</span><span>${((f.metadata?.size || 0) / 1024).toFixed(0)}KB · ${u ? '<span class="badge b-published">مستخدم</span>' : '<span class="badge b-expired">غير مستخدم</span>'}</span>
        <div class="row-acts"><button class="btn btn-ghost btn-sm" data-copy title="نسخ الرابط">${ico("copy")}</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${esc(publicUrl(p))}">${ico("eye")}</a>${can("admin") ? `<button class="btn btn-danger btn-sm" data-del ${u ? 'title="مستخدم حالياً"' : ""}>${ico("trash")}</button>` : ""}</div></div></div>`; }).join("")}</div>` : '<div class="empty">لا توجد ملفات في هذا القسم</div>';
  }
  view.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-f]"); if (t) { folder = t.dataset.f; return load(); }
    const it = e.target.closest(".m-item"); if (!it) return; const p = it.dataset.p;
    if (e.target.closest("[data-copy]")) { try { await navigator.clipboard.writeText(publicUrl(p)); toast("تم نسخ الرابط"); } catch { toast(publicUrl(p)); } }
    if (e.target.closest("[data-del]")) {
      const warn = used.has(p) ? "هذا الملف مستخدم حالياً في إعلان/خدمة، حذفه سيكسر الصورة هناك. " : "";
      if (await confirmBox(`${warn}حذف الملف نهائياً؟`, { danger: true, okText: "حذف نهائي" })) {
        const { error } = await sb.storage.from("dakar-media").remove([p]); if (error) return toast(dbError(error), "err"); toast("تم الحذف"); load();
      }
    }
  });
  view.addEventListener("change", async (e) => {
    if (e.target.id !== "mFile") return; const file = e.target.files[0]; if (!file) return;
    try { await uploadFile(file, folder, file.type === "application/pdf" ? "pdf" : "image"); toast("تم الرفع"); load(); } catch (ex) { toast(ex.message, "err"); }
  });
  await load();
}

/* ===================== الإعدادات + التصدير ===================== */
const GROUPS = [
  ["site", "معلومات الموقع", [["name", "اسم الموقع"], ["slogan", "الشعار النصي"], ["description", "وصف الموقع", "textarea"], ["email", "البريد", "email"], ["phone", "الهاتف"], ["whatsapp", "رابط واتساب", "url"], ["telegram", "رابط تيليغرام", "url"], ["logo", "مسار الشعار (Storage أو رابط)"]]],
  ["social", "التواصل الاجتماعي", [["facebook", "Facebook", "url"], ["youtube", "YouTube", "url"], ["tiktok", "TikTok", "url"], ["discord", "Discord", "url"]]],
  ["ads", "إعدادات الإعلانات", [["latestLimit", "عدد «أحدث الإعلانات»", "number"], ["hideExpired", "إخفاء المنتهية", "bool"], ["showExpiredBadge", "إظهار شارة «انتهى التسجيل»", "bool"]]],
  ["analytics", "إحصائيات الزوار", [["enabled", "تفعيل تسجيل الزيارات", "bool"]]],
  ["seo", "SEO", [["title", "عنوان الصفحة"], ["description", "الوصف", "textarea"], ["ogImage", "صورة المشاركة (رابط)", "url"]]],
  ["notifications", "الإشعارات", [["expiringDays", "التنبيه قبل الانتهاء بـ (أيام)", "number"]]],
];
export async function settings(view, { can }) {
  const { data } = await guard(sb.from("dk_site_settings").select("*"));
  const cur = Object.fromEntries(data.map((r) => [r.key, r.value]));
  view.innerHTML = GROUPS.map(([key, title, fields]) => `<form class="card form" data-key="${key}" novalidate><h2><span>${ico("gear")} ${title}</span></h2><div class="grid2">${fields.map(([n, l, t = "text"]) => {
    const val = cur[key]?.[n];
    if (t === "bool") return `<label class="chk"><input type="checkbox" name="${n}" ${val ? "checked" : ""}> ${l}</label>`;
    if (t === "textarea") return `<label class="full">${l}<textarea name="${n}">${esc(val || "")}</textarea></label>`;
    return `<label>${l}<input type="${t}" name="${n}" ${t === "url" || t === "email" ? 'dir="ltr"' : ""} value="${esc(val ?? "")}"></label>`; }).join("")}</div><div><button class="btn btn-primary">حفظ</button></div></form>`).join("")
    + `<div class="card"><h2><span>${ico("download")} النسخ الاحتياطي والتصدير</span></h2>
      <p class="muted">تصدير يدوي لبيانات الموقع. <b>لا يوجد نسخ احتياطي تلقائي مُفعَّل من طرفنا</b> — راجع ملف supabase/README.md لإعداد النسخ على مستوى قاعدة البيانات.</p>
      <div class="row-acts"><button class="btn btn-ghost" data-ex="ads-json">الإعلانات JSON</button><button class="btn btn-ghost" data-ex="ads-csv">الإعلانات CSV</button><button class="btn btn-ghost" data-ex="comp-json">المسابقات JSON</button><button class="btn btn-ghost" data-ex="comp-csv">المسابقات CSV</button><button class="btn btn-ghost" data-ex="svc-json">الخدمات JSON</button><button class="btn btn-ghost" data-ex="set-json">الإعدادات JSON</button></div></div>`;
  if (!can("admin")) $$("button.btn-primary", view).forEach((b) => (b.disabled = true));
  view.addEventListener("submit", async (e) => {
    const f = e.target.closest("form[data-key]"); if (!f) return; e.preventDefault();
    const key = f.dataset.key, fields = GROUPS.find((g) => g[0] === key)[2], v = { ...(cur[key] || {}) };
    for (const [n, , t = "text"] of fields) { const el = f.elements[n]; v[n] = t === "bool" ? el.checked : t === "number" ? +el.value || 0 : el.value.trim(); }
    if (v.whatsapp && !/^https?:\/\//.test(v.whatsapp)) return toast("رابط واتساب يجب أن يبدأ بـ https://", "err");
    try { await saveSetting(key, v); cur[key] = v; } catch { /* */ }
  });
  view.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-ex]"); if (!b) return;
    const d = new Date().toISOString().slice(0, 10), [what, fmt] = b.dataset.ex.split("-");
    const tbl = { ads: ["dk_ads", (q) => q.eq("kind", "ad")], comp: ["dk_ads", (q) => q.eq("kind", "competition")], svc: ["dk_services", (q) => q], set: ["dk_site_settings", (q) => q] }[what];
    const { data: rows, error } = await tbl[1](sb.from(tbl[0]).select("*")).limit(5000);
    if (error) return toast(dbError(error), "err");
    fmt === "csv" ? download(`dakar-${what}-${d}.csv`, toCSV(rows), "text/csv;charset=utf-8") : download(`dakar-${what}-${d}.json`, JSON.stringify(rows, null, 2), "application/json");
    toast(`تم تصدير ${nf(rows.length)} سجل`);
  });
}

/* ===================== المشرفون (Super Admin) ===================== */
async function callAdmin(body) {
  const { data, error } = await sb.functions.invoke("dk-admin-users", { body });
  if (error) { let msg = error.message; try { const j = await error.context?.json?.(); msg = j?.error || msg; } catch { /* */ } throw new Error(msg); }
  if (data?.error) throw new Error(data.error);
  return data;
}
export async function admins(view) {
  async function load() {
    const { data } = await guard(sb.from("dk_admins").select("*").order("created_at"));
    view.innerHTML = `<div class="card"><div class="toolbar"><div class="grow muted">التسجيل العام للمشرفين غير متاح — الإضافة من هنا فقط.</div><button class="btn btn-y" id="addAdm">${ico("plus")} إضافة مشرف</button></div></div>
      <div class="card"><div class="tbl-wrap"><table><thead><tr><th>المشرف</th><th>الدور</th><th>الحالة</th><th>أُنشئ</th><th>إجراءات</th></tr></thead><tbody>${data.map((a) => `<tr data-id="${a.user_id}"><td><b>${esc(a.display_name || "—")}</b><div class="t-sub" dir="ltr">${esc(a.email)}</div></td>
        <td><select data-role ${a.user_id === state.user.id ? "disabled" : ""}>${Object.entries(ROLE_AR).map(([k, l]) => `<option value="${k}" ${k === a.role ? "selected" : ""}>${l}</option>`).join("")}</select></td>
        <td><span class="badge ${a.active ? "b-published" : "b-draft"}">${a.active ? "نشط" : "معطّل"}</span></td><td>${fmtDate(a.created_at)}</td>
        <td><div class="row-acts"><button class="btn btn-ghost btn-sm" data-act="toggle" ${a.user_id === state.user.id ? "disabled" : ""}>${a.active ? "تعطيل" : "تفعيل"}</button><button class="btn btn-ghost btn-sm" data-act="pw">${ico("key")}</button><button class="btn btn-danger btn-sm" data-act="del" ${a.user_id === state.user.id ? "disabled" : ""}>${ico("trash")}</button></div></td></tr>`).join("")}</tbody></table></div>
      <p class="hint"><b>Super Admin:</b> كل الصلاحيات · <b>Admin:</b> الإعلانات والمسابقات والخدمات والإعدادات والسجل · <b>Editor:</b> إضافة وتعديل المحتوى فقط.</p></div>`;
    view.__rows = data;
  }
  const run = async (body, ok) => { try { await callAdmin(body); toast(ok); await load(); } catch (e) { toast(dbError(e), "err"); } };
  view.addEventListener("change", (e) => { const s = e.target.closest("[data-role]"); if (s) run({ action: "update", user_id: s.closest("tr").dataset.id, role: s.value }, "تم تغيير الدور").catch(() => load()); });
  view.addEventListener("click", async (e) => {
    if (e.target.closest("#addAdm")) {
      const m = openModal(`<h3>إضافة مشرف</h3><form class="form" novalidate><label>الاسم<input name="n"></label><label>البريد *<input name="e" type="email" dir="ltr"></label><label>كلمة مرور مؤقتة * (10 أحرف+)<input name="p" type="text" dir="ltr" autocomplete="off"></label>
        <label>الدور<select name="r"><option value="editor">Editor</option><option value="admin">Admin</option><option value="super_admin">Super Admin</option></select></label><p class="form-err"></p><div class="actions"><button class="btn btn-primary">إنشاء</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div></form>`);
      $("form", m.el).addEventListener("submit", async (ev) => {
        ev.preventDefault(); const f = ev.target.elements, btn = $("button", m.el); btn.disabled = true;
        try { await callAdmin({ action: "create", email: f.e.value, password: f.p.value, display_name: f.n.value, role: f.r.value }); toast("تم إنشاء المشرف — أبلغه بكلمة المرور وليغيّرها"); m.close(); load(); }
        catch (ex) { $(".form-err", m.el).textContent = dbError(ex); btn.disabled = false; }
      });
      return;
    }
    const b = e.target.closest("[data-act]"); if (!b) return;
    const id = b.closest("tr").dataset.id, a = view.__rows.find((x) => x.user_id === id);
    if (b.dataset.act === "toggle") run({ action: "update", user_id: id, active: !a.active }, a.active ? "تم التعطيل" : "تم التفعيل");
    if (b.dataset.act === "del" && await confirmBox(`سحب صلاحيات «${a.email}» نهائياً؟`, { danger: true, okText: "سحب الصلاحيات" })) run({ action: "delete", user_id: id }, "تم الحذف");
    if (b.dataset.act === "pw") {
      const m = openModal(`<h3>تعيين كلمة مرور لـ ${esc(a.email)}</h3><form class="form" novalidate><label>كلمة المرور الجديدة (10 أحرف+)<input name="p" type="text" dir="ltr" autocomplete="off"></label><p class="form-err"></p><div class="actions"><button class="btn btn-primary">حفظ</button><button type="button" class="btn btn-ghost" data-close>إلغاء</button></div></form>`);
      $("form", m.el).addEventListener("submit", async (ev) => { ev.preventDefault(); try { await callAdmin({ action: "set_password", user_id: id, password: ev.target.p.value }); toast("تم تغيير كلمة المرور"); m.close(); } catch (ex) { $(".form-err", m.el).textContent = dbError(ex); } });
    }
  });
  await load();
}

/* ===================== سجل النشاطات ===================== */
export async function logs(view) {
  const q = { page: 0, entity: "", action: "" }, PAGE = 20;
  view.innerHTML = `<div class="card"><div class="toolbar"><select id="lE"><option value="">كل العناصر</option>${Object.entries(ENTITY_AR).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select><select id="lA"><option value="">كل العمليات</option>${Object.entries(ACTION_AR).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div><p class="hint">السجل للقراءة فقط — لا يمكن لأي مشرف تعديله أو حذفه.</p></div><div class="card"><div id="lg"></div><div class="pager" id="lp"></div></div>`;
  async function load() {
    let r = sb.from("dk_activity_logs").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(q.page * PAGE, q.page * PAGE + PAGE - 1);
    if (q.entity) r = r.eq("entity", q.entity); if (q.action) r = r.eq("action", q.action);
    const { data, count, error } = await r; if (error) { toast(dbError(error), "err"); return; }
    $("#lg").innerHTML = data.length ? `<div class="tbl-wrap"><table><thead><tr><th>الوقت</th><th>المشرف</th><th>العملية</th><th>العنصر</th><th>التفاصيل</th></tr></thead><tbody>${data.map((l) => `<tr><td>${fmtDateTime(l.created_at)}</td><td dir="ltr">${esc(l.actor_email || "النظام")}</td><td>${ACTION_AR[l.action] || l.action}</td><td>${ENTITY_AR[l.entity] || l.entity}</td><td><b>${esc(l.summary || "")}</b>${l.details?.changed ? `<div class="log-d">عُدّل: ${l.details.changed.map(esc).join("، ")}</div>` : ""}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">لا نشاطات</div>';
    const pages = Math.ceil(count / PAGE);
    $("#lp").innerHTML = pages > 1 ? `<button class="btn btn-ghost btn-sm" ${q.page ? "" : "disabled"} data-p="-1">السابق</button><span class="muted">${q.page + 1} / ${pages}</span><button class="btn btn-ghost btn-sm" ${q.page + 1 < pages ? "" : "disabled"} data-p="1">التالي</button>` : "";
  }
  $("#lE").addEventListener("change", (e) => { q.entity = e.target.value; q.page = 0; load(); });
  $("#lA").addEventListener("change", (e) => { q.action = e.target.value; q.page = 0; load(); });
  $("#lp").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) { q.page += +b.dataset.p; load(); } });
  await load();
}
