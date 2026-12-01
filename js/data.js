/* ==========================================================================
   Dakar.net — جلب البيانات الحيّة من Supabase (قراءة فقط، بمفتاح publishable).
   - بدون مكتبة: fetch مباشر إلى REST (الحماية الفعلية عبر RLS في القاعدة).
   - Cache في sessionStorage لمدة CACHE_MS لتسريع التنقل.
   - عند الفشل (انقطاع/خطأ) نرجع null ويستمر الموقع بالبيانات الاحتياطية.
   ========================================================================== */
import { SUPABASE_URL, SUPABASE_KEY, MEDIA_BUCKET } from "./supabase-config.js";

const CACHE_MS = 60_000;
const TIMEOUT_MS = 6_000;
const KEY = "dk-data-v1";

export const mediaUrl = (p) => {
  if (!p) return "";
  if (/^https?:/i.test(p) || p.startsWith("assets/")) return p;
  return `${SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${p.split("/").map(encodeURIComponent).join("/")}`;
};

async function get(path) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY }, signal: ctl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

let pending = null;
/** يعيد { ads, services, settings, categories } أو null */
export function loadSiteData({ force = false } = {}) {
  if (!force) {
    try {
      const c = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (c && Date.now() - c.t < CACHE_MS) return Promise.resolve(c.d);
    } catch { /* */ }
  }
  pending ||= (async () => {
    try {
      const now = encodeURIComponent(new Date().toISOString());
      const [ads, services, settings, categories] = await Promise.all([
        get(`dk_ads?select=id,kind,title,summary,content,image,extra_images,category,publish_at,expires_at,external_url,is_slider,slider_order,organization,sector,positions,wilaya,requirements,education_level,registration_start,registration_url,pdf&status=eq.published&publish_at=lte.${now}&order=publish_at.desc&limit=200`),
        get("dk_services?select=*&order=sort_order"),
        get("dk_site_settings?select=key,value"),
        get("dk_categories?select=key,label&active=eq.true&order=sort_order"),
      ]);
      const d = { ads, services, settings: Object.fromEntries(settings.map((r) => [r.key, r.value])), categories };
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); } catch { /* */ }
      return d;
    } catch (e) {
      console.warn("[dakar] تعذّر جلب البيانات الحيّة — استعمال البيانات الاحتياطية", e.message);
      try { const c = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (c) return c.d; } catch { /* */ }
      return null;
    } finally { pending = null; }
  })();
  return pending;
}

/** تحويل صف قاعدة البيانات إلى شكل الإعلان المستعمل في الواجهة */
export function toAd(r) {
  return {
    id: r.id, title: r.title, subtitle: r.summary || "", category: r.category || "other",
    image: mediaUrl(r.image) || "assets/images/ads/emblem.webp", imageFit: r.image ? "cover" : "contain",
    publishedAt: r.publish_at, expiresAt: r.expires_at || "", featured: !!r.is_slider, featuredOrder: r.slider_order ?? 99,
    detailsUrl: "", demo: false, live: true, raw: r,
  };
}
