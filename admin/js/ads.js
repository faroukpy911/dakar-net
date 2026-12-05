/* إدارة الإعلانات والمسابقات (CRUD كامل) — نفس الوحدة تخدم الصفحتين عبر kind */
import { sb, state, $, $$, esc, ico, toast, guard, dbError, openModal, confirmBox, fmtDate, fmtDateTime, toLocalInput, fromLocalInput, mediaUrl, uploadFile, UPLOAD_RULES, STATUS_LABEL, tone, debounce, publicUrl } from "./core.js";

const PAGE = 10;
const ONLY_ADMIN_DELETE = true;

export default async function ads(view, { arg: kind = "ad", can }) {
  const { data: cats } = await guard(sb.from("dk_categories").select("key,label").order("sort_order"));
  const catMap = Object.fromEntries(cats.map((c) => [c.key, c.label]));
  const q = { page: 0, search: "", status: "", cat: "" };
  const isComp = kind === "competition";
  const noun = isComp ? "مسابقة" : "إعلان";

  view.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="grow"><input type="search" id="fSearch" placeholder="بحث بالعنوان…" aria-label="بحث"></div>
        <select id="fStatus" aria-label="الحالة"><option value="">كل الحالات</option>${Object.entries(STATUS_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
        <select id="fCat" aria-label="التصنيف"><option value="">كل التصنيفات</option>${cats.map((c) => `<option value="${c.key}">${esc(c.label)}</option>`).join("")}</select>
        <button class="btn btn-y" id="addBtn">${ico("plus")} إضافة ${noun}</button>
      </div>
    </div>
    <div class="card"><div id="tbl"></div><div class="pager" id="pager"></div></div>`;

  async function load() {
    const tbl = $("#tbl");
    tbl.innerHTML = '<div class="skeleton"></div><br><div class="skeleton" style="width:80%"></div><br><div class="skeleton" style="width:60%"></div>';
    let r = sb.from("dk_ads_effective").select("*", { count: "exact" }).eq("kind", kind).order("created_at", { ascending: false }).range(q.page * PAGE, q.page * PAGE + PAGE - 1);
    if (q.status) r = r.eq("effective_status", q.status);
    if (q.cat) r = r.eq("category", q.cat);
    if (q.search) r = r.ilike("title", `%${q.search.replace(/[%_,()]/g, " ")}%`);
    const { data, count, error } = await r;
    if (error) { toast(dbError(error), "err"); tbl.innerHTML = `<div class="empty">${esc(dbError(error))}</div>`; return; }
    if (!data.length) { tbl.innerHTML = `<div class="empty">${ico("megaphone")}<p>لا توجد ${isComp ? "مسابقات" : "إعلانات"} مطابقة.</p></div>`; $("#pager").innerHTML = ""; return; }
    tbl.innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>الصورة</th><th>العنوان</th><th>التصنيف</th><th>الحالة</th><th>النشر</th><th>الانتهاء</th><th>إجراءات</th></tr></thead><tbody>${data.map(row).join("")}</tbody></table></div>`;
    const pages = Math.ceil(count / PAGE);
    $("#pager").innerHTML = pages > 1 ? `<button class="btn btn-ghost btn-sm" ${q.page ? "" : "disabled"} data-p="-1">السابق</button><span class="muted">${q.page + 1} / ${pages} (${count})</span><button class="btn btn-ghost btn-sm" ${q.page + 1 < pages ? "" : "disabled"} data-p="1">التالي</button>` : `<span class="muted">${count} نتيجة</span>`;
    window.__adsRows = Object.fromEntries(data.map((d) => [d.id, d]));
  }
  const row = (a) => {
    const st = a.effective_status;
    return `<tr data-id="${a.id}"><td>${a.image ? `<img class="thumb" loading="lazy" src="${esc(mediaUrl(a.image))}" alt="">` : '<div class="thumb"></div>'}</td>
      <td><div class="t-title">${esc(a.title)}</div>${a.is_slider ? `<span class="badge tn-gold">Slider #${a.slider_order}</span>` : ""}</td>
      <td>${esc(catMap[a.category] || "—")}</td><td><span class="badge tn-${tone(st)}">${STATUS_LABEL[st]}</span></td>
      <td>${fmtDate(a.publish_at)}</td><td>${a.expires_at ? fmtDate(a.expires_at) : "—"}</td>
      <td><div class="row-acts">
        <button class="btn btn-ghost btn-sm" data-a="edit" title="تعديل">${ico("edit")}</button>
        ${a.status === "published" ? `<button class="btn btn-ghost btn-sm" data-a="pause" title="إيقاف مؤقت">إيقاف</button>` : a.status !== "archived" ? `<button class="btn btn-ghost btn-sm" data-a="publish" title="نشر">نشر</button>` : `<button class="btn btn-ghost btn-sm" data-a="unarchive">استرجاع</button>`}
        ${a.status !== "archived" ? `<button class="btn btn-ghost btn-sm" data-a="archive" title="أرشفة">${ico("archive")}</button>` : ""}
        ${can("admin") ? `<button class="btn btn-danger btn-sm" data-a="delete" title="حذف">${ico("trash")}</button>` : ""}
      </div></td></tr>`;
  };

  $("#tbl").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const id = b.closest("tr").dataset.id, a = window.__adsRows[id];
    const setStatus = async (status, msg) => { await guard(sb.from("dk_ads").update({ status }).eq("id", id), msg); load(); };
    switch (b.dataset.a) {
      case "edit": return openForm(a);
      case "publish": return setStatus("published", "تم النشر");
      case "pause": return setStatus("paused", "تم الإيقاف المؤقت");
      case "unarchive": return setStatus("draft", "تم الاسترجاع كمسودة");
      case "archive": if (await confirmBox(`أرشفة «${a.title}»؟ يمكن استرجاعها لاحقاً.`, { okText: "أرشفة" })) setStatus("archived", "تمت الأرشفة"); return;
      case "delete":
        if (await confirmBox(`حذف «${a.title}» نهائياً؟ لا يمكن التراجع (فكّر في الأرشفة بدلاً من الحذف).`, { danger: true, okText: "حذف نهائي", title: "حذف نهائي" })) {
          await guard(sb.from("dk_ads").delete().eq("id", id), "تم الحذف"); load();
        }
    }
  });
  $("#pager").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) { q.page += +b.dataset.p; load(); } });
  $("#fSearch").addEventListener("input", debounce((e) => { q.search = e.target.value.trim(); q.page = 0; load(); }));
  $("#fStatus").addEventListener("change", (e) => { q.status = e.target.value; q.page = 0; load(); });
  $("#fCat").addEventListener("change", (e) => { q.cat = e.target.value; q.page = 0; load(); });
  $("#addBtn").addEventListener("click", () => openForm(null));

  /* ---------- النموذج ---------- */
  function openForm(a) {
    const v = a || { kind, status: "draft", publish_at: new Date().toISOString(), is_slider: false, slider_order: 0, extra_images: [], category: cats[0]?.key };
    const f = { image: v.image || "", extra: [...(v.extra_images || [])], pdf: v.pdf || "" };
    const m = openModal(`
      <h3>${a ? "تعديل" : "إضافة"} ${noun}</h3>
      <form class="form" id="adForm" novalidate>
        <label>العنوان *<input name="title" maxlength="200" required value="${esc(v.title || "")}"></label>
        <label>وصف مختصر<input name="summary" maxlength="500" value="${esc(v.summary || "")}"></label>
        <label>المحتوى / التفاصيل<textarea name="content" rows="5">${esc(v.content || "")}</textarea></label>
        <div class="grid3">
          <label>التصنيف<select name="category">${cats.map((c) => `<option value="${c.key}" ${c.key === v.category ? "selected" : ""}>${esc(c.label)}</option>`).join("")}</select></label>
          <label>الحالة<select name="status">${["draft", "published", "paused", "archived"].map((s) => `<option value="${s}" ${s === v.status ? "selected" : ""}>${STATUS_LABEL[s]}${s === "published" ? " (يُجدول إن كان التاريخ مستقبلاً)" : ""}</option>`).join("")}</select></label>
          <label>ترتيب العرض<input type="number" name="sort_order" value="${v.sort_order ?? 0}"></label>
        </div>
        <div class="grid2">
          <label>تاريخ ووقت النشر<input type="datetime-local" name="publish_at" value="${toLocalInput(v.publish_at)}"></label>
          <label>تاريخ الانتهاء (اختياري)<input type="datetime-local" name="expires_at" value="${toLocalInput(v.expires_at)}"></label>
        </div>
        <label>رابط خارجي (اختياري)<input type="url" name="external_url" dir="ltr" placeholder="https://" value="${esc(v.external_url || "")}"></label>
        ${isComp ? `
        <h3 style="margin:6px 0 0">بيانات المسابقة</h3>
        <div class="grid2">
          <label>المؤسسة / الوزارة<input name="organization" value="${esc(v.organization || "")}"></label>
          <label>القطاع<input name="sector" value="${esc(v.sector || "")}"></label>
          <label>عدد المناصب<input type="number" min="0" name="positions" value="${v.positions ?? ""}"></label>
          <label>الولاية<input name="wilaya" value="${esc(v.wilaya || "")}"></label>
          <label>المستوى الدراسي المطلوب<input name="education_level" value="${esc(v.education_level || "")}"></label>
          <label>بداية التسجيل<input type="date" name="registration_start" value="${v.registration_start || ""}"></label>
          <label class="full">رابط التسجيل الرسمي<input type="url" name="registration_url" dir="ltr" placeholder="https://" value="${esc(v.registration_url || "")}"></label>
          <label class="full">شروط المشاركة<textarea name="requirements" rows="3">${esc(v.requirements || "")}</textarea></label>
        </div>` : ""}
        <div class="drop" id="imgDrop"><img id="imgPrev" alt="" ${f.image ? `src="${esc(mediaUrl(f.image))}"` : "hidden"}><div class="meta"><b>الصورة الرئيسية</b><span class="hint">${UPLOAD_RULES.image.label}</span><input type="file" id="imgFile" accept="image/jpeg,image/png,image/webp,image/gif"><span class="hint" id="imgState"></span></div></div>
        <div class="drop"><div class="meta"><b>صور إضافية (اختياري)</b><input type="file" id="extraFile" accept="image/jpeg,image/png,image/webp,image/gif" multiple><div id="extraList" class="hint"></div></div></div>
        ${isComp ? `<div class="drop"><div class="meta"><b>ملف PDF (اختياري)</b><span class="hint">${UPLOAD_RULES.pdf.label}</span><input type="file" id="pdfFile" accept="application/pdf"><span class="hint" id="pdfState">${f.pdf ? "يوجد ملف مرفوع" : ""}</span></div></div>` : ""}
        <div class="grid2">
          <label class="chk"><input type="checkbox" name="is_slider" ${v.is_slider ? "checked" : ""}> يظهر في Slider الرئيسي</label>
          <label>ترتيبه في Slider<input type="number" name="slider_order" value="${v.slider_order ?? 0}"></label>
        </div>
        <p class="form-err" id="adErr" role="alert"></p>
        <div class="actions"><button class="btn btn-primary" type="submit">حفظ</button><button class="btn btn-ghost" type="button" id="pvBtn">معاينة</button><button class="btn btn-ghost" type="button" data-close>إلغاء</button></div>
      </form>`, { wide: true });
    const form = $("#adForm", m.el);
    const renderExtra = () => { $("#extraList", m.el).innerHTML = f.extra.map((p, i) => `<span class="badge tn-off">صورة ${i + 1} <a href="#" data-rm="${i}" aria-label="إزالة">✕</a></span>`).join(" "); };
    renderExtra();
    $("#extraList", m.el).addEventListener("click", (e) => { const r = e.target.closest("[data-rm]"); if (r) { e.preventDefault(); f.extra.splice(+r.dataset.rm, 1); renderExtra(); } });
    const folder = isComp ? "competitions" : "ads";
    const up = async (file, kind2, folder2, stateEl) => {
      stateEl.textContent = "جارٍ الرفع…";
      try { const p = await uploadFile(file, folder2, kind2); stateEl.textContent = "تم الرفع ✓"; return p; }
      catch (ex) { stateEl.textContent = ""; toast(ex.message, "err"); return null; }
    };
    $("#imgFile", m.el).addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      const p = await up(file, "image", folder, $("#imgState", m.el)); if (!p) { e.target.value = ""; return; }
      f.image = p; const im = $("#imgPrev", m.el); im.src = publicUrl(p); im.hidden = false;
    });
    $("#extraFile", m.el).addEventListener("change", async (e) => {
      for (const file of e.target.files) { const p = await up(file, "image", folder, $("#extraList", m.el)); if (p) f.extra.push(p); }
      e.target.value = ""; renderExtra();
    });
    $("#pdfFile", m.el)?.addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      const p = await up(file, "pdf", "pdf", $("#pdfState", m.el)); if (p) f.pdf = p; else e.target.value = "";
    });

    const collect = () => {
      const g = (n) => form.elements[n]?.value?.trim() ?? "";
      const o = {
        kind, title: g("title"), summary: g("summary") || null, content: form.elements.content.value.trim() || null,
        category: g("category") || null, status: g("status"), sort_order: +g("sort_order") || 0,
        publish_at: fromLocalInput(g("publish_at")) || new Date().toISOString(), expires_at: fromLocalInput(g("expires_at")),
        external_url: g("external_url") || null, image: f.image || null, extra_images: f.extra,
        is_slider: form.elements.is_slider.checked, slider_order: +g("slider_order") || 0,
      };
      if (isComp) Object.assign(o, {
        organization: g("organization") || null, sector: g("sector") || null, positions: g("positions") === "" ? null : +g("positions"),
        wilaya: g("wilaya") || null, education_level: g("education_level") || null, registration_start: g("registration_start") || null,
        registration_url: g("registration_url") || null, requirements: form.elements.requirements.value.trim() || null, pdf: f.pdf || null,
      });
      return o;
    };
    const validate = (o) => {
      if (o.title.length < 3) return "العنوان قصير (3 أحرف على الأقل)";
      if (o.expires_at && new Date(o.expires_at) <= new Date(o.publish_at)) return "تاريخ الانتهاء يجب أن يكون بعد تاريخ النشر";
      for (const u of [o.external_url, o.registration_url]) if (u && !/^https?:\/\//i.test(u)) return "الروابط يجب أن تبدأ بـ http:// أو https://";
      if (o.is_slider && !o.image) return "الإعلان في Slider يحتاج صورة رئيسية";
      return "";
    };
    $("#pvBtn", m.el).addEventListener("click", () => {
      const o = collect();
      const dl = o.expires_at ? `آخر أجل: ${fmtDate(o.expires_at)}` : "التسجيل مفتوح";
      openModal(`<h3>معاينة (كما سيظهر في Slider)</h3><div class="preview"><div class="pb"><span class="pv-tag">${esc(catMap[o.category] || "")}</span><b style="font-size:20px">${esc(o.title)}</b><span class="muted">${esc(o.summary || "")}</span><span class="pv-dead">${dl}</span></div>${o.image ? `<img src="${esc(mediaUrl(o.image))}" alt="">` : "<div></div>"}</div><div class="actions"><button class="btn btn-ghost" data-close>إغلاق</button></div>`, { wide: true });
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const o = collect(), err = validate(o), btn = $("button[type=submit]", form);
      $("#adErr", m.el).textContent = err; if (err) return;
      btn.disabled = true;
      try {
        if (a) await guard(sb.from("dk_ads").update(o).eq("id", a.id), "تم الحفظ");
        else await guard(sb.from("dk_ads").insert(o), `تمت إضافة ال${noun}`);
        m.close(); load();
      } catch { /* الرسالة ظهرت */ } finally { btn.disabled = false; }
    });
  }

  await load();
  if (location.hash.includes("?new")) { history.replaceState(null, "", location.hash.split("?")[0]); openForm(null); }
}
