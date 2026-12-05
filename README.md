# Dakar.net — موقع تعريفي (GitHub Pages)

موقع ثابت بـ HTML + CSS + JavaScript، بدون Backend ولا قاعدة بيانات.

## هيكل الملفات
```
dakar-net/
├── index.html          الصفحة الوحيدة (تبويبان: الرئيسية + اتصل بنا)
├── css/style.css       كل التنسيقات (RTL، Responsive، الوضع الليلي)
├── js/config.js        ⭐ روابط التواصل (المكان الوحيد الذي تعدّله)
├── js/services.js      نصوص نافذة تفاصيل كل خدمة
├── js/main.js          التبويبات، الوضع الليلي، النافذة، الحركات
├── assets/images/      اللوغو وصور الهيرو والخدمات + الأيقونات
├── .nojekyll
└── README.md
```

## ⭐ تعديل روابط التواصل
افتح `js/config.js` وغيّر القيم فقط (واتساب، تيليغرام، البريد، الهاتف) — فيه تعليقات تشرح الصيغة. كل الأزرار تتحدّث تلقائياً.

## التشغيل محلياً
الموقع يستعمل ES Modules، لذلك لا يعمل بفتح الملف مباشرة (file://)، شغّل خادماً محلياً:
```
cd dakar-net
python -m http.server 8000
```
ثم افتح http://localhost:8000

## النشر على GitHub Pages
1. أنشئ مستودعاً جديداً على GitHub (مثلاً `dakar-net`).
2. ارفع محتوى المجلد (index.html في الجذر):
   ```
   git init && git add . && git commit -m "Dakar.net"
   git branch -M main
   git remote add origin https://github.com/USERNAME/dakar-net.git
   git push -u origin main
   ```
3. من المستودع: Settings ← Pages ← Source: Deploy from a branch ← Branch: `main` / `(root)` ← Save.
4. بعد دقيقة يظهر الرابط: `https://USERNAME.github.io/dakar-net/`

الخطوط تُحمَّل من Google Fonts (تحتاج إنترنت).

## منصة الإعلانات (التسجيلات الإلكترونية)
- كل البيانات في `js/announcements.js`: أضف إعلاناً بنسخ كائن من `ANNOUNCEMENTS` (id, title, category, image, publishedAt, expiresAt, featured, featuredOrder).
- `featured: true` يضعه في السلايدر؛ الأحدث يظهر أولاً؛ الإعلان المنتهي يظهر بشارة «انتهى التسجيل» (أو يُخفى بـ `hideExpired: true`).
- الإعلانات الحالية **تجريبية** وعليها شارة «تجريبي» — احذفها واستبدلها ببياناتك (وأزل `demo: true`).
- لربط صفحة تفاصيل حقيقية لاحقاً ضع `detailsUrl` في الإعلان؛ وإلا تفتح صفحة «قيد التطوير» `#ad/<id>`.

## لوحة التحكم و Supabase (جديد)
- لوحة التحكم: `/admin/` — الدخول بحساب مشرف. الموقع العام يقرأ الإعلانات والخدمات والإعدادات من Supabase تلقائياً (بدون commit جديد)، وإن تعذّر الاتصال يعمل بالبيانات الاحتياطية المحلية.
- الإعداد والأمان والنسخ الاحتياطي: `supabase/README.md`. الـ SQL في `supabase/migrations/`.
- ما دامت القاعدة بلا إعلانات منشورة تظهر العينات التجريبية (الموسومة «تجريبي»)؛ بمجرد نشر إعلان حقيقي تختفي.


## صفحة «التصميم والتطوير»
- الواجهة: `#dev` (js/dev.js + css/dev.css) وتفاصيل المشروع `#project/<id>`.
- البيانات من Supabase: `dk_dev_services` و `dk_projects` و `dk_project_requests` (الهجرة `supabase/migrations/007_dev_page.sql`).
- الطلبات تُرسل عبر الدالة `dk_submit_project_request` فقط، ولا يستطيع الزائر قراءتها (RLS).
- اللوحة: مشاريع التصميم والتطوير • طلبات المشاريع • خدمات التصميم والتطوير • محتوى صفحة التطوير.
- نصوص الـ Hero من `dk_site_settings` المفتاح `devpage`.

## المتجر — المرحلة 4: السلة والطلبات
- السلة (`js/cart.js` + `css/cart.css`): محفوظة في المتصفح، والسعر الحقيقي يُحسب في القاعدة.
- الجداول (`supabase/migrations/008_store_orders.sql`): `dk_customers` `dk_orders` `dk_order_items` `dk_inventory_movements`.
- `dk_place_order`: إنشاء الطلب من الزائر (تحقق + حد معدّل + honeypot + خصم VIP تلقائي + إشعار).
- `dk_set_order_status`: للمشرفين فقط؛ خصم المخزون عند «تأكيد» الطلب وإرجاعه عند الإلغاء، مع تسجيل كل حركة.
- لا يقرأ الزائر أي طلب أو زبون. واجهة إدارة الطلبات في المرحلة 5.

## المتجر — المرحلة 5: إدارة الطلبات (اللوحة ← المتجر ← الطلبات)
- قائمة مع فلترة (حالة/تاريخ/بحث) وإحصائيات وتصدير CSV.
- تفاصيل الطلب: تأكيد (يخصم المخزون) ← شحن ← تسليم، أو إلغاء (يُرجع المخزون)، مع ملاحظة داخلية وواتساب وطباعة.
- الإيرادات تشمل الطلبات المكتملة فقط. تغيير الحالة يتم حصراً عبر الدالة `dk_set_order_status`.
