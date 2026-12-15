/**
 * MOTOR DE CONSULTAS EN MEMORIA
 * -----------------------------
 * Filtra y agrega los registros. Si migras a una base de datos, cada función
 * de aquí se traduce a una consulta SQL (WHERE + GROUP BY); ver README.
 */
import { ESTADOS, ESTADO_ORDER, GRUPOS, GRUPO_ORDER } from "../constants";
import type {
  DashboardData, EstadoCode, Filters, Granularity, Kpi, MapPoint, Meta,
  RecordRow, RecordsPage, SortKey, TimelinePoint, TrendsData, TrendsOptions,
} from "../types";
import type { RoadRecord } from "./model";
import { norm } from "./normalize";

const DAY = 86_400_000;
const dayToTs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const tsToDay = (ts: number) => new Date(ts).toISOString().slice(0, 10);
const ESTADO_INDEX = Object.fromEntries(ESTADO_ORDER.map((c, i) => [c, i])) as Record<EstadoCode, number>;
const isNoTransitable = (e: EstadoCode) => ESTADOS[e].grupo === "noTransitable";

interface FilterOpts {
  ignoreEstado?: boolean;
  fromTs?: number;
  toTs?: number;
}

export function filterRecords(records: RoadRecord[], f: Filters, o: FilterOpts = {}) {
  const fromTs = o.fromTs ?? dayToTs(f.from);
  const toTs = (o.toTs ?? dayToTs(f.to)) + DAY - 1;
  const tokens = norm(f.q).split(/\s+/).filter(Boolean);
  const estados = !o.ignoreEstado && f.estados.length ? new Set(f.estados) : null;
  return records.filter(
    (r) =>
      r.ts >= fromTs &&
      r.ts <= toTs &&
      (!estados || estados.has(r.estado)) &&
      (!f.tipo || r.tipo === f.tipo) &&
      (!f.categoria || r.categoria === f.categoria) &&
      tokens.every((t) => r.hay.includes(t)),
  );
}

// ---------- Intervalos de tiempo ----------
function granularityFor(fromTs: number, toTs: number): Granularity {
  const days = Math.round((toTs - fromTs) / DAY) + 1;
  return days <= 92 ? "day" : days <= 400 ? "week" : "month";
}

function bucketKey(ts: number, g: Granularity): string {
  const d = new Date(ts);
  if (g === "day") return tsToDay(ts);
  if (g === "month") return tsToDay(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  return tsToDay(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow));
}

