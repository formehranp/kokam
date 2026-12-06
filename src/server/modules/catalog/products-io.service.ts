import ExcelJS from "exceljs";
import { z } from "zod";
import { normalizePersianText, toEnglishDigits } from "@/lib/persian";

export interface ProductExportRow {
  sku: string;
  name: string;
  categorySlug: string;
  brandSlug: string;
  basePriceRial: string;
  salePriceRial: string;
  stockQuantity: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  weightGrams: number;
}

const CSV_HEADERS = [
  "sku",
  "name",
  "categorySlug",
  "brandSlug",
  "basePriceRial",
  "salePriceRial",
  "stockQuantity",
  "status",
  "weightGrams",
] as const;

/**
 * جلوگیری از حمله CSV Formula Injection هنگام باز کردن فایل خروجی در Excel.
 */
export function escapeCsvCell(rawValue: string | number): string {
  let str = String(rawValue ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeProductsToCsv(rows: readonly ProductExportRow[]): string {
  const lines: string[] = [CSV_HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.sku,
        row.name,
        row.categorySlug,
        row.brandSlug,
        row.basePriceRial,
        row.salePriceRial,
        row.stockQuantity,
        row.status,
        row.weightGrams,
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(","),
    );
  }
  // درج BOM برای نمایش صحیح کاراکترهای فارسی در اکسل ویندوز
  return `\uFEFF${lines.join("\r\n")}`;
}

export async function serializeProductsToXlsx(
  rows: readonly ProductExportRow[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("محصولات کوکام", {
    views: [{ rightToLeft: true }],
  });

  sheet.columns = [
    { header: "sku", key: "sku", width: 18 },
    { header: "name", key: "name", width: 36 },
    { header: "categorySlug", key: "categorySlug", width: 24 },
    { header: "brandSlug", key: "brandSlug", width: 18 },
    { header: "basePriceRial", key: "basePriceRial", width: 18 },
    { header: "salePriceRial", key: "salePriceRial", width: 18 },
    { header: "stockQuantity", key: "stockQuantity", width: 14 },
    { header: "status", key: "status", width: 14 },
    { header: "weightGrams", key: "weightGrams", width: 14 },
  ];

  for (const row of rows) {
    sheet.addRow(row);
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

const importRowSchema = z.object({
  sku: z.string().min(1).max(100),
  name: z.string().min(2).max(250),
  categorySlug: z.string().min(1).max(200),
  brandSlug: z.string().max(200).optional().default(""),
  basePriceRial: z
    .string()
    .transform((v) => BigInt(toEnglishDigits(v).replace(/[,٬\s]/g, ""))),
  salePriceRial: z
    .string()
    .optional()
    .transform((v) => {
      const clean = v ? toEnglishDigits(v).replace(/[,٬\s]/g, "") : "";
      return clean ? BigInt(clean) : null;
    }),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  weightGrams: z.coerce.number().int().min(0).default(0),
});

export type ParsedImportProductRow = z.infer<typeof importRowSchema>;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export function parseProductsCsv(csvText: string): {
  rows: ParsedImportProductRow[];
  errors: string[];
} {
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], errors: ["فایل CSV فاقد ردیف داده است."] };
  }

  const headers = parseCsvLine(lines[0] ?? "");
  const rows: ParsedImportProductRow[] = [];
  const errors: string[] = [];

  for (let idx = 1; idx < lines.length; idx += 1) {
    const values = parseCsvLine(lines[idx] ?? "");
    const record: Record<string, string> = {};
    headers.forEach((h, i) => {
      record[h] = (values[i] ?? "").replace(/^'/, "");
    });

    const parsed = importRowSchema.safeParse({
      ...record,
      name: normalizePersianText(record["name"] ?? ""),
    });

    if (!parsed.success) {
      errors.push(`ردیف ${idx + 1}: اطلاعات نامعتبر است.`);
    } else {
      rows.push(parsed.data);
    }
  }

  return { rows, errors };
}

export async function parseProductsXlsx(buffer: Buffer): Promise<{
  rows: ParsedImportProductRow[];
  errors: string[];
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { rows: [], errors: ["فایل اکسل فاقد شیت معتبر است."] };
  }

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell((cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? "").trim();
  });

  const rows: ParsedImportProductRow[] = [];
  const errors: string[] = [];

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const record: Record<string, string> = {};
    row.eachCell((cell, colNumber) => {
      const key = headers[colNumber];
      if (key) {
        record[key] = String(cell.value ?? "").trim();
      }
    });

    const parsed = importRowSchema.safeParse({
      ...record,
      name: normalizePersianText(record["name"] ?? ""),
    });

    if (!parsed.success) {
      errors.push(`ردیف ${rowNumber}: اطلاعات نامعتبر است.`);
    } else {
      rows.push(parsed.data);
    }
  });

  return { rows, errors };
}
