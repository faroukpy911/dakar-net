-- نص البطاقة القصير للخدمات (الصفحة الرئيسية)
alter table public.dk_services add column if not exists card_text text;
update public.dk_services set card_text = case key
  when 'mobile' then 'تطوير تطبيقات Android و iOS ومواقع ويب احترافية'
  when 'desktop' then 'برمجة وتطوير برامج احترافية'
  when 'print' then 'بوسترات، ملصقات، بطاقات أعمال ووثائق بجودة عالية'
  when 'register' then 'مساعدتك في جميع التسجيلات والإجراءات الرقمية'
  when 'games' then 'شحن شدات PUBG و Free Fire جواهر'
  when 'cyber' then 'حماية وتأمين المواقع والحسابات'
end where card_text is null;
update public.dk_services set title = 'خدمات الطباعة والتصميم' where key = 'print';
