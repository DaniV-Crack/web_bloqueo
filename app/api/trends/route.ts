import { NextRequest, NextResponse } from "next/server";
import { parseFilters } from "@/lib/filters";
import { getMeta, getTrends } from "@/lib/data/repository";
import type { TrendGran, TrendMetric, TrendSplit, TrendView } from "@/lib/types";

export const runtime = "nodejs";

const pick = <T extends string>(v: string | null, allowed: readonly T[], def: T): T =>
  allowed.includes(v as T) ? (v as T) : def;

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const meta = await getMeta();
    const data = await getTrends(parseFilters(sp, meta), {
      view: pick<TrendView>(sp.get("view"), ["serie", "anual"], "serie"),
      metric: pick<TrendMetric>(sp.get("metric"), ["reportes", "noTransitable", "tramos", "sinAlternativa"], "reportes"),
      split: pick<TrendSplit>(sp.get("split"), ["none", "grupo", "estado", "categoria", "tipo"], "none"),
      gran: pick<TrendGran>(sp.get("gran"), ["auto", "day", "week", "month"], "auto"),
      compare: sp.get("compare") === "1",
    });
    return NextResponse.json(data);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudieron cargar las tendencias." }, { status: 500 });
  }
}
