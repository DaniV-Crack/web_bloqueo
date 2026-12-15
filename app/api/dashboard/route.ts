import { NextRequest, NextResponse } from "next/server";
import { parseFilters } from "@/lib/filters";
import { getDashboard, getMeta } from "@/lib/data/repository";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const meta = await getMeta();
    const filters = parseFilters(req.nextUrl.searchParams, meta);
    return NextResponse.json(await getDashboard(filters));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudieron cargar los datos." }, { status: 500 });
  }
}
