-- Dakar.net — المرحلة 2 / 3: التخزين + البيانات الأولية + triggers السجل
-- Storage: مجموعة مستقلة (لا نلمس مجموعة images الخاصة بالتطبيق الآخر). المجلدات: ads/ competitions/ services/ pdf/ site/
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dakar-media', 'dakar-media', true, 10485760,
        array['image/jpeg','image/png','image/webp','image/gif','application/pdf'])
on conflict (id) do nothing;

create policy "dk media staff read" on storage.objects for select to authenticated
  using (bucket_id = 'dakar-media' and (select dk_private.is_staff()));
create policy "dk media staff insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'dakar-media' and (select dk_private.is_staff()));
create policy "dk media staff update" on storage.objects for update to authenticated
  using (bucket_id = 'dakar-media' and (select dk_private.is_staff()))
  with check (bucket_id = 'dakar-media' and (select dk_private.is_staff()));
create policy "dk media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'dakar-media' and (select dk_private.is_admin()));

-- بيانات أولية (لا إعلانات وهمية: الموقع يستعمل العينات التجريبية فقط إذا كانت القاعدة بلا إعلانات)
insert into public.dk_categories (key, label, icon, sort_order) values
 ('jobs','مسابقات التوظيف','briefcase',1),('admin','التسجيلات الإدارية','building-2',2),
 ('scholarship','المنح الدراسية','graduation-cap',3),('national','المسابقات الوطنية','trophy',4),
 ('university','التسجيلات الجامعية','school',5),('other','خدمات أخرى','layout-grid',6);

insert into public.dk_services (key, title, subtitle, description, image, icon, color, items, sort_order) values
 ('print','الطباعة والتصميم','Print & Design','نصمم ونطبع موادك الدعائية والإدارية بجودة عالية وبألوان واضحة وتشطيب احترافي.','assets/images/card-print.webp','printer','blue',
   array['طباعة Posters بمقاسات مختلفة','طباعة Stickers وملصقات مخصصة','Business Cards — بطاقات أعمال','طباعة الوثائق والملفات','أغلفة الكراريس والملصقات'],1),
 ('desktop','برامج سطح المكتب','Desktop Software','نحوّل احتياجك إلى برنامج يعمل على الحاسوب بواجهة واضحة وأداء موثوق.','assets/images/card-desktop.webp','code-xml','purple',
   array['تطوير برامج Desktop','حلول برمجية مخصصة حسب احتياجك'],2),
 ('mobile','تطبيقات الهاتف ومواقع الويب','Mobile & Web','من الفكرة إلى التطبيق أو الموقع الجاهز: تصميم عصري وتجربة استخدام سلسة على كل الأجهزة.','assets/images/card-mobile.webp','smartphone','green',
   array['تطوير تطبيقات Android و iOS','تصميم وتطوير مواقع الويب'],3),
 ('cyber','الأمن السيبراني','Cyber Security','نساعدك على حماية حضورك الرقمي وتقليل مخاطر الاختراق وسرقة الحسابات.','assets/images/card-cyber.webp','lock','emerald',
   array['حماية المواقع','حماية صفحات وحسابات التواصل الاجتماعي','فحص الأمان وتحسين الحماية'],4),
 ('games','شحن الألعاب','Game Top-up','اشحن حسابك في ألعابك المفضلة بسهولة وبشكل سريع.','assets/images/card-games.webp','gamepad-2','orange',
   array['PUBG Mobile UC','Free Fire Diamonds'],5),
 ('register','التسجيلات الإلكترونية','Online Registrations','نرافقك خطوة بخطوة في إتمام تسجيلاتك وإجراءاتك الرقمية دون تعقيد.','assets/images/card-register.webp','file-text','violet',
   array['التسجيلات الجامعية','التسجيلات المهنية والإدارية','ملء الاستمارات الإلكترونية'],6);

insert into public.dk_site_settings (key, value) values
 ('site', '{"name":"Dakar.net","slogan":"Print • Develop • Protect","description":"خدمات الطباعة والبرمجة والحماية الرقمية وشحن الألعاب والتسجيلات الإلكترونية.","email":"dakar.28.fr@gmail.com","phone":"+213667929643","whatsapp":"https://wa.me/213667929643","telegram":"https://t.me/BENSALAHHAMMADI"}'),
 ('social', '{"facebook":"","youtube":"","tiktok":"","discord":""}'),
 ('slider', '{"interval":5000,"maxSlides":5,"autoplay":true}'),
 ('ads', '{"latestLimit":8,"hideExpired":false,"showExpiredBadge":true}'),
 ('analytics', '{"enabled":true}'),
 ('seo', '{"title":"Dakar.net — Print • Develop • Protect","description":"خدمات الطباعة والبرمجة والأمن السيبراني وشحن الألعاب والتسجيلات الإلكترونية","ogImage":""}'),
 ('notifications', '{"expiringDays":7}');

-- triggers سجل النشاط (بعد البذر كي لا تُسجَّل البيانات الأولية)
create trigger t_log_ads after insert or update or delete on public.dk_ads for each row execute function dk_private.log_change();
create trigger t_log_services after insert or update or delete on public.dk_services for each row execute function dk_private.log_change();
create trigger t_log_settings after insert or update or delete on public.dk_site_settings for each row execute function dk_private.log_change();
create trigger t_log_admins after insert or update or delete on public.dk_admins for each row execute function dk_private.log_change();
create trigger t_log_categories after insert or update or delete on public.dk_categories for each row execute function dk_private.log_change();
