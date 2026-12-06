export type ProductSortOption =
  | "newest"
  | "bestselling"
  | "price_asc"
  | "price_desc"
  | "top_rated";

export interface ProductSearchFilter {
  query?: string;
  categorySlug?: string;
  brandSlug?: string;
  minPriceRial?: bigint;
  maxPriceRial?: bigint;
  inStockOnly?: boolean;
  onSaleOnly?: boolean;
  minRating?: number;
  attributeValueIds?: string[];
  sort?: ProductSortOption;
  page?: number;
  pageSize?: number;
}

export interface SearchProductHit {
  id: string;
  name: string;
  slug: string;
  basePriceRial: bigint;
  salePriceRial: bigint | null;
  ratingAvg: number;
  ratingCount: number;
  expiresAt: Date | null;
  stockQuantity: number;
  categoryName: string;
  brandName: string | null;
}

export interface ProductSearchResult {
  items: SearchProductHit[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SearchSuggestion {
  id: string;
  name: string;
  slug: string;
  categoryName: string;
  effectivePriceRial: bigint;
}

export interface SearchProvider {
  readonly driverName: "POSTGRES_FTS" | "MEILISEARCH";
  searchProducts(filter: ProductSearchFilter): Promise<ProductSearchResult>;
  suggestProducts(rawQuery: string, limit?: number): Promise<SearchSuggestion[]>;
}
