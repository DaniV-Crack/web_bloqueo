import { NextRequest, NextResponse } from "next/server";
import { parseFilters } from "@/lib/filters";
import { getMeta, getRecordsPage } from "@/lib/data/repository";
import type { SortKey } from "@/lib/types";

export const runtime = "nodejs";

const SORTS: SortKey[] = ["ts", "estado", "seccion", "evento", "tipo", "restriccion"];

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const meta = await getMeta();
    const filters = parseFilters(sp, meta);
    const sortParam = sp.get("sort") as SortKey;
    const data = await getRecordsPage(filters, {
      page: Math.max(1, parseInt(sp.get("page") ?? "1", 10) || 1),
      pageSize: Math.min(100, Math.max(1, parseInt(sp.get("pageSize") ?? "10", 10) || 10)),
      sort: SORTS.includes(sortParam) ? sortParam : "ts",
      dir: sp.get("dir") === "asc" ? "asc" : "desc",
    });
    return NextResponse.json(data);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudieron cargar los registros." }, { status: 500 });
  }
}
