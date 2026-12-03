-- المرحلة 3: استبدال خدمة «برامج سطح المكتب» بـ«متجرنا» (تُطبَّق بعد نشر الواجهة الجديدة على GitHub Pages)
update public.dk_services
set key = 'store', title = 'متجرنا', subtitle = 'Dakar.net Store',
    description = 'متجر حواسيب وقطع وشاشات وملحقات — اطلب بسهولة.',
    card_text = 'حواسيب، قطع، شاشات وملحقات — اطلب بسهولة',
    image = 'assets/images/card-store.svg', icon = 'shopping-cart', color = 'purple', items = '{}'::text[]
where key = 'desktop';
-- إعدادات واجهة المتجر (تُعدَّل من لوحة التحكم): dk_site_settings.key = 'store' → {subtitle, trust[3], banner}
