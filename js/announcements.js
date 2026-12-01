/* ==========================================================================
   Dakar.net — بيانات الإعلانات (قسم «التسجيلات الإلكترونية»)
   --------------------------------------------------------------------------
   هذا هو المكان الوحيد الذي تعدّله لإدارة الإعلانات. لا تحتاج لتغيير HTML/CSS.

   ➕ إضافة إعلان جديد: انسخ أي كائن داخل ANNOUNCEMENTS وغيّر قيمه، ثم احفظ.

   الحقول:
     id            معرّف فريد بالإنجليزية بدون مسافات (يُستعمل في الرابط #ad/ID)
     title         عنوان الإعلان
     subtitle      سطر توضيحي يظهر في الـ Slider (اختياري)
     category      تصنيف: jobs | scholarship | national | institution | admin | registration
                   (يمكنك إضافة تصنيفات جديدة في CATEGORIES أدناه)
     image         مسار صورة الإعلان داخل assets/images/ads/
     imageFit      "cover" لصورة عريضة تملأ الإطار، أو "contain" لشعار/رسم صغير (الافتراضي)
     publishedAt   تاريخ النشر بالصيغة "YYYY-MM-DD"
     expiresAt     تاريخ انتهاء الإعلان "YYYY-MM-DD" أو null إذا لم يكن له أجل محدد
     featured      true ⇒ يظهر في الـ Slider الرئيسي
     featuredOrder ترتيب الظهور في الـ Slider (الأصغر أولاً)
     detailsUrl    رابط صفحة التفاصيل مستقبلاً. اتركه "" لتظهر صفحة «قيد التطوير»
     demo          true ⇒ تظهر عليه شارة «نموذج تجريبي». احذف السطر أو ضع false للإعلانات الحقيقية.

   ⚠️ الإعلانات الحالية كلها نماذج تجريبية لعرض شكل الواجهة، وليست إعلانات رسمية حقيقية.
   ========================================================================== */

export const ADS_SETTINGS = {
  sliderInterval: 5000,   // مدة عرض كل إعلان في الـ Slider (بالمللي ثانية)
  maxSlides: 5,           // أقصى عدد إعلانات في الـ Slider
  latestLimit: 8,         // أقصى عدد بطاقات في «أحدث الإعلانات»
  hideExpired: false,     // true ⇒ إخفاء الإعلانات المنتهية نهائياً
  showExpiredBadge: true, // إظهار شارة «انتهى التسجيل» على الإعلانات المنتهية
};

export const CATEGORIES = {
  jobs:         { label: "مسابقة توظيف",     icon: "briefcase" },
  scholarship:  { label: "منحة دراسية",      icon: "graduation-cap" },
  national:     { label: "مسابقة وطنية",     icon: "trophy" },
  institution:  { label: "إعلان مؤسسة",      icon: "building-2" },
  admin:        { label: "تسجيلات إدارية",   icon: "file-text" },
  registration: { label: "تسجيلات جديدة",    icon: "user-plus" },
  university:   { label: "تسجيلات جامعية",   icon: "graduation-cap" },
  other:        { label: "خدمات أخرى",       icon: "megaphone" },
};

