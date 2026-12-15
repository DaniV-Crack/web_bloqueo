// Tipos compartidos entre servidor (API) y cliente (UI).
// Si cambias la fuente de datos, solo necesitas respetar estas formas.

export type EstadoCode = "b" | "c" | "d" | "e" | "g" | "h" | "i";
export type GrupoId = "transitable" | "restringido" | "noTransitable";
export type Granularity = "day" | "week" | "month";

export interface Filters {
  from: string; // YYYY-MM-DD (inclusive)
  to: string; // YYYY-MM-DD (inclusive)
  estados: EstadoCode[]; // vacío = todos
  tipo: string; // "" = todos
  categoria: string; // "" = todas
  q: string; // búsqueda libre (tramo, sector, evento)
}

export interface Meta {
  minDate: string;
  maxDate: string;
  totalRecords: number;
  tipos: string[];
  categorias: string[];
}

export interface Kpi {
  value: number;
  /** Valor del periodo anterior de igual duración (null si no hay datos). */
  prev: number | null;
  /** count → variación relativa en %; pct → diferencia en puntos porcentuales. */
  delta: number | null;
  unit: "count" | "pct";
  spark: number[];
}

export interface TimelinePoint {
  t: string; // inicio del intervalo, YYYY-MM-DD
  transitable: number;
  restringido: number;
  noTransitable: number;
  total: number;
}

export interface MapPoint {
  lat: number;
  lon: number;
  n: number;
  /** Conteo por estado, en el orden de ESTADO_ORDER. */
  c: number[];
  name: string;
  evento: string;
  last: number; // timestamp del último reporte (ms)
}

export interface DashboardData {
  total: number;
  unmapped: number;
  previousRange: { from: string; to: string };
  kpis: {
    reportes: Kpi;
    tramos: Kpi;
    noTransitable: Kpi;
    sinAlternativa: Kpi;
  };
  granularity: Granularity;
  timeline: TimelinePoint[];
  byEstado: { code: EstadoCode; count: number }[];
  byEvento: { name: string; categoria: string; count: number }[];
  byTipo: {
    name: string;
    transitable: number;
    restringido: number;
    noTransitable: number;
    total: number;
  }[];
  topTramos: { name: string; count: number; pctNoTransitable: number }[];
  points: MapPoint[];
}

export type SortKey =
  | "ts"
  | "estado"
  | "seccion"
  | "evento"
  | "tipo"
  | "restriccion";

export interface RecordRow {
  id: number;
  ts: number;
  estado: EstadoCode;
  seccion: string;
  sector: string;
  evento: string;
  categoria: string;
  tipo: string;
  restriccion: string;
  clima: string;
  lat: number | null;
  lon: number | null;
}

export interface RecordsPage {
  rows: RecordRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

// ---------- Tendencias (gráficos de líneas) ----------
export type TrendView = "serie" | "anual";
export type TrendMetric = "reportes" | "noTransitable" | "tramos" | "sinAlternativa";
export type TrendSplit = "none" | "grupo" | "estado" | "categoria" | "tipo";
export type TrendGran = "auto" | Granularity;

export interface TrendsOptions {
  view: TrendView;
  metric: TrendMetric;
  split: TrendSplit;
  gran: TrendGran;
  compare: boolean;
}

export interface TrendsData {
  view: TrendView;
  granularity: Granularity;
  unit: "count" | "pct";
  series: { key: string; label: string; color: string }[];
  /** `t`: inicio del intervalo (serie) o nº de mes 1-12 (anual). `prev`/`prevT`: periodo anterior. */
  rows: Record<string, number | string | null>[];
}