function nextBucket(key: string, g: Granularity): string {
  const ts = dayToTs(key);
  if (g === "day") return tsToDay(ts + DAY);
  if (g === "week") return tsToDay(ts + 7 * DAY);
  const d = new Date(ts);
  return tsToDay(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
}

function bucketKeys(fromTs: number, toTs: number, g: Granularity): string[] {
  const keys: string[] = [];
  const end = bucketKey(toTs, g);
  for (let k = bucketKey(fromTs, g); k <= end && keys.length < 3000; k = nextBucket(k, g)) keys.push(k);
  return keys;
}

// ---------- Dashboard ----------
const pct = (a: number, b: number) => (b ? (a / b) * 100 : 0);

function summarize(rs: RoadRecord[]) {
  const tramos = new Set<string>();
  let noT = 0;
  let sinAlt = 0;
  for (const r of rs) {
    tramos.add(r.seccion);
    if (isNoTransitable(r.estado)) noT++;
    if (r.sinAlternativa) sinAlt++;
  }
  return { total: rs.length, tramos: tramos.size, noT, sinAlt };
}

function makeKpi(value: number, prev: number, hasPrev: boolean, unit: Kpi["unit"], spark: number[]): Kpi {
  let delta: number | null = null;
  if (hasPrev) delta = unit === "pct" ? value - prev : prev === 0 ? null : ((value - prev) / prev) * 100;
  return { value, prev: hasPrev ? prev : null, delta, unit, spark };
}

export function buildDashboard(records: RoadRecord[], meta: Meta, f: Filters): DashboardData {
  const fromTs = dayToTs(f.from);
  const toTs = dayToTs(f.to);
  const periodDays = Math.round((toTs - fromTs) / DAY) + 1;
  const prevToTs = fromTs - DAY;
  const prevFromTs = prevToTs - (periodDays - 1) * DAY;

  const current = filterRecords(records, f);
  const previous = filterRecords(records, f, { fromTs: prevFromTs, toTs: prevToTs });
  const cur = summarize(current);
  const prev = summarize(previous);

  // --- Serie temporal (recortada al rango con datos) ---
  const effFrom = Math.max(fromTs, dayToTs(meta.minDate));
  const effTo = Math.min(toTs, dayToTs(meta.maxDate));
  const granularity = granularityFor(effFrom, effTo);
  const keys = effFrom <= effTo ? bucketKeys(effFrom, effTo, granularity) : [];
  const buckets = new Map(
    keys.map((k) => [k, { t: k, transitable: 0, restringido: 0, noTransitable: 0, total: 0, tramos: new Set<string>(), sinAlt: 0 }]),
  );
  for (const r of current) {
    const b = buckets.get(bucketKey(r.ts, granularity));
    if (!b) continue;
    b[ESTADOS[r.estado].grupo]++;
    b.total++;
    b.tramos.add(r.seccion);
    if (r.sinAlternativa) b.sinAlt++;
  }
  const series = [...buckets.values()];
  const timeline: TimelinePoint[] = series.map(({ t, transitable, restringido, noTransitable, total }) => ({
    t, transitable, restringido, noTransitable, total,
  }));

  const hasPrev = previous.length > 0;
  const kpis = {
    reportes: makeKpi(cur.total, prev.total, hasPrev, "count", series.map((b) => b.total)),
    tramos: makeKpi(cur.tramos, prev.tramos, hasPrev, "count", series.map((b) => b.tramos.size)),
    noTransitable: makeKpi(pct(cur.noT, cur.total), pct(prev.noT, prev.total), hasPrev, "pct", series.map((b) => pct(b.noTransitable, b.total))),
    sinAlternativa: makeKpi(pct(cur.sinAlt, cur.total), pct(prev.sinAlt, prev.total), hasPrev, "pct", series.map((b) => pct(b.sinAlt, b.total))),
  };

  // --- Estados (ignora el filtro de estado para que sirva como selector) ---
  const estadoCounts = Object.fromEntries(ESTADO_ORDER.map((c) => [c, 0])) as Record<EstadoCode, number>;
  for (const r of filterRecords(records, f, { ignoreEstado: true })) estadoCounts[r.estado]++;
  const byEstado = ESTADO_ORDER.map((code) => ({ code, count: estadoCounts[code] }));

  // --- Eventos, tipos, tramos y mapa ---
  const eventos = new Map<string, { categoria: string; count: number }>();
  const tipos = new Map<string, { transitable: number; restringido: number; noTransitable: number; total: number }>();
  const tramos = new Map<string, { count: number; noT: number }>();
  const pts = new Map<string, { lat: number; lon: number; n: number; c: number[]; names: Map<string, number>; evs: Map<string, number>; last: number }>();
  let unmapped = 0;

  for (const r of current) {
    if (r.categoria !== "Sin evento") {
      const e = eventos.get(r.evento);
      if (e) e.count++;
      else eventos.set(r.evento, { categoria: r.categoria, count: 1 });
    }

    const t = tipos.get(r.tipo) ?? { transitable: 0, restringido: 0, noTransitable: 0, total: 0 };
    t[ESTADOS[r.estado].grupo]++;
    t.total++;
    tipos.set(r.tipo, t);

    const tr = tramos.get(r.seccion) ?? { count: 0, noT: 0 };
    tr.count++;
    if (isNoTransitable(r.estado)) tr.noT++;
    tramos.set(r.seccion, tr);

    if (r.lat === null || r.lon === null) {
      unmapped++;
      continue;
    }
    const key = `${r.lat},${r.lon}`;
    let p = pts.get(key);
    if (!p) {
      p = { lat: r.lat, lon: r.lon, n: 0, c: ESTADO_ORDER.map(() => 0), names: new Map(), evs: new Map(), last: 0 };
      pts.set(key, p);
    }
    p.n++;
    p.c[ESTADO_INDEX[r.estado]]++;
    p.names.set(r.seccion, (p.names.get(r.seccion) ?? 0) + 1);
    if (r.categoria !== "Sin evento") p.evs.set(r.evento, (p.evs.get(r.evento) ?? 0) + 1);
    if (r.ts > p.last) p.last = r.ts;
  }

  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  const points: MapPoint[] = [...pts.values()]
    .map((p) => ({ lat: p.lat, lon: p.lon, n: p.n, c: p.c, name: top(p.names), evento: top(p.evs), last: p.last }))
    .sort((a, b) => b.n - a.n); // los grandes primero: los pequeños quedan encima

  return {
    total: cur.total,
    unmapped,
    previousRange: { from: tsToDay(prevFromTs), to: tsToDay(prevToTs) },
    kpis,
    granularity,
    timeline,
    byEstado,
    byEvento: [...eventos.entries()]
      .map(([name, v]) => ({ name, categoria: v.categoria, count: v.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    byTipo: [...tipos.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total),
    topTramos: [...tramos.entries()]
      .map(([name, v]) => ({ name, count: v.count, pctNoTransitable: pct(v.noT, v.count) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    points,
  };
}

// ---------- Tabla ----------
const toRow = (r: RoadRecord): RecordRow => ({
  id: r.id, ts: r.ts, estado: r.estado, seccion: r.seccion, sector: r.sector, evento: r.evento,
  categoria: r.categoria, tipo: r.tipo, restriccion: r.restriccion, clima: r.clima, lat: r.lat, lon: r.lon,
});

export function buildRecordsPage(
  records: RoadRecord[], f: Filters, page: number, pageSize: number, sort: SortKey, dir: "asc" | "desc",
): RecordsPage {
  const rows = filterRecords(records, f);
  const sign = dir === "asc" ? 1 : -1;
  const str = (a: string, b: string) => a.localeCompare(b, "es");
  rows.sort((a, b) => {
    let c = 0;
    switch (sort) {
      case "estado": c = ESTADOS[a.estado].severity - ESTADOS[b.estado].severity; break;
      case "seccion": c = str(a.seccion, b.seccion); break;
      case "evento": c = str(a.evento, b.evento); break;
      case "tipo": c = str(a.tipo, b.tipo); break;
      case "restriccion": c = str(a.restriccion, b.restriccion); break;
      default: c = a.ts - b.ts;
    }
    return c * sign || b.ts - a.ts || a.id - b.id;
  });
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const p = Math.min(Math.max(1, page), pageCount);
  return {
    rows: rows.slice((p - 1) * pageSize, p * pageSize).map(toRow),
    total: rows.length,
    page: p,
    pageSize,
    pageCount,
  };
}

// ---------- Tendencias ----------
const PALETTE = ["#4A82C4", "#E08A2B", "#3FA7A0", "#B4306B", "#A978D1", "#8794A0", "#C9A227", "#6FB36B"];
const YEAR_COLORS = ["#b8c7cf", "#9fb3be", "#86a0ae", "#6d8d9e", "#4f93ad", "#2f8db3", "#E3902F"];

interface Acc { total: number; noT: number; sinAlt: number; tramos: Set<string> }
const newAcc = (): Acc => ({ total: 0, noT: 0, sinAlt: 0, tramos: new Set() });
function addAcc(a: Acc, r: RoadRecord) {
  a.total++;
  if (isNoTransitable(r.estado)) a.noT++;
  if (r.sinAlternativa) a.sinAlt++;
  a.tramos.add(r.seccion);
}
function accValue(a: Acc | undefined, metric: TrendsOptions["metric"]): number | null {
  if (!a || a.total === 0) return metric === "reportes" || metric === "tramos" ? 0 : null;
  switch (metric) {
    case "reportes": return a.total;
    case "tramos": return a.tramos.size;
    case "noTransitable": return (a.noT / a.total) * 100;
    default: return (a.sinAlt / a.total) * 100;
  }
}

function seriesFor(split: TrendsOptions["split"], meta: Meta): { key: string; label: string; color: string }[] {
  switch (split) {
    case "grupo": return GRUPO_ORDER.map((g) => ({ key: g, label: GRUPOS[g].label, color: GRUPOS[g].color }));
    case "estado": return ESTADO_ORDER.map((c) => ({ key: c, label: ESTADOS[c].label, color: ESTADOS[c].color }));
    case "categoria": return meta.categorias.map((c, i) => ({ key: c, label: c, color: PALETTE[i % PALETTE.length] }));
    case "tipo": return meta.tipos.map((t, i) => ({ key: t, label: t, color: PALETTE[i % PALETTE.length] }));
    default: return [{ key: "all", label: "Total", color: "var(--accent)" }];
  }
}
function splitKey(r: RoadRecord, split: TrendsOptions["split"]): string {
  switch (split) {
    case "grupo": return ESTADOS[r.estado].grupo;
    case "estado": return r.estado;
    case "categoria": return r.categoria;
    case "tipo": return r.tipo;
    default: return "all";
  }
}

export function buildTrends(records: RoadRecord[], meta: Meta, f: Filters, o: TrendsOptions): TrendsData {
  const unit = o.metric === "reportes" || o.metric === "tramos" ? "count" : "pct";

  // Comparativa anual: una línea por año, eje X = mes. Ignora el rango de fechas.
  if (o.view === "anual") {
    const rs = filterRecords(records, f, { fromTs: dayToTs(meta.minDate), toTs: dayToTs(meta.maxDate) });
    const byYear = new Map<number, Acc[]>();
    for (const r of rs) {
      const d = new Date(r.ts);
      const y = d.getUTCFullYear();
      const arr = byYear.get(y) ?? Array.from({ length: 12 }, newAcc);
      addAcc(arr[d.getUTCMonth()], r);
      byYear.set(y, arr);
    }
    const years = [...byYear.keys()].sort((a, b) => a - b).slice(-YEAR_COLORS.length);
    const series = years.map((y, i) => ({ key: String(y), label: String(y), color: YEAR_COLORS[YEAR_COLORS.length - years.length + i] }));
    const rows = Array.from({ length: 12 }, (_, m) => {
      const row: Record<string, number | string | null> = { t: m + 1 };
      for (const y of years) {
        const a = byYear.get(y)![m];
        row[String(y)] = a.total === 0 ? null : accValue(a, o.metric);
      }
      return row;
    });
    return { view: "anual", granularity: "month", unit, series, rows };
  }

  // Serie temporal
  const invalidPct = unit === "pct" && (o.split === "grupo" || o.split === "estado");
  const split = o.compare || invalidPct ? "none" : o.split;
  const fromTs = Math.max(dayToTs(f.from), dayToTs(meta.minDate));
  const toTs = Math.min(dayToTs(f.to), dayToTs(meta.maxDate));
  if (fromTs > toTs) return { view: "serie", granularity: "month", unit, series: seriesFor(split, meta), rows: [] };
  const gran = o.gran === "auto" ? granularityFor(fromTs, toTs) : o.gran;
  const keys = bucketKeys(fromTs, toTs, gran);

  const cur = filterRecords(records, f);
  const accs = new Map<string, Map<string, Acc>>();
  for (const r of cur) {
    const sk = splitKey(r, split);
    const bk = bucketKey(r.ts, gran);
    const m = accs.get(sk) ?? new Map<string, Acc>();
    const a = m.get(bk) ?? newAcc();
    addAcc(a, r);
    m.set(bk, a);
    accs.set(sk, m);
  }
  const series = seriesFor(split, meta).filter((s) => accs.has(s.key) || split === "none");

  let prevKeys: string[] = [];
  const prevAcc = new Map<string, Acc>();
  if (o.compare) {
    const days = Math.round((toTs - fromTs) / DAY) + 1;
    const pTo = fromTs - DAY;
    const pFrom = pTo - (days - 1) * DAY;
    prevKeys = bucketKeys(pFrom, pTo, gran);
    for (const r of filterRecords(records, f, { fromTs: pFrom, toTs: pTo })) {
      const bk = bucketKey(r.ts, gran);
      const a = prevAcc.get(bk) ?? newAcc();
      addAcc(a, r);
      prevAcc.set(bk, a);
    }
  }

  const rows = keys.map((t, i) => {
    const row: Record<string, number | string | null> = { t };
    for (const s of series) row[s.key] = accValue(accs.get(s.key)?.get(t), o.metric);
    if (o.compare) {
      const pk = prevKeys[i];
      row.prev = pk ? accValue(prevAcc.get(pk), o.metric) : null;
      row.prevT = pk ?? null;
    }
    return row;
  });
  return { view: "serie", granularity: gran, unit, series, rows };
}
