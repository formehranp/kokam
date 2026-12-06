"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getDictionary } from "@/i18n";
import { toEnglishDigits } from "@/lib/persian";

const t = getDictionary();

export interface FilterCatalogOptions {
  categories: Array<{ name: string; slug: string }>;
  brands: Array<{ name: string; slug: string }>;
  current: {
    q: string;
    category: string;
    brand: string;
    minPriceToman: string;
    maxPriceToman: string;
    inStock: boolean;
    onSale: boolean;
    sort: string;
  };
}

function FilterFormFields({
  categories,
  brands,
  state,
  setState,
  onApply,
  onClear,
}: {
  categories: FilterCatalogOptions["categories"];
  brands: FilterCatalogOptions["brands"];
  state: FilterCatalogOptions["current"];
  setState: React.Dispatch<React.SetStateAction<FilterCatalogOptions["current"]>>;
  onApply: () => void;
  onClear: () => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-foreground">
          {t.checkout.productsPage.categoryFilter}
        </label>
        <select
          value={state.category}
          onChange={(ev) =>
            setState((prev) => ({ ...prev, category: ev.target.value }))
          }
          className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
        >
          <option value="">{t.checkout.productsPage.allCategories}</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-foreground">
          {t.checkout.productsPage.brandFilter}
        </label>
        <select
          value={state.brand}
          onChange={(ev) =>
            setState((prev) => ({ ...prev, brand: ev.target.value }))
          }
          className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
        >
          <option value="">{t.checkout.productsPage.allBrands}</option>
          {brands.map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Input
          value={state.minPriceToman}
          onChange={(ev) =>
            setState((prev) => ({
              ...prev,
              minPriceToman: toEnglishDigits(ev.target.value),
            }))
          }
          placeholder={t.checkout.productsPage.minPrice}
          inputMode="numeric"
        />
        <Input
          value={state.maxPriceToman}
          onChange={(ev) =>
            setState((prev) => ({
              ...prev,
              maxPriceToman: toEnglishDigits(ev.target.value),
            }))
          }
          placeholder={t.checkout.productsPage.maxPrice}
          inputMode="numeric"
        />
      </div>

      <label className="flex min-h-11 cursor-pointer items-center justify-between rounded-xl border border-border px-3 text-sm font-medium">
        <span>{t.checkout.productsPage.inStockOnly}</span>
        <input
          type="checkbox"
          checked={state.inStock}
          onChange={(ev) =>
            setState((prev) => ({ ...prev, inStock: ev.target.checked }))
          }
          className="size-4 accent-primary"
        />
      </label>

      <label className="flex min-h-11 cursor-pointer items-center justify-between rounded-xl border border-border px-3 text-sm font-medium">
        <span>{t.checkout.productsPage.onSaleOnly}</span>
        <input
          type="checkbox"
          checked={state.onSale}
          onChange={(ev) =>
            setState((prev) => ({ ...prev, onSale: ev.target.checked }))
          }
          className="size-4 accent-primary"
        />
      </label>

      <div className="flex gap-2 pt-2">
        <Button type="button" onClick={onApply} className="flex-1">
          {t.checkout.productsPage.applyFilters}
        </Button>
        <Button type="button" variant="outline" onClick={onClear}>
          {t.checkout.productsPage.clearFilters}
        </Button>
      </div>
    </div>
  );
}

export function ProductsFilterControls({
  categories,
  brands,
  current,
}: FilterCatalogOptions): React.JSX.Element {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [state, setState] = React.useState(current);

  function buildUrl(nextState: FilterCatalogOptions["current"]): string {
    const params = new URLSearchParams();
    if (nextState.q) params.set("q", nextState.q);
    if (nextState.category) params.set("category", nextState.category);
    if (nextState.brand) params.set("brand", nextState.brand);
    if (nextState.minPriceToman) params.set("minPrice", nextState.minPriceToman);
    if (nextState.maxPriceToman) params.set("maxPrice", nextState.maxPriceToman);
    if (nextState.inStock) params.set("inStock", "1");
    if (nextState.onSale) params.set("filter", "sale");
    if (nextState.sort && nextState.sort !== "newest") {
      params.set("sort", nextState.sort);
    }
    const qs = params.toString();
    return qs ? `/products?${qs}` : "/products";
  }

  function applyFilters(): void {
    setOpen(false);
    router.push(buildUrl(state));
  }

  function clearFilters(): void {
    const cleared: FilterCatalogOptions["current"] = {
      q: "",
      category: "",
      brand: "",
      minPriceToman: "",
      maxPriceToman: "",
      inStock: false,
      onSale: false,
      sort: "newest",
    };
    setState(cleared);
    setOpen(false);
    router.push("/products");
  }

  return (
    <>
      {/* نوار فیلتر و مرتب‌سازی موبایل + دکمه Bottom Sheet */}
      <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="default" className="gap-2">
              <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
              <span>{t.checkout.productsPage.filterButton}</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" closeLabel={t.common.nav.closeMenu}>
            <SheetHeader className="border-b border-border pb-3">
              <SheetTitle>{t.checkout.productsPage.filterTitle}</SheetTitle>
            </SheetHeader>
            <div className="overflow-y-auto px-5 pb-6">
              <FilterFormFields
                categories={categories}
                brands={brands}
                state={state}
                setState={setState}
                onApply={applyFilters}
                onClear={clearFilters}
              />
            </div>
          </SheetContent>
        </Sheet>

        <select
          aria-label={t.checkout.productsPage.sortLabel}
          value={state.sort}
          onChange={(ev) => {
            const next = { ...state, sort: ev.target.value };
            setState(next);
            router.push(buildUrl(next));
          }}
          className="min-h-11 rounded-full border border-border bg-card px-4 text-xs font-semibold"
        >
          <option value="newest">{t.checkout.productsPage.sortNewest}</option>
          <option value="bestselling">{t.checkout.productsPage.sortBestselling}</option>
          <option value="price_asc">{t.checkout.productsPage.sortPriceAsc}</option>
          <option value="price_desc">{t.checkout.productsPage.sortPriceDesc}</option>
          <option value="top_rated">{t.checkout.productsPage.sortTopRated}</option>
        </select>
      </div>

      {/* سایدبار فیلتر دسکتاپ */}
      <aside className="hidden rounded-2xl border border-border bg-card p-5 lg:block">
        <h2 className="mb-4 text-base font-extrabold text-foreground">
          {t.checkout.productsPage.filterTitle}
        </h2>
        <FilterFormFields
          categories={categories}
          brands={brands}
          state={state}
          setState={setState}
          onApply={applyFilters}
          onClear={clearFilters}
        />
      </aside>
    </>
  );
}
