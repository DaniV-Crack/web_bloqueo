/**
 * REPOSITORIO
 * -----------
 * Única puerta de entrada de datos para las rutas /api y las páginas.
 * Para conectar una API o base de datos reales, reimplementa estas tres
 * funciones manteniendo las mismas firmas y tipos de retorno (ver README).
 */
import type { DashboardData, Filters, Meta, RecordsPage, SortKey, TrendsData, TrendsOptions } from "../types";
import { buildDashboard, buildRecordsPage, buildTrends } from "./engine";
import { getDataset } from "./source";

export async function getMeta(): Promise<Meta> {
  return (await getDataset()).meta;
}

export async function getDashboard(f: Filters): Promise<DashboardData> {
  const { records, meta } = await getDataset();
  return buildDashboard(records, meta, f);
}

export async function getRecordsPage(
  f: Filters,
  opts: { page: number; pageSize: number; sort: SortKey; dir: "asc" | "desc" },
): Promise<RecordsPage> {
  const { records } = await getDataset();
  return buildRecordsPage(records, f, opts.page, opts.pageSize, opts.sort, opts.dir);
}

export async function getTrends(f: Filters, o: TrendsOptions): Promise<TrendsData> {
  const { records, meta } = await getDataset();
  return buildTrends(records, meta, f, o);
}
