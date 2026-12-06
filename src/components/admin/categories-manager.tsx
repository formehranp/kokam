"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { GripVertical, Plus, Tag, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/i18n";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import type { FlatCategoryNode } from "@/server/modules/catalog/categories.service";

const t = getDictionary();

export interface BrandItem {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface AttributeItem {
  id: string;
  name: string;
  slug: string;
  inputType: string;
  values: Array<{ id: string; value: string; colorHex: string | null }>;
}

export interface CategoriesManagerProps {
  initialCategories: FlatCategoryNode[];
  initialBrands: BrandItem[];
  initialAttributes: AttributeItem[];
}

export function CategoriesManager({
  initialCategories,
  initialBrands,
  initialAttributes,
}: CategoriesManagerProps): React.JSX.Element {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<"CATEGORIES" | "BRANDS" | "ATTRIBUTES">(
    "CATEGORIES",
  );
  const [customOrder, setCustomOrder] = React.useState<FlatCategoryNode[] | null>(
    null,
  );
  const categories = customOrder ?? initialCategories;
  const [draggedId, setDraggedId] = React.useState<string | null>(null);
  const orderDirty = customOrder !== null;

  // فرم دسته جدید
  const [catName, setCatName] = React.useState("");
  const [catSlug, setCatSlug] = React.useState("");
  const [catParentId, setCatParentId] = React.useState<string>("");

  // فرم برند جدید
  const [brandName, setBrandName] = React.useState("");

  // فرم ویژگی جدید
  const [attrName, setAttrName] = React.useState("");
  const [attrValuesRaw, setAttrValuesRaw] = React.useState("");

  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);

  function handleDrop(targetId: string): void {
    if (!draggedId || draggedId === targetId) return;
    const base = customOrder ?? initialCategories;
    const fromIndex = base.findIndex((c) => c.id === draggedId);
    const toIndex = base.findIndex((c) => c.id === targetId);
    if (fromIndex < 0 || toIndex < 0) return;
    const next = [...base];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return;
    next.splice(toIndex, 0, moved);
    setCustomOrder(next.map((item, idx) => ({ ...item, sortOrder: idx })));
    setDraggedId(null);
  }

