/* بيانات الخدمات المعروضة في نافذة التفاصيل (Modal).
   يمكنك تعديل النصوص هنا بحرية. المفتاح (print, desktop...) يطابق data-service في index.html */

export const SERVICES = {
  print: {
    icon: "printer",
    color: "blue",
    title: "الطباعة والتصميم",
    sub: "Print & Design",
    img: "assets/images/card-print.webp",
    intro: "نصمم ونطبع موادك الدعائية والإدارية بجودة عالية وبألوان واضحة وتشطيب احترافي.",
    items: [
      "طباعة Posters بمقاسات مختلفة",
      "طباعة Stickers وملصقات مخصصة",
      "Business Cards — بطاقات أعمال",
      "طباعة الوثائق والملفات",
      "أغلفة الكراريس والملصقات",
    ],
  },
  desktop: {
    icon: "code-xml",
    color: "purple",
    title: "برامج سطح المكتب",
    sub: "Desktop Software",
    img: "assets/images/card-desktop.webp",
    intro: "نحوّل احتياجك إلى برنامج يعمل على الحاسوب بواجهة واضحة وأداء موثوق.",
    items: [
      "تطوير برامج Desktop",
      "حلول برمجية مخصصة حسب احتياجك",
    ],
  },
  mobile: {
    icon: "smartphone",
    color: "green",
    title: "تطبيقات الهاتف ومواقع الويب",
    sub: "Mobile & Web",
    img: "assets/images/card-mobile.webp",
    intro: "من الفكرة إلى التطبيق أو الموقع الجاهز: تصميم عصري وتجربة استخدام سلسة على كل الأجهزة.",
    items: [
      "تطوير تطبيقات Android و iOS",
      "تصميم وتطوير مواقع الويب",
    ],
  },
  cyber: {
    icon: "lock",
    color: "emerald",
    title: "الأمن السيبراني",
    sub: "Cyber Security",
    img: "assets/images/card-cyber.webp",
    intro: "نساعدك على حماية حضورك الرقمي وتقليل مخاطر الاختراق وسرقة الحسابات.",
    items: [
      "حماية المواقع",
      "حماية صفحات وحسابات التواصل الاجتماعي",
      "فحص الأمان وتحسين الحماية",
    ],
  },
  games: {
    icon: "gamepad-2",
    color: "orange",
    title: "شحن الألعاب",
    sub: "Game Top-up",
    img: "assets/images/card-games.webp",
    intro: "اشحن حسابك في ألعابك المفضلة بسهولة وبشكل سريع.",
    items: [
      "PUBG Mobile UC",
      "Free Fire Diamonds",
    ],
  },
  register: {
    icon: "file-text",
    color: "violet",
    title: "التسجيلات الإلكترونية",
    sub: "Online Registrations",
    img: "assets/images/card-register.webp",
    intro: "نرافقك خطوة بخطوة في إتمام تسجيلاتك وإجراءاتك الرقمية دون تعقيد.",
    items: [
      "التسجيلات الجامعية",
      "التسجيلات المهنية والإدارية",
      "ملء الاستمارات الإلكترونية",
    ],
  },
};
