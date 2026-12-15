"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  Brush, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { fmtBucket, fmtDec, fmtInt } from "@/lib/format";
import type { TrendGran, TrendMetric, TrendSplit, TrendView, TrendsData } from "@/lib/types";
import { EmptyState, Panel, Segmented, Skeleton } from "./ui";

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch");
    return r.json();
  });

const METRICS: { value: TrendMetric; label: string }[] = [
  { value: "reportes", label: "Reportes" },
  { value: "noTransitable", label: "% no transitable" },
  { value: "sinAlternativa", label: "% sin alternativa" },
  { value: "tramos", label: "Tramos con reportes" },
];
const SPLITS: { value: TrendSplit; label: string; countOnly?: boolean }[] = [
  { value: "none", label: "Sin desglose" },
  { value: "grupo", label: "Por nivel de transitabilidad", countOnly: true },
  { value: "estado", label: "Por estado", countOnly: true },
  { value: "categoria", label: "Por categoría de evento" },
  { value: "tipo", label: "Por tipo de vía" },
];

const sel = "h-8 rounded-md border border-line bg-surface px-2 text-[13px] text-ink";
const tick = { fill: "var(--muted)", fontSize: 12 };
const monthName = (m: number, long = false) =>
  new Intl.DateTimeFormat("es", { month: long ? "long" : "short", timeZone: "UTC" }).format(Date.UTC(2000, m - 1, 1));

/** Media móvil de 3 puntos que ignora vacíos. */
function smooth(rows: TrendsData["rows"], keys: string[]) {
  return rows.map((row, i) => {
    const out = { ...row };
    for (const k of keys) {
      const vals = [i - 1, i, i + 1].map((j) => rows[j]?.[k]).filter((v): v is number => typeof v === "number");
      out[k] = vals.length && typeof row[k] === "number" ? vals.reduce((a, b) => a + b, 0) / vals.length : row[k];
    }
    return out;
  });
}