export const ANNOUNCEMENTS = [
  {
    id: "demo-jobs-ministries",
    title: "في مختلف القطاعات الوزارية",
    subtitle: "نموذج إعلان توظيف لعرض شكل الواجهة (بيانات تجريبية)",
    category: "jobs",
    image: "assets/images/ads/building.webp",
    imageFit: "cover",
    publishedAt: "2026-11-27",
    expiresAt: "2026-12-20",
    featured: true,
    featuredOrder: 1,
    detailsUrl: "",
    demo: true,
  },
  {
    id: "demo-scholarship-abroad",
    title: "منح دراسية بالخارج",
    subtitle: "نموذج إعلان منحة دراسية (بيانات تجريبية)",
    category: "scholarship",
    image: "assets/images/ads/cap.webp",
    publishedAt: "2026-11-26",
    expiresAt: "2027-01-10",
    featured: true,
    featuredOrder: 2,
    detailsUrl: "",
    demo: true,
  },
  {
    id: "demo-new-registrations",
    title: "فتح باب التسجيلات الجديدة",
    subtitle: "نموذج إعلان تسجيلات جديدة (بيانات تجريبية)",
    category: "registration",
    image: "assets/images/ads/laptop.webp",
    imageFit: "cover",
    publishedAt: "2026-11-25",
    expiresAt: "2026-12-31",
    featured: true,
    featuredOrder: 3,
    detailsUrl: "",
    demo: true,
  },
  {
    id: "demo-national-contest",
    title: "مسابقة وطنية مفتوحة للجميع",
    subtitle: "نموذج إعلان مسابقة وطنية (بيانات تجريبية)",
    category: "national",
    image: "assets/images/ads/emblem.webp",
    publishedAt: "2026-11-24",
    expiresAt: "2026-12-28",
    featured: true,
    featuredOrder: 4,
    detailsUrl: "",
    demo: true,
  },
  {
    id: "demo-institution-education",
    title: "توظيف في قطاع التربية",
    subtitle: "نموذج إعلان مؤسسة (بيانات تجريبية)",
    category: "institution",
    image: "assets/images/ads/edu.webp",
    publishedAt: "2026-11-22",
    expiresAt: "2026-12-12",
    featured: false,
    detailsUrl: "",
    demo: true,
  },
  {
    id: "demo-admin-open",
    title: "التسجيلات الإدارية الإلكترونية",
    subtitle: "نموذج إعلان بدون تاريخ انتهاء (بيانات تجريبية)",
    category: "admin",
    image: "assets/images/ads/laptop.webp",
    imageFit: "cover",
    publishedAt: "2026-11-20",
    expiresAt: null,
    featured: false,
    detailsUrl: "",
    demo: true,
  },
  {
    id: "demo-expired-example",
    title: "إعلان منتهٍ (لعرض حالة انتهاء التسجيل)",
    subtitle: "نموذج لإعلان انتهت مدته (بيانات تجريبية)",
    category: "jobs",
    image: "assets/images/ads/emblem.webp",
    publishedAt: "2026-10-30",
    expiresAt: "2026-11-15",
    featured: true,
    featuredOrder: 5,
    detailsUrl: "",
    demo: true,
  },
];

/* ---------------------------------------------------------------
   دوال مساعدة (لا تحتاج لتعديلها)
   --------------------------------------------------------------- */
const MS_DAY = 86400000;
const MONTHS = ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/* ---- بيانات حيّة من Supabase: تحلّ محل العينات التجريبية عند وجود إعلانات منشورة ---- */
export const store = { ads: ANNOUNCEMENTS, live: false };
export function useLiveAds(list) { store.ads = list; store.live = true; }
/** تحديث تسميات التصنيفات من قاعدة البيانات (الأيقونة تبقى من الجدول أعلاه) */
export function setCategories(rows) {
  rows.forEach((r) => { CATEGORIES[r.key] = { label: r.label, icon: CATEGORIES[r.key]?.icon || "megaphone" }; });
}
const isIso = (s) => typeof s === "string" && s.includes("T");

/** تحويل "YYYY-MM-DD" (أو ISO) إلى تاريخ محلي (بداية اليوم) */
export function parseDay(s) {
  if (!s) return null;
  if (isIso(s)) { const d = new Date(s); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };

/** الإعلان منتهٍ إذا مرّ يوم انتهائه (يبقى ظاهراً طوال يوم الانتهاء نفسه) */
export function isExpired(ad) {
  if (isIso(ad.expiresAt)) return new Date(ad.expiresAt) <= new Date();
  const e = parseDay(ad.expiresAt);
  return !!e && e < today();
}

export function formatDate(s) {
  const d = parseDay(s);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "";
}

export function timeAgo(s) {
  const d = parseDay(s);
  if (!d) return "";
  const days = Math.round((today() - d) / MS_DAY);
  if (days <= 0) return "اليوم";
  if (days === 1) return "أمس";
  if (days === 2) return "منذ يومين";
  if (days <= 10) return `منذ ${days} أيام`;
  if (days < 14) return "منذ أسبوع";
  if (days < 30) return `منذ ${Math.floor(days / 7)} أسابيع`;
  if (days < 60) return "منذ شهر";
  if (days < 365) return `منذ ${Math.floor(days / 30)} أشهر`;
  return `منذ ${Math.floor(days / 365)} سنة`;
}

/** كل الإعلانات مرتبة من الأحدث إلى الأقدم، مع احترام إعداد إخفاء المنتهية */
export function getLatest() {
  const t = (a) => (isIso(a.publishedAt) ? new Date(a.publishedAt) : parseDay(a.publishedAt));
  return store.ads
    .filter((a) => !(ADS_SETTINGS.hideExpired && isExpired(a)))
    .sort((a, b) => t(b) - t(a))
    .slice(0, ADS_SETTINGS.latestLimit);
}

/** إعلانات الـ Slider: المميّزة غير المنتهية، حسب featuredOrder */
export function getFeatured() {
  return store.ads
    .filter((a) => a.featured && !isExpired(a))
    .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99))
    .slice(0, ADS_SETTINGS.maxSlides);
}

export const getAd = (id) => store.ads.find((a) => a.id === id) || null;
