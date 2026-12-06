import { describe, expect, it } from "vitest";
import { sanitizeRichHtml } from "@/lib/security/sanitize";
import {
  buildCategoryTree,
  type FlatCategoryNode,
  wouldCreateCategoryCycle,
} from "./categories.service";
import { isSaleCurrentlyActive } from "./products.service";
import {
  escapeCsvCell,
  parseProductsCsv,
  parseProductsXlsx,
  serializeProductsToCsv,
  serializeProductsToXlsx,
} from "./products-io.service";

describe("Phase 2 catalog: category tree, cycle detection, HTML sanitization, sale window, and CSV/XLSX I/O", () => {
  it("builds a sorted 3-level category tree and detects cycles before reparenting", () => {
    const flat: FlatCategoryNode[] = [
      {
        id: "root-1",
        parentId: null,
        level: 0,
        materializedPath: "/",
        name: "سوپرمارکت و خوراکی",
        slug: "سوپرمارکت-و-خوراکی",
        description: null,
        imageUrl: null,
        imageAlt: null,
        iconName: null,
        sortOrder: 0,
        isActive: true,
        seoTitle: null,
        seoDescription: null,
        isNoIndex: false,
      },
      {
        id: "child-1",
        parentId: "root-1",
        level: 1,
        materializedPath: "/root-1/",
        name: "لبنیات",
        slug: "لبنیات",
        description: null,
        imageUrl: null,
        imageAlt: null,
        iconName: null,
        sortOrder: 0,
        isActive: true,
        seoTitle: null,
        seoDescription: null,
        isNoIndex: false,
      },
      {
        id: "leaf-1",
        parentId: "child-1",
        level: 2,
        materializedPath: "/root-1/child-1/",
        name: "شیر تازه",
        slug: "شیر-تازه",
        description: null,
        imageUrl: null,
        imageAlt: null,
        iconName: null,
        sortOrder: 0,
        isActive: true,
        seoTitle: null,
        seoDescription: null,
        isNoIndex: false,
      },
    ];

    const tree = buildCategoryTree(flat);
    expect(tree).toHaveLength(1);
    expect(tree[0]?.children[0]?.children[0]?.slug).toBe("شیر-تازه");

    // Moving root-1 under its grandchild leaf-1 must be detected as a cycle
    expect(wouldCreateCategoryCycle(flat, "root-1", "leaf-1")).toBe(true);
    expect(wouldCreateCategoryCycle(flat, "leaf-1", "root-1")).toBe(false);
  });

  it("strips XSS script tags and javascript: links while keeping safe Persian HTML formatting", () => {
    const dirty =
      '<h2>مشخصات</h2><p>توضیح <strong>مهم</strong></p><script>alert(1)</script><a href="javascript:alert(2)">کلیک</a>';
    const clean = sanitizeRichHtml(dirty);
    expect(clean).toContain("<h2>مشخصات</h2>");
    expect(clean).toContain("<strong>مهم</strong>");
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("javascript:");
  });

  it("evaluates timed flash-sale windows accurately", () => {
    const now = new Date("2026-12-06T12:00:00.000Z");
    const past = new Date("2026-12-05T00:00:00.000Z");
    const future = new Date("2026-12-07T00:00:00.000Z");

    expect(isSaleCurrentlyActive(1000000n, 800000n, past, future, now)).toBe(true);
    expect(isSaleCurrentlyActive(1000000n, 800000n, future, null, now)).toBe(false);
    expect(isSaleCurrentlyActive(1000000n, 1200000n, past, future, now)).toBe(false);
  });

  it("exports and re-imports products cleanly in CSV (with formula injection protection) and XLSX", async () => {
    expect(escapeCsvCell("=SUM(A1:A10)")).toBe("'=SUM(A1:A10)");

    const sample = [
      {
        sku: "KKM-1001",
        name: "پک خشکبار چهارمغز ممتاز ۵۰۰ گرمی",
        categorySlug: "خشکبار",
        brandSlug: "کوکام",
        basePriceRial: "6800000",
        salePriceRial: "5440000",
        stockQuantity: 25,
        status: "PUBLISHED" as const,
        weightGrams: 500,
      },
    ];

    const csv = serializeProductsToCsv(sample);
    const parsedCsv = parseProductsCsv(csv);
    expect(parsedCsv.errors).toHaveLength(0);
    expect(parsedCsv.rows[0]?.basePriceRial).toBe(6800000n);
    expect(parsedCsv.rows[0]?.stockQuantity).toBe(25);

    const xlsxBuf = await serializeProductsToXlsx(sample);
    const parsedXlsx = await parseProductsXlsx(xlsxBuf);
    expect(parsedXlsx.errors).toHaveLength(0);
    expect(parsedXlsx.rows[0]?.sku).toBe("KKM-1001");
    expect(parsedXlsx.rows[0]?.salePriceRial).toBe(5440000n);
  });
});
