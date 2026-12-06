"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { Download, Plus, Save, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/i18n";
import { rialToToman, tomanToRial } from "@/lib/money";
import { toEnglishDigits, toPersianDigits } from "@/lib/persian";

const t = getDictionary();

export interface AdminProductTableRow {
  id: string;
  type: "SIMPLE" | "VARIABLE";
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  name: string;
  slug: string;
  sku: string | null;
  basePriceRial: string;
  salePriceRial: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  categoryName: string;
  variantsCount: number;
}

export interface ProductsDataTableProps {
  initialProducts: AdminProductTableRow[];
  categories: Array<{ id: string; name: string; level: number }>;
  brands: Array<{ id: string; name: string }>;
}

export function ProductsDataTable({
  initialProducts,
  categories,
  brands,
}: ProductsDataTableProps): React.JSX.Element {
  const router = useRouter();
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [quickEdits, setQuickEdits] = React.useState<
    Record<string, { priceToman: string; stock: string }>
  >({});
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  // فیلدهای فرم ساخت محصول جدید
  const [newName, setNewName] = React.useState("");
  const [newSku, setNewSku] = React.useState("");
  const [newType, setNewType] = React.useState<"SIMPLE" | "VARIABLE">("SIMPLE");
  const [newCategoryId, setNewCategoryId] = React.useState(categories[0]?.id ?? "");
  const [newBrandId, setNewBrandId] = React.useState("");
  const [newPriceToman, setNewPriceToman] = React.useState("");
  const [newSalePriceToman, setNewSalePriceToman] = React.useState("");
  const [newStock, setNewStock] = React.useState("10");
  const [newExpiresAt, setNewExpiresAt] = React.useState("");

  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  async function saveQuickEdit(row: AdminProductTableRow): Promise<void> {
    const draft = quickEdits[row.id];
    if (!draft) return;
    setBusy(true);
    setFeedback(null);
    try {
      const priceNum = Number.parseInt(toEnglishDigits(draft.priceToman), 10);
      const stockNum = Number.parseInt(toEnglishDigits(draft.stock), 10);
      const res = await fetch(`/api/admin/products/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          basePriceRial: tomanToRial(priceNum).toString(),
          stockQuantity: stockNum,
        }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setFeedback(data.message ?? "خطا در ذخیره سریع محصول");
        return;
      }
      setQuickEdits((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runBulkAction(action: "PUBLISH" | "DRAFT"): Promise<void> {
    const selectedIds = table
      .getSelectedRowModel()
      .rows.map((r) => r.original.id);
    if (selectedIds.length === 0) return;

    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: selectedIds, action }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setFeedback(data.message ?? "خطا در عملیات گروهی");
        return;
      }
      setRowSelection({});
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleImportFile(
    ev: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const file = ev.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/products/import", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok: boolean;
        importedCount?: number;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback(data.message ?? "خطا در درون‌ریزی فایل");
        return;
      }
      setFeedback(
        `${toPersianDigits(data.importedCount ?? 0)} محصول با موفقیت درون‌ریزی شد.`,
      );
      router.refresh();
    } finally {
      setBusy(false);
      ev.target.value = "";
    }
  }

  async function handleCreateProduct(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const baseRial = tomanToRial(
        Number.parseInt(toEnglishDigits(newPriceToman), 10) || 0,
      );
      const saleRial = newSalePriceToman.trim()
        ? tomanToRial(Number.parseInt(toEnglishDigits(newSalePriceToman), 10))
        : null;

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newType,
          status: "PUBLISHED",
          name: newName,
          sku: newSku.trim() || null,
          primaryCategoryId: newCategoryId,
          brandId: newBrandId || null,
          basePriceRial: baseRial.toString(),
          salePriceRial: saleRial ? saleRial.toString() : null,
          stockQuantity: Number.parseInt(toEnglishDigits(newStock), 10) || 0,
          expiresAt: newExpiresAt || null,
        }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setFeedback(data.message ?? "خطا در ثبت محصول");
        return;
      }
      setNewName("");
      setNewSku("");
      setNewPriceToman("");
      setNewSalePriceToman("");
      setShowCreateForm(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnDef<AdminProductTableRow>[] = [
    {
      id: "select",
      header: ({ table: tbl }) => (
        <input
          type="checkbox"
          aria-label="انتخاب همه"
          checked={tbl.getIsAllRowsSelected()}
          onChange={tbl.getToggleAllRowsSelectedHandler()}
          className="size-4 accent-primary"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label={`انتخاب ${row.original.name}`}
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          className="size-4 accent-primary"
        />
      ),
    },
    {
      accessorKey: "name",
      header: t.catalog.admin.colProduct,
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-bold text-foreground">{row.original.name}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.sku ?? "بدون SKU"} •{" "}
            {row.original.type === "VARIABLE"
              ? `${t.catalog.admin.productTypeVariable} (${toPersianDigits(row.original.variantsCount)})`
              : t.catalog.admin.productTypeSimple}
          </span>
        </div>
      ),
    },
    {
      accessorKey: "categoryName",
      header: t.catalog.admin.colCategory,
    },
    {
      id: "price",
      header: t.catalog.admin.colPrice,
      cell: ({ row }) => {
        const defaultToman = rialToToman(
          BigInt(row.original.basePriceRial),
        ).toString();
        const currentVal =
          quickEdits[row.original.id]?.priceToman ?? defaultToman;
        return (
          <Input
            type="text"
            inputMode="numeric"
            dir="ltr"
            aria-label={t.catalog.admin.colPrice}
            value={currentVal}
            onChange={(ev) =>
              setQuickEdits((prev) => ({
                ...prev,
                [row.original.id]: {
                  priceToman: toEnglishDigits(ev.target.value),
                  stock:
                    prev[row.original.id]?.stock ??
                    String(row.original.stockQuantity),
                },
              }))
            }
            className="tabular-fa h-9 w-28 text-end text-xs"
          />
        );
      },
    },
    {
      id: "stock",
      header: t.catalog.admin.colStock,
      cell: ({ row }) => {
        const currentStock =
          quickEdits[row.original.id]?.stock ??
          String(row.original.stockQuantity);
        const isOut = row.original.stockQuantity <= 0;
        const isLow =
          !isOut &&
          row.original.stockQuantity <= row.original.lowStockThreshold;
        return (
          <div className="flex items-center gap-2">
            <Input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label={t.catalog.admin.colStock}
              value={currentStock}
              onChange={(ev) =>
                setQuickEdits((prev) => ({
                  ...prev,
                  [row.original.id]: {
                    priceToman:
                      prev[row.original.id]?.priceToman ??
                      rialToToman(BigInt(row.original.basePriceRial)).toString(),
                    stock: toEnglishDigits(ev.target.value),
                  },
                }))
              }
              className="tabular-fa h-9 w-20 text-end text-xs"
            />
            {isOut ? (
              <Badge variant="destructive">
                {t.catalog.admin.outOfStockBadge}
              </Badge>
            ) : isLow ? (
              <Badge variant="warning">{t.catalog.admin.lowStockBadge}</Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: t.catalog.admin.colStatus,
      cell: ({ row }) => {
        const st = row.original.status;
        if (st === "PUBLISHED") {
          return (
            <Badge variant="success">{t.catalog.admin.statusPublished}</Badge>
          );
        }
        if (st === "DRAFT") {
          return (
            <Badge variant="secondary">{t.catalog.admin.statusDraft}</Badge>
          );
        }
        return (
          <Badge variant="outline">{t.catalog.admin.statusArchived}</Badge>
        );
      },
    },
    {
      id: "actions",
      header: t.catalog.admin.colActions,
      cell: ({ row }) =>
        quickEdits[row.original.id] ? (
          <Button
            type="button"
            variant="admin"
            size="sm"
            disabled={busy}
            onClick={() => void saveQuickEdit(row.original)}
          >
            <Save className="size-3.5" aria-hidden="true" />
            <span>{t.catalog.admin.quickSave}</span>
          </Button>
        ) : null,
    },
  ];

  const table = useReactTable({
    data: initialProducts,
    columns,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    getRowId: (row) => row.id,
  });

  const selectedCount = Object.keys(rowSelection).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="admin"
            size="sm"
            onClick={() => setShowCreateForm((v) => !v)}
            className="min-h-10"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>{t.catalog.admin.newProduct}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              window.location.assign("/api/admin/products/export?format=csv")
            }
            className="min-h-10"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>{t.catalog.admin.exportCsv}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              window.location.assign("/api/admin/products/export?format=xlsx")
            }
            className="min-h-10"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>{t.catalog.admin.exportExcel}</span>
          </Button>

          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-accent">
            <Upload className="size-4" aria-hidden="true" />
            <span>{t.catalog.admin.importFile}</span>
            <input
              type="file"
              accept=".csv,.xlsx"
              className="hidden"
              onChange={(ev) => void handleImportFile(ev)}
            />
          </label>
        </div>

        {selectedCount > 0 ? (
          <div className="flex items-center gap-2">
            <Badge variant="soft" className="tabular-fa">
              {`${toPersianDigits(selectedCount)} مورد انتخاب‌شده`}
            </Badge>
            <Button
              type="button"
              variant="admin"
              size="sm"
              disabled={busy}
              onClick={() => void runBulkAction("PUBLISH")}
            >
              {t.catalog.admin.bulkPublish}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void runBulkAction("DRAFT")}
            >
              {t.catalog.admin.bulkDraft}
            </Button>
          </div>
        ) : null}
      </div>

      {feedback ? (
        <div className="rounded-xl border border-info/30 bg-info-soft px-4 py-2.5 text-xs font-medium text-info-foreground">
          {feedback}
        </div>
      ) : null}

      {showCreateForm ? (
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {t.catalog.admin.newProduct}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateProduct}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <Input
                value={newName}
                onChange={(ev) => setNewName(ev.target.value)}
                placeholder="نام محصول"
                required
                className="sm:col-span-2"
              />
              <Input
                value={newSku}
                onChange={(ev) => setNewSku(ev.target.value)}
                placeholder="کد SKU یکتا"
              />
              <select
                value={newType}
                onChange={(ev) =>
                  setNewType(ev.target.value as "SIMPLE" | "VARIABLE")
                }
                className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="SIMPLE">{t.catalog.admin.productTypeSimple}</option>
                <option value="VARIABLE">
                  {t.catalog.admin.productTypeVariable}
                </option>
              </select>
              <select
                value={newCategoryId}
                onChange={(ev) => setNewCategoryId(ev.target.value)}
                required
                className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {`${"— ".repeat(c.level)}${c.name}`}
                  </option>
                ))}
              </select>
              <select
                value={newBrandId}
                onChange={(ev) => setNewBrandId(ev.target.value)}
                className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="">بدون برند</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <Input
                value={newPriceToman}
                onChange={(ev) => setNewPriceToman(toEnglishDigits(ev.target.value))}
                placeholder="قیمت پایه (تومان)"
                inputMode="numeric"
                required
              />
              <Input
                value={newSalePriceToman}
                onChange={(ev) =>
                  setNewSalePriceToman(toEnglishDigits(ev.target.value))
                }
                placeholder="قیمت حراج (تومان - اختیاری)"
                inputMode="numeric"
              />
              <Input
                value={newStock}
                onChange={(ev) => setNewStock(toEnglishDigits(ev.target.value))}
                placeholder="موجودی انبار"
                inputMode="numeric"
                required
              />
              <Input
                type="date"
                value={newExpiresAt}
                onChange={(ev) => setNewExpiresAt(ev.target.value)}
                aria-label="تاریخ انقضا (اختیاری)"
              />
              <div className="flex items-center gap-2 sm:col-span-2">
                <Button type="submit" variant="admin" disabled={busy}>
                  {t.catalog.admin.saveButton}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[760px] border-collapse text-start text-sm">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr
                key={headerGroup.id}
                className="border-b border-border bg-secondary/60 text-xs font-bold text-muted-foreground"
              >
                {headerGroup.headers.map((header) => (
                  <th key={header.id} className="px-4 py-3 text-start">
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-sm text-muted-foreground"
                >
                  {t.catalog.admin.noProducts}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-secondary/30">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
