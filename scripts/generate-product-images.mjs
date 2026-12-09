import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve(process.cwd(), "public", "images", "products");
fs.mkdirSync(outDir, { recursive: true });

const PRODUCTS = [
  { id: "p01", title: "سرم هیالورونیک اسید", brand: "L'ORÉAL", bg1: "#EFF6FF", bg2: "#DBEAFE", accent: "#2563EB", shape: "serum" },
  { id: "p02", title: "ضدآفتاب بی‌رنگ SPF50", brand: "LAFARRERR", bg1: "#FFF7ED", bg2: "#FFEDD5", accent: "#EA580C", shape: "tube" },
  { id: "p03", title: "شامپو ضدریزش کافئین", brand: "ALPECIN", bg1: "#F8FAFC", bg2: "#E2E8F0", accent: "#0F172A", shape: "bottle" },
  { id: "p04", title: "ریمل حجم‌دهنده اکستریم", brand: "ESSENCE", bg1: "#FDF2F8", bg2: "#FCE7F3", accent: "#DB2777", shape: "mascara" },
  { id: "p05", title: "ادوپرفیوم ساواج", brand: "DIOR", bg1: "#F1F5F9", bg2: "#CBD5E1", accent: "#1E293B", shape: "perfume" },
  { id: "p06", title: "ادوپرفیوم لیبره", brand: "YSL", bg1: "#FEFCE8", bg2: "#FEF08A", accent: "#CA8A04", shape: "perfume" },
  { id: "p07", title: "بادی اسپلش پیور سداکشن", brand: "VICTORIA'S", bg1: "#FFF1F2", bg2: "#FFE4E6", accent: "#E11D48", shape: "spray" },
  { id: "p08", title: "سرویس قابلمه ۱۰ پارچه", brand: "MGS", bg1: "#FAF5FF", bg2: "#F3E8FF", accent: "#7E22CE", shape: "pot" },
  { id: "p09", title: "اسپرسوساز دلونگی ۶۸۵", brand: "DeLonghi", bg1: "#F8FAFC", bg2: "#E2E8F0", accent: "#334155", shape: "espresso" },
  { id: "p10", title: "کتری و قوری استیل", brand: "KORKMAZ", bg1: "#F0FDFA", bg2: "#CCFBF1", accent: "#0F766E", shape: "kettle" },
  { id: "p11", title: "قرص ظرفشویی کوانتوم", brand: "FINISH", bg1: "#EFF6FF", bg2: "#DBEAFE", accent: "#1D4ED8", shape: "box" },
  { id: "p12", title: "اپل واچ سری ۹", brand: "APPLE", bg1: "#F8FAFC", bg2: "#E2E8F0", accent: "#0F172A", shape: "watch" },
  { id: "p13", title: "ایرپادز پرو نسل ۲", brand: "APPLE", bg1: "#F9FAFB", bg2: "#F3F4F6", accent: "#111827", shape: "earbuds" },
  { id: "p14", title: "پاوربانک ۲۰۰۰۰ فست", brand: "ANKER", bg1: "#ECFEFF", bg2: "#CFFAFE", accent: "#0891B2", shape: "powerbank" },
  { id: "p15", title: "توپ فوتبال الرحله پرو", brand: "ADIDAS", bg1: "#F0FDF4", bg2: "#DCFCE7", accent: "#16A34A", shape: "ball" },
  { id: "p16", title: "دسته بازی DualSense", brand: "SONY PS5", bg1: "#EEF2FF", bg2: "#E0E7FF", accent: "#4338CA", shape: "gamepad" },
  { id: "p17", title: "مت یوگا ۱۰ میلی‌متر", brand: "KAIROS", bg1: "#F0FDF4", bg2: "#D1FAE5", accent: "#059669", shape: "mat" },
  { id: "p18", title: "پک خشکبار چهارمغز", brand: "کوکام", bg1: "#FFFBEB", bg2: "#FEF3C7", accent: "#D97706", shape: "jar" },
  { id: "p19", title: "خرما مضافتی ممتاز بم", brand: "کوکام", bg1: "#FEF2F2", bg2: "#FEE2E2", accent: "#991B1B", shape: "box" },
  { id: "p20", title: "چای سیاه ممتاز لاهیجان", brand: "کوکام", bg1: "#ECFDF5", bg2: "#D1FAE5", accent: "#047857", shape: "box" },
];

