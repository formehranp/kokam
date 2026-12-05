import { describe, expect, it } from "vitest";
import { getDictionary } from "./index";

describe("Persian i18n dictionary", () => {
  it("exposes complete common, storefront, admin, and validation namespaces", () => {
    const t = getDictionary();
    expect(t.common.brand.name).toBe("کوکام");
    expect(t.storefront.categoriesSection.items.supermarket.slug).toBe(
      "سوپرمارکت-و-خوراکی",
    );
    expect(t.admin.roles.SUPER_ADMIN).toBe("مدیرکل");
    expect(t.validation.invalidPhone.length).toBeGreaterThan(5);
  });
});
