import { NextResponse } from "next/server";
import { getSearchProvider } from "@/server/adapters/search/postgres-search.provider";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  if (q.trim().length < 2) {
    return NextResponse.json({ ok: true, suggestions: [] }, { status: 200 });
  }

  try {
    const provider = getSearchProvider();
    const suggestions = await provider.suggestProducts(q, 6);
    return NextResponse.json(
      {
        ok: true,
        suggestions: suggestions.map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
          categoryName: s.categoryName,
          effectivePriceRial: s.effectivePriceRial.toString(),
        })),
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json({ ok: true, suggestions: [] }, { status: 200 });
  }
}
