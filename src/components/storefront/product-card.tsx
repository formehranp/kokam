import * as React from "react";
import Link from "next/link";
import { Heart, ShoppingBasket, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { formatJalaliMonthYear } from "@/lib/jalali";
import { calculateDiscountPercent, formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";

const t = getDictionary();

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  basePriceRial: bigint;
  salePriceRial: bigint | null;
  ratingAvg: number;
  ratingCount: number;
  expiresAt: Date | null;
  stockQuantity: number;
  imageUrl?: string | null;
}

export function ProductCard({
  product,
}: {
  product: ProductCardData;
}): React.JSX.Element {
  const discountPercent = calculateDiscountPercent(
    product.basePriceRial,
    product.salePriceRial,
  );
  const finalPriceRial = product.salePriceRial ?? product.basePriceRial;

  return (
    <Card className="group relative overflow-hidden transition-shadow duration-200 hover:shadow-[var(--shadow-card-hover)]">
      <div className="relative aspect-square bg-background-subtle p-4">
        {discountPercent > 0 ? (
          <Badge className="tabular-fa absolute top-2.5 start-2.5 z-10">
            {`${toPersianDigits(discountPercent)}٪-`}
          </Badge>
        ) : null}

        <button
          type="button"
          aria-label={t.storefront.featuredProducts.addWishlist}
          className="absolute top-1.5 end-1.5 z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-card/90 text-muted-foreground shadow-2xs transition-colors hover:text-destructive"
        >
          <Heart className="size-4" aria-hidden="true" />
        </button>

        <Link
          href={`/product/${encodeURIComponent(product.slug)}`}
          className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-border/40 bg-card/70 text-primary/70"
        >
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <ShoppingBasket className="size-12" aria-hidden="true" />
          )}
        </Link>
      </div>

      <CardContent className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
        <div className="flex flex-col gap-1.5">
          {product.expiresAt ? (
            <span className="text-[11px] font-medium text-success">
              {`${t.storefront.featuredProducts.expiryPrefix} ${formatJalaliMonthYear(product.expiresAt)}`}
            </span>
          ) : null}

          <Link
            href={`/product/${encodeURIComponent(product.slug)}`}
            className="line-clamp-2 text-xs font-semibold leading-5 text-foreground hover:text-primary sm:text-sm"
          >
            {product.name}
          </Link>

          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star
              className="size-3.5 fill-warning text-warning"
              aria-hidden="true"
            />
            <span className="tabular-fa font-semibold text-foreground">
              {toPersianDigits(product.ratingAvg.toFixed(1))}
            </span>
            <span className="tabular-fa">
              ({toPersianDigits(product.ratingCount)})
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-border/60 pt-2.5">
          <div className="flex flex-col items-end">
            {product.salePriceRial ? (
              <span className="tabular-fa text-xs text-muted-foreground line-through">
                {formatMoneyFa(product.basePriceRial, "TOMAN", {
                  withUnit: false,
                })}
              </span>
            ) : null}
            <span className="tabular-fa text-sm font-extrabold text-foreground sm:text-base">
              {formatMoneyFa(finalPriceRial, "TOMAN")}
            </span>
          </div>

          <Button asChild size="sm" className="min-h-11 w-full text-xs">
            <Link href={`/product/${encodeURIComponent(product.slug)}`}>
              {t.storefront.featuredProducts.addToCart}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