export function TrendsPanel({ filterQs }: { filterQs: string }) {
  const [view, setView] = useState<TrendView>("serie");
  const [metric, setMetric] = useState<TrendMetric>("reportes");
  const [split, setSplit] = useState<TrendSplit>("grupo");
  const [gran, setGran] = useState<TrendGran>("auto");
  const [compare, setCompare] = useState(false);
  const [smoothed, setSmoothed] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const isPct = metric === "noTransitable" || metric === "sinAlternativa";
  // Los porcentajes no se desglosan por estado/nivel (serían 0 % o 100 %).
  const effSplit: TrendSplit = compare || view === "anual" ? "none" : isPct && (split === "grupo" || split === "estado") ? "none" : split;

  const url = `/api/trends?${filterQs}&view=${view}&metric=${metric}&split=${effSplit}&gran=${gran}&compare=${compare ? 1 : 0}`;
  const { data, error, isValidating, mutate } = useSWR<TrendsData>(url, fetcher, { keepPreviousData: true, revalidateOnFocus: false });

  const keys = useMemo(() => (data ? data.series.map((s) => s.key).concat(data.rows.some((r) => "prev" in r) ? ["prev"] : []) : []), [data]);
  const rows = useMemo(() => (data ? (smoothed ? smooth(data.rows, keys) : data.rows) : []), [data, smoothed, keys]);
  const visible = data?.series.filter((s) => !hidden.has(s.key)) ?? [];

  const fmtVal = (v: number) => (data?.unit === "pct" ? `${fmtDec(v)} %` : fmtInt(v));
  const fmtX = (t: number | string) => (data?.view === "anual" ? monthName(Number(t)) : fmtBucket(String(t), data?.granularity ?? "month"));
  const fmtXLong = (t: number | string) => (data?.view === "anual" ? monthName(Number(t), true) : fmtBucket(String(t), data?.granularity ?? "month", true));

  // Resumen de la serie principal (solo sin desglose)
  const stats = useMemo(() => {
    if (!data || data.series.length !== 1 || data.view !== "serie") return null;
    const k = data.series[0].key;
    const pts = data.rows.filter((r) => typeof r[k] === "number").map((r) => ({ t: String(r.t), v: r[k] as number }));
    if (!pts.length) return null;
    const max = pts.reduce((a, b) => (b.v > a.v ? b : a));
    const min = pts.reduce((a, b) => (b.v < a.v ? b : a));
    const avg = pts.reduce((a, b) => a + b.v, 0) / pts.length;
    return { max, min, avg, last: pts[pts.length - 1] };
  }, [data]);

  const toggleSeries = (key: string) =>
    setHidden((h) => { const n = new Set(h); n.has(key) ? n.delete(key) : n.add(key); return n; });

  return (
    <Panel
      title="Tendencias"
      subtitle="Líneas por indicador. Respeta los filtros globales y tiene sus propias opciones."
      actions={
        <Segmented<TrendView>
          label="Tipo de vista"
          value={view}
          onChange={(v) => { setView(v); setHidden(new Set()); }}
          options={[{ value: "serie", label: "Serie temporal" }, { value: "anual", label: "Comparar años" }]}
        />
      }
    >
      {/* Filtros propios del gráfico */}
      <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3">
        <label className="flex flex-col gap-1 text-[12px] text-muted">
          Indicador
          <select className={sel} value={metric} onChange={(e) => { setMetric(e.target.value as TrendMetric); setHidden(new Set()); }}>
            {METRICS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
        <label className={clsx("flex flex-col gap-1 text-[12px] text-muted", (compare || view === "anual") && "opacity-50")}>
          Desglose
          <select
            className={sel}
            value={effSplit}
            disabled={compare || view === "anual"}
            onChange={(e) => { setSplit(e.target.value as TrendSplit); setHidden(new Set()); }}
          >
            {SPLITS.map((s) => <option key={s.value} value={s.value} disabled={isPct && s.countOnly}>{s.label}</option>)}
          </select>
        </label>
        {view === "serie" && (
          <div className="flex flex-col gap-1 text-[12px] text-muted">
            Intervalo
            <Segmented<TrendGran>
              label="Intervalo"
              value={gran}
              onChange={setGran}
              options={[{ value: "auto", label: "Auto" }, { value: "day", label: "Día" }, { value: "week", label: "Semana" }, { value: "month", label: "Mes" }]}
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-1 text-[13px]">
          {view === "serie" && (
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={compare} onChange={(e) => { setCompare(e.target.checked); setHidden(new Set()); }} />
              Comparar con periodo anterior
            </label>
          )}
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={smoothed} onChange={(e) => setSmoothed(e.target.checked)} />
            Suavizar
          </label>
        </div>
      </div>

      {error && !data ? (
        <EmptyState title="No se pudieron cargar las tendencias" action={<button type="button" onClick={() => mutate()} className="rounded-md bg-accent px-3 py-1.5 text-[13px] font-medium text-accent-ink">Reintentar</button>} />
      ) : !data ? (
        <Skeleton className="h-[340px] w-full" />
      ) : data.rows.length === 0 || data.series.length === 0 ? (
        <EmptyState title="Sin datos para graficar" hint="Amplía el rango de fechas o limpia los filtros." />
      ) : (
        <div className={clsx("flex flex-col gap-3 transition-opacity", isValidating && "opacity-60")}>
          {/* Leyenda interactiva */}
          <ul className="flex flex-wrap gap-1.5" aria-label="Series (clic para mostrar u ocultar)">
            {data.series.map((s) => {
              const off = hidden.has(s.key);
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    aria-pressed={!off}
                    onClick={() => toggleSeries(s.key)}
                    className={clsx("inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[12px] transition-opacity hover:bg-surface-2", off && "opacity-40")}
                  >
                    <span className="h-0.5 w-4 rounded" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </button>
                </li>
              );
            })}
            {keys.includes("prev") && (
              <li className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] text-muted">
                <span className="w-4 border-t-2 border-dashed border-muted" /> Periodo anterior
              </li>
            )}
          </ul>

          <div className="h-[340px]" role="img" aria-label="Gráfico de líneas de tendencia">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
                <XAxis dataKey="t" tickFormatter={fmtX} tick={tick} tickLine={false} axisLine={{ stroke: "var(--line)" }} minTickGap={32} interval={data.view === "anual" ? 0 : "preserveEnd"} />
                <YAxis
                  tick={tick} tickLine={false} axisLine={false} width={48}
                  tickFormatter={(v: number) => (data.unit === "pct" ? `${fmtInt(v)} %` : fmtInt(v))}
                  domain={data.unit === "pct" ? [0, (max: number) => Math.min(100, Math.ceil(max / 10) * 10 + 10)] : [0, "auto"]}
                />
                <Tooltip
                  cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }}
                  content={(p: any) => {
                    if (!p.active || !p.payload?.length) return null;
                    const row = p.payload[0].payload as TrendsData["rows"][number];
                    const items = visible
                      .map((s) => ({ ...s, v: row[s.key] }))
                      .filter((i): i is typeof i & { v: number } => typeof i.v === "number")
                      .sort((a, b) => b.v - a.v);
                    return (
                      <div className="min-w-48 rounded-md border border-line bg-surface px-3 py-2 text-[13px] shadow-sm">
                        <p className="mb-1 font-semibold">{fmtXLong(row.t as string | number)}</p>
                        <div className="space-y-0.5">
                          {items.map((i) => (
                            <div key={i.key} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 text-muted"><span className="h-0.5 w-3 rounded" style={{ backgroundColor: i.color }} />{i.label}</span>
                              <span className="tabular-nums">{fmtVal(i.v)}</span>
                            </div>
                          ))}
                          {typeof row.prev === "number" && (
                            <div className="mt-1 flex items-center justify-between gap-4 border-t border-line pt-1">
                              <span className="text-muted">{row.prevT ? `Antes (${fmtXLong(row.prevT as string)})` : "Periodo anterior"}</span>
                              <span className="tabular-nums">{fmtVal(row.prev)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                {stats && <ReferenceLine y={stats.avg} stroke="var(--muted)" strokeDasharray="2 4" />}
                {visible.map((s) => (
                  <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={s.key === String(new Date().getUTCFullYear()) ? 2.5 : 2} dot={false} activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
                ))}
                {keys.includes("prev") && (
                  <Line type="monotone" dataKey="prev" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} connectNulls isAnimationActive={false} />
                )}
                {data.view === "serie" && rows.length > 14 && (
                  <Brush dataKey="t" height={24} stroke="var(--line)" fill="var(--surface-2)" travellerWidth={8} tickFormatter={fmtX} />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Resumen numérico para leer el gráfico de un vistazo */}
          {stats && (
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line text-[13px] sm:grid-cols-4">
              {[
                ["Máximo", fmtVal(stats.max.v), fmtXLong(stats.max.t)],
                ["Mínimo", fmtVal(stats.min.v), fmtXLong(stats.min.t)],
                ["Promedio", fmtVal(stats.avg), "línea punteada"],
                ["Último dato", fmtVal(stats.last.v), fmtXLong(stats.last.t)],
              ].map(([k, v, hint]) => (
                <div key={k} className="bg-surface px-3 py-2">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-display text-[26px] font-semibold leading-tight tabular-nums">{v}</dd>
                  <dd className="truncate text-[12px] text-muted">{hint}</dd>
                </div>
              ))}
            </dl>
          )}
          {data.view === "anual" && (
            <p className="text-[12px] text-muted">Cada línea es un año; el eje X son los meses. Ignora el rango de fechas para poder comparar la estacionalidad (p. ej. la temporada de lluvias).</p>
          )}
        </div>
      )}
    </Panel>
  );
}
