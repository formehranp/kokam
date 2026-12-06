import { expect, test } from "@playwright/test";

test.describe("Kokam Storefront RTL & Payment Callback E2E", () => {
  test("renders Persian RTL storefront without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(html).toHaveAttribute("lang", "fa");

    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasOverflow).toBe(false);
  });

  test("handles missing/duplicate payment callback safely without crashing", async ({
    page,
  }) => {
    await page.goto(
      "/api/payment/zarinpal/callback?Authority=A00000000000000000000000000000000000&Status=NOK",
    );
    await expect(page).toHaveURL(/\/payment\/callback/);
    await expect(page.locator("body")).toContainText("پرداخت");
  });
});