  async function persistOrder(): Promise<void> {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/categories/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: categories.map((c, idx) => ({
            id: c.id,
            parentId: c.parentId,
            sortOrder: idx,
          })),
        }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setMessage(data.message ?? "خطا در ثبت ترتیب");
        return;
      }
      setCustomOrder(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName,
          slug: catSlug.trim() || undefined,
          parentId: catParentId || null,
          sortOrder: categories.length,
        }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setMessage(data.message ?? "خطا در ثبت دسته‌بندی");
        return;
      }
      setCatName("");
      setCatSlug("");
      setCatParentId("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCategory(id: string): Promise<void> {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setMessage(data.message ?? "خطا در حذف دسته‌بندی");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateBrand(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: brandName }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setMessage(data.message ?? "خطا در ثبت برند");
        return;
      }
      setBrandName("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateAttribute(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const values = attrValuesRaw
        .split(/[،,]/)
        .map((v) => v.trim())
        .filter(Boolean)
        .map((value) => ({ value }));

      const res = await fetch("/api/admin/attributes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: attrName,
          inputType: "SELECT",
          values,
        }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setMessage(data.message ?? "خطا در ثبت ویژگی");
        return;
      }
      setAttrName("");
      setAttrValuesRaw("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["CATEGORIES", t.catalog.admin.tabCategories],
            ["BRANDS", t.catalog.admin.tabBrands],
            ["ATTRIBUTES", t.catalog.admin.tabAttributes],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            type="button"
            variant={activeTab === key ? "admin" : "outline"}
            size="sm"
            onClick={() => setActiveTab(key)}
            className="min-h-10"
          >
            {label}
          </Button>
        ))}
      </div>

      {message ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive-soft px-4 py-2.5 text-xs font-medium text-destructive"
        >
          {message}
        </div>
      ) : null}

      {activeTab === "CATEGORIES" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="rounded-xl lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">
                {t.catalog.admin.addCategory}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleCreateCategory}
                className="flex flex-col gap-3"
              >
                <Input
                  value={catName}
                  onChange={(ev) => setCatName(ev.target.value)}
                  placeholder={t.catalog.admin.categoryName}
                  required
                />
                <Input
                  value={catSlug}
                  onChange={(ev) => setCatSlug(ev.target.value)}
                  placeholder={t.catalog.admin.categorySlug}
                />
                <select
                  aria-label={t.catalog.admin.parentCategory}
                  value={catParentId}
                  onChange={(ev) => setCatParentId(ev.target.value)}
                  className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm text-foreground"
                >
                  <option value="">{t.catalog.admin.rootCategory}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {`${"— ".repeat(c.level)}${c.name}`}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="admin" disabled={busy}>
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{t.catalog.admin.saveButton}</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-xl lg:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  {t.catalog.admin.tabCategories}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {t.catalog.admin.dragHint}
                </p>
              </div>
              {orderDirty ? (
                <Button
                  type="button"
                  variant="admin"
                  size="sm"
                  disabled={busy}
                  onClick={() => void persistOrder()}
                >
                  {t.catalog.admin.saveOrderButton}
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  draggable
                  onDragStart={() => setDraggedId(cat.id)}
                  onDragOver={(ev) => ev.preventDefault()}
                  onDrop={() => handleDrop(cat.id)}
                  style={{
                    marginInlineStart: `${Math.min(cat.level, 3) * 18}px`,
                  }}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5 text-sm transition-colors",
                    draggedId === cat.id && "opacity-50",
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <GripVertical
                      className="size-4 cursor-grab text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div className="flex flex-col">
                      <span className="font-semibold text-foreground">
                        {cat.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {cat.slug}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="tabular-fa">
                      {`سطح ${toPersianDigits(cat.level + 1)}`}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      onClick={() => void handleDeleteCategory(cat.id)}
                      aria-label={`حذف ${cat.name}`}
                    >
                      <Trash2
                        className="size-4 text-destructive"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "BRANDS" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="rounded-xl lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">
                {t.catalog.admin.addBrand}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateBrand} className="flex flex-col gap-3">
                <Input
                  value={brandName}
                  onChange={(ev) => setBrandName(ev.target.value)}
                  placeholder={t.catalog.admin.brandName}
                  required
                />
                <Button type="submit" variant="admin" disabled={busy}>
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{t.catalog.admin.saveButton}</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-xl lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-base">
                {t.catalog.admin.tabBrands}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {initialBrands.map((b) => (
                <Badge key={b.id} variant="outline" className="px-3 py-1.5 text-xs">
                  <Tag className="size-3.5 text-primary" aria-hidden="true" />
                  <span>{b.name}</span>
                </Badge>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "ATTRIBUTES" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="rounded-xl lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">
                {t.catalog.admin.addAttribute}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleCreateAttribute}
                className="flex flex-col gap-3"
              >
                <Input
                  value={attrName}
                  onChange={(ev) => setAttrName(ev.target.value)}
                  placeholder={t.catalog.admin.attributeName}
                  required
                />
                <Input
                  value={attrValuesRaw}
                  onChange={(ev) => setAttrValuesRaw(ev.target.value)}
                  placeholder={t.catalog.admin.attributeValuesPlaceholder}
                  required
                />
                <Button type="submit" variant="admin" disabled={busy}>
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{t.catalog.admin.saveButton}</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-xl lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-base">
                {t.catalog.admin.tabAttributes}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {initialAttributes.map((attr) => (
                <div
                  key={attr.id}
                  className="rounded-xl border border-border bg-background p-3.5"
                >
                  <p className="text-sm font-bold text-foreground">
                    {attr.name}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {attr.values.map((v) => (
                      <Badge key={v.id} variant="secondary">
                        {v.value}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
