import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * گیت کنترل کیفیت RTL:
 * از به کار بردن کلاس‌های فیزیکی چپ/راست Tailwind و ترفندهای کد ناقص (TODO/FIXME) در src جلوگیری می‌کند.
 */
const ROOT = join(process.cwd(), "src");

const FORBIDDEN_RTL_CLASS_REGEX =
  /(?:^|[\s"'`:])(?:ml-|mr-|pl-|pr-|left-|right-|text-left\b|text-right\b|rounded-l-|rounded-r-|border-l\b|border-r\b|border-l-|border-r-)/g;

const FORBIDDEN_TODO_REGEX = /\/\/\s*(?:TODO|FIXME)\b/g;

function collectFiles(dir) {
  const entries = readdirSync(dir);
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    if (full.includes("generated")) continue;
    const stat = statSync(full);
    if (stat.isDirectory()) {
      files.push(...collectFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

const violations = [];

for (const file of collectFiles(ROOT)) {
  const content = readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    FORBIDDEN_RTL_CLASS_REGEX.lastIndex = 0;
    const rtlMatch = FORBIDDEN_RTL_CLASS_REGEX.exec(line);
    if (rtlMatch) {
      violations.push(
        `${relative(process.cwd(), file)}:${idx + 1} -> کلاس فیزیکی غیرمجاز RTL یافت شد: "${rtlMatch[0].trim()}" (از ms-/me-/ps-/pe-/start-/end-/text-start/text-end استفاده کنید)`,
      );
    }
    FORBIDDEN_TODO_REGEX.lastIndex = 0;
    if (FORBIDDEN_TODO_REGEX.test(line)) {
      violations.push(
        `${relative(process.cwd(), file)}:${idx + 1} -> کامنت ناتمام TODO/FIXME مجاز نیست.`,
      );
    }
  });
}

if (violations.length > 0) {
  console.error("❌ خطا در ممیزی قوانین RTL و کیفیت کد:");
  for (const v of violations) {
    console.error("  -", v);
  }
  process.exit(1);
}

console.log("✅ ممیزی قوانین منطقی RTL و عدم وجود TODO با موفقیت پاس شد.");