function renderShape(shape, accent) {
  switch (shape) {
    case "serum":
      return `
        <rect x="335" y="290" width="130" height="230" rx="22" fill="white" stroke="${accent}" stroke-width="6"/>
        <rect x="355" y="340" width="90" height="140" rx="10" fill="${accent}" fill-opacity="0.14"/>
        <rect x="368" y="245" width="64" height="45" rx="8" fill="${accent}"/>
        <rect x="385" y="185" width="30" height="60" rx="14" fill="#1E293B"/>
      `;
    case "tube":
      return `
        <path d="M330 200 H470 L445 480 H355 Z" fill="white" stroke="${accent}" stroke-width="6" stroke-linejoin="round"/>
        <rect x="358" y="250" width="84" height="90" rx="10" fill="${accent}" fill-opacity="0.18"/>
        <rect x="370" y="480" width="60" height="40" rx="8" fill="${accent}"/>
      `;
    case "bottle":
      return `
        <rect x="325" y="260" width="150" height="260" rx="34" fill="${accent}" fill-opacity="0.92"/>
        <rect x="350" y="315" width="100" height="140" rx="14" fill="white"/>
        <rect x="365" y="200" width="70" height="60" rx="10" fill="#1E293B"/>
      `;
    case "mascara":
      return `
        <rect x="365" y="290" width="70" height="230" rx="18" fill="${accent}"/>
        <rect x="365" y="190" width="70" height="100" rx="12" fill="#0F172A"/>
        <rect x="380" y="330" width="40" height="120" rx="6" fill="white" fill-opacity="0.22"/>
      `;
    case "perfume":
      return `
        <rect x="310" y="275" width="180" height="235" rx="26" fill="${accent}" fill-opacity="0.88" stroke="#0F172A" stroke-width="4"/>
        <rect x="345" y="325" width="110" height="110" rx="12" fill="white" fill-opacity="0.9"/>
        <rect x="365" y="210" width="70" height="65" rx="10" fill="#0F172A"/>
      `;
    case "spray":
      return `
        <rect x="335" y="265" width="130" height="255" rx="40" fill="${accent}" fill-opacity="0.85"/>
        <rect x="355" y="325" width="90" height="130" rx="14" fill="white" fill-opacity="0.92"/>
        <rect x="375" y="195" width="50" height="70" rx="12" fill="#E2E8F0" stroke="#94A3B8" stroke-width="3"/>
      `;
    case "pot":
      return `
        <rect x="275" y="320" width="250" height="165" rx="24" fill="${accent}" fill-opacity="0.88"/>
        <rect x="240" y="355" width="35" height="24" rx="10" fill="#334155"/>
        <rect x="525" y="355" width="35" height="24" rx="10" fill="#334155"/>
        <path d="M285 320 C285 270 515 270 515 320 Z" fill="#E2E8F0"/>
        <rect x="375" y="258" width="50" height="22" rx="8" fill="#1E293B"/>
      `;
    case "espresso":
      return `
        <rect x="290" y="220" width="220" height="300" rx="24" fill="#334155"/>
        <rect x="315" y="245" width="170" height="90" rx="12" fill="#E2E8F0"/>
        <rect x="330" y="455" width="140" height="45" rx="8" fill="#0F172A"/>
        <rect x="365" y="370" width="70" height="65" rx="12" fill="white"/>
      `;
    case "kettle":
      return `
        <path d="M295 495 L325 300 H475 L505 495 Z" fill="#CBD5E1" stroke="#475569" stroke-width="5"/>
        <path d="M475 340 C545 340 545 450 495 455" fill="none" stroke="${accent}" stroke-width="18" stroke-linecap="round"/>
        <rect x="355" y="255" width="90" height="45" rx="12" fill="${accent}"/>
      `;
    case "watch":
      return `
        <rect x="350" y="185" width="100" height="360" rx="28" fill="${accent}"/>
        <rect x="315" y="265" width="170" height="200" rx="38" fill="#0F172A" stroke="#64748B" stroke-width="6"/>
        <rect x="333" y="283" width="134" height="164" rx="26" fill="#1E293B"/>
        <circle cx="400" cy="365" r="42" fill="none" stroke="#38BDF8" stroke-width="8"/>
      `;
    case "earbuds":
      return `
        <rect x="285" y="260" width="230" height="220" rx="56" fill="white" stroke="#CBD5E1" stroke-width="6"/>
        <line x1="288" y1="340" x2="512" y2="340" stroke="#E2E8F0" stroke-width="5"/>
        <circle cx="400" cy="385" r="9" fill="#22C55E"/>
      `;
    case "powerbank":
      return `
        <rect x="310" y="210" width="180" height="310" rx="24" fill="#0F172A"/>
        <rect x="330" y="235" width="140" height="55" rx="12" fill="${accent}"/>
        <circle cx="400" cy="445" r="14" fill="#38BDF8"/>
      `;
    case "ball":
      return `
        <circle cx="400" cy="365" r="145" fill="white" stroke="#1E293B" stroke-width="6"/>
        <polygon points="400,295 455,335 435,400 365,400 345,335" fill="${accent}"/>
        <circle cx="400" cy="365" r="145" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="16 14"/>
      `;
    case "gamepad":
      return `
        <rect x="260" y="295" width="280" height="145" rx="68" fill="white" stroke="#CBD5E1" stroke-width="6"/>
        <rect x="335" y="315" width="130" height="65" rx="16" fill="#0F172A"/>
        <circle cx="325" cy="405" r="24" fill="#334155"/>
        <circle cx="475" cy="405" r="24" fill="#334155"/>
        <circle cx="495" cy="338" r="10" fill="${accent}"/>
      `;
    case "mat":
      return `
        <rect x="255" y="305" width="290" height="120" rx="60" fill="${accent}"/>
        <ellipse cx="505" cy="365" rx="34" ry="58" fill="#064E3B" fill-opacity="0.35"/>
        <rect x="355" y="295" width="18" height="140" rx="8" fill="#0F172A"/>
      `;
    case "jar":
      return `
        <rect x="300" y="265" width="200" height="245" rx="34" fill="#FEF3C7" stroke="#D97706" stroke-width="6"/>
        <rect x="320" y="220" width="160" height="45" rx="12" fill="#92400E"/>
        <circle cx="365" cy="370" r="22" fill="#B45309"/>
        <circle cx="425" cy="360" r="24" fill="#78350F"/>
        <circle cx="395" cy="425" r="25" fill="#D97706"/>
      `;
    case "box":
    default:
      return `
        <rect x="285" y="235" width="230" height="275" rx="24" fill="white" stroke="${accent}" stroke-width="6"/>
        <rect x="310" y="275" width="180" height="125" rx="14" fill="${accent}" fill-opacity="0.16"/>
        <rect x="335" y="425" width="130" height="22" rx="11" fill="${accent}"/>
      `;
  }
}

for (const item of PRODUCTS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <linearGradient id="bg-${item.id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${item.bg1}"/>
      <stop offset="100%" stop-color="${item.bg2}"/>
    </linearGradient>
    <radialGradient id="shadow-${item.id}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#0F172A" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#0F172A" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="800" rx="48" fill="url(#bg-${item.id})"/>
  <ellipse cx="400" cy="545" rx="185" ry="34" fill="url(#shadow-${item.id})"/>
  ${renderShape(item.shape, item.accent)}
  <rect x="220" y="610" width="360" height="58" rx="29" fill="white" fill-opacity="0.92"/>
  <text x="400" y="646" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="22" font-weight="bold" fill="#0F172A">${item.brand}</text>
  <text x="400" y="715" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="24" font-weight="bold" fill="#334155">${item.title}</text>
</svg>`;
  fs.writeFileSync(path.join(outDir, `${item.id}.svg`), svg, "utf8");
}

console.log(`✅ Generated ${PRODUCTS.length} product images in ${outDir}`);
