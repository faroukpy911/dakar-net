# Dakar.net — إعداد Supabase والنسخ الاحتياطي

## المعمارية
- **GitHub Pages**: يستضيف الكود فقط (الموقع + `/admin/`).
- **Supabase** (مشروع `zefhyryxmookorclmdip`، eu-central-1): البيانات المتغيرة (Postgres) + الدخول (Auth) + الملفات (Storage، مجموعة `dakar-media`) + دالة إدارة المشرفين (Edge Function `dk-admin-users`).
- ⚠️ المشروع **مشترك مع تطبيق آخر** (توصيل طعام). لذلك كل جداولنا بالبادئة `dk_` ولا نلمس جداوله/مجموعاته. أي حساب Auth موجود **لا يملك أي صلاحية** ما لم يكن في `dk_admins`. يُفضَّل مستقبلاً نقل Dakar.net إلى مشروع Supabase خاص به (انسخ `migrations/` ثم غيّر `js/supabase-config.js`).

## الجداول
| الجدول | الغرض |
|---|---|
| `dk_admins` | المشرفون وأدوارهم (`super_admin` / `admin` / `editor`) — بديل جدولَي profiles وroles (أبسط وأأمن، ويتجنّب تعارض `profiles` الموجود) |
| `dk_ads` | الإعلانات **والمسابقات** (العمود `kind`) — دُمجت لاشتراكها في معظم الحقول وكي يعمل Slider والعرض بمصدر واحد |
| `dk_ads_effective` | عرض يحسب الحالة الفعلية: draft / scheduled / published / expired / paused / archived |
| `dk_categories`, `dk_services`, `dk_site_settings` | التصنيفات، الخدمات، الإعدادات |
| `dk_analytics_events` | أحداث الزيارات (بلا بيانات شخصية) — تُكتب فقط عبر `dk_track` |
| `dk_activity_logs` | سجل النشاط — يُكتب بـ triggers فقط، للقراءة فقط |
| `dk_notifications` | التنبيهات (تُولَّد عبر `dk_refresh_notifications`) |

## الأمان (RLS)
- الزائر (anon) يقرأ فقط: الإعلانات `published` التي حان وقتها، الخدمات الظاهرة، الإعدادات، التصنيفات. لا يكتب شيئاً إلا استدعاء `dk_track`.
- Editor: يضيف/يعدّل الإعلانات والمسابقات والملفات (لا حذف). Admin: + الحذف والخدمات والإعدادات والسجل. Super Admin: + المشرفون.
- الصلاحيات تُفرض في القاعدة (RLS + دوال في schema خاص `dk_private`)، لا بإخفاء الأزرار.
- لا يمكن حذف/تعطيل آخر Super Admin (trigger).
- مفتاح `service_role` **لا يوجد** في أي ملف؛ يعيش فقط في بيئة Edge Function.
- مفتاح `sb_publishable_…` في `js/supabase-config.js` علني بالتصميم.

## إعدادات يدوية مطلوبة في لوحة Supabase (لا تتم عبر الكود)
1. **Authentication → Sign In / Providers → عطّل «Allow new users to sign up»** (لا تسجيل عام؛ المشرفون يُضافون من لوحتنا فقط).
2. **Authentication → Providers → Email → فعّل «Leaked password protection»**.
3. **Authentication → URL Configuration**: ضع `https://faroukpy911.github.io/dakar-net/admin/` ضمن Redirect URLs (لاستعادة كلمة المرور).
4. غيّر كلمة المرور المؤقتة للـ Super Admin الأول فور أول دخول.

## إضافة مشرف
من اللوحة: **المشرفون ← إضافة مشرف** (Super Admin فقط). تُنشأ كلمة مرور مؤقتة تُسلَّم للمشرف ليغيّرها.

## النسخ الاحتياطي (صدق: لا شيء تلقائي من طرفنا)
- **من اللوحة**: الإعدادات ← «النسخ الاحتياطي والتصدير» (JSON/CSV للإعلانات والمسابقات والخدمات والإعدادات). هذا يدوي.
- **قاعدة البيانات كاملة**: Supabase Free لا يوفّر نسخاً يومية قابلة للاستعادة؛ الخطط المدفوعة توفّرها (Database → Backups). بديل يدوي:
  ```bash
  supabase login && supabase link --project-ref zefhyryxmookorclmdip
  supabase db dump --schema public -f backup-$(date +%F).sql     # البنية والبيانات
  ```
  الصور/PDF في Storage: حمّلها من لوحة Supabase (Storage → dakar-media) أو بـ `supabase storage` CLI.
- لم نُعدّ ولم نختبر أي نسخ تلقائي؛ إن أردته (GitHub Action أسبوعي مثلاً) يحتاج مفتاح DB سري يوضع في GitHub Secrets.
- الحذف في اللوحة دائماً بتأكيد صريح، والأرشفة متاحة بدل الحذف.

## قيود وصدق
- «الزوار» = جلسات متصفح (تقريبي)، ليست أشخاصاً. نحترم Do-Not-Track. الدولة تُقرأ من ترويسة Cloudflare إن توفرت وإلا تُترك فارغة.
- بيئة التطوير لم تصل إلى Supabase الفعلي عبر الشبكة، لذا اختُبرت: (1) قاعدة البيانات مباشرة بمحاكاة الأدوار، (2) الواجهات ببيانات مُحاكاة. **يلزم تجربة الدخول والإضافة مرة على الموقع المنشور.**

## المتجر (Dakar.net Store)

- الجداول: `dk_product_categories`, `dk_products`, `dk_product_images` (الهجرة `005_store_catalog.sql`). الطلبات والعملاء تأتي في هجرات لاحقة.
- الزائر يقرأ أعمدة محددة فقط من `dk_products` (لا الكمية الدقيقة ولا الحالة اليدوية) والمنتجات المخفية/المؤرشفة لا تظهر له.
- `availability` يحسبها trigger من `status` + `quantity` + `low_stock_threshold`.
- الصور تُضغط في المتصفح (WebP ≤ 1400px) وتُرفع إلى `dakar-media/products/` — الحد 8 صور لكل منتج.
