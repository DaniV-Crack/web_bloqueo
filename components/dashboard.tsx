"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { defaultFilters, filtersToParams } from "@/lib/filters";
import { fmtDay, fmtInt } from "@/lib/format";
import type { DashboardData, EstadoCode, Filters, Meta, RecordRow } from "@/lib/types";
import { EstadoPanelBody, EventosChart, TipoChart, TopTramos } from "./charts";
import { DataTable } from "./data-table";
import { FilterBar } from "./filter-bar";
import { KpiStrip } from "./kpi-strip";
import { MapPanel } from "./map-panel";
import { TrendsPanel } from "./trends-panel";
import type { MapFocus } from "./road-map";
import { EmptyState, Panel, Skeleton, ThemeToggle } from "./ui";

const TABS = [
  { id: "resumen", label: "Resumen" },
  { id: "tendencias", label: "Tendencias" },
  { id: "analisis", label: "Análisis" },
  { id: "datos", label: "Datos" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch");
    return r.json();
  });

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function Dashboard({ meta }: { meta: Meta }) {
  const initial = useMemo(() => defaultFilters(meta), [meta]);
  const [filters, setFilters] = useState<Filters>(initial);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [tab, setTab] = useState<TabId>("resumen");

  // La búsqueda de texto espera 300 ms antes de consultar.
  const q = useDebounced(filters.q, 300);
  const applied = useMemo(() => ({ ...filters, q }), [filters, q]);
  const qs = useMemo(() => filtersToParams(applied).toString(), [applied]);

  const { data, error, isValidating, mutate } = useSWR<DashboardData>(`/api/dashboard?${qs}`, fetcher, {
    keepPreviousData: true,
    revalidateOnFocus: false,
  });

  const update = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const reset = () => setFilters(initial);
  const toggleEstado = (c: EstadoCode) =>
    update({ estados: filters.estados.includes(c) ? filters.estados.filter((x) => x !== c) : [...filters.estados, c] });
  const pickSearch = (text: string) => update({ q: text });

  const locate = (r: RecordRow) => {
    if (r.lat === null || r.lon === null) return;
    setFocus({ lat: r.lat, lon: r.lon });
    setTab("resumen");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeCount =
    (filters.estados.length ? 1 : 0) + (filters.tipo ? 1 : 0) + (filters.categoria ? 1 : 0) + (filters.q.trim() ? 1 : 0) +
    (filters.from !== initial.from || filters.to !== initial.to ? 1 : 0);

  // El mapa solo se reajusta cuando cambian filtros "de contenido", no al mover fechas.
  const fitKey = `${filters.estados.join("")}|${filters.tipo}|${filters.categoria}|${q}`;

  const empty = data?.total === 0;
  const busy = isValidating && !!data;

  return (
    <div className="min-h-screen">
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5" aria-hidden>
        {isValidating && <div className="h-full w-1/3 animate-pulse bg-accent" />}
      </div>

      <header className="mx-auto flex max-w-[1440px] items-start justify-between gap-4 px-4 pb-4 pt-6 sm:px-6">
        <div className="min-w-0">
          <h1 className="font-display text-[34px] font-semibold leading-none tracking-tight sm:text-[44px]">
            Estado de las carreteras de Bolivia
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] text-muted">
            {fmtInt(meta.totalRecords)} reportes de transitabilidad entre {fmtDay(meta.minDate)} y {fmtDay(meta.maxDate)}.
            Filtra por fechas, estado, tipo de vía o evento; todo el tablero se actualiza.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <FilterBar
        filters={filters}
        meta={meta}
        total={data?.total ?? null}
        loading={busy}
        onChange={update}
        onReset={reset}
        activeCount={activeCount}
      />

      <main className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6">
        {error && !data && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-bad/50 bg-surface px-4 py-3 text-[14px]">
            <span>No se pudieron cargar los datos del tablero. Revisa tu conexión e inténtalo de nuevo.</span>
            <button type="button" onClick={() => mutate()} className="rounded-md bg-accent px-3 py-1.5 text-[13px] font-medium text-accent-ink">
              Reintentar
            </button>
          </div>
        )}

        <KpiStrip data={data} loading={busy} />

        <div role="tablist" aria-label="Secciones del tablero" className="flex gap-1 border-b border-line">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="tabpanel"
              onClick={() => setTab(t.id)}
              className={
                "-mb-px border-b-2 px-4 py-2.5 text-[14px] font-medium transition-colors " +
                (tab === t.id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        <div id="tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-4">
          {empty && tab !== "datos" && (
            <EmptyState
              title="No hay reportes con estos filtros"
              hint="Amplía el rango de fechas o limpia los filtros."
              action={<button type="button" onClick={reset} className="rounded-md bg-accent px-3 py-1.5 text-[13px] font-medium text-accent-ink">Limpiar filtros</button>}
            />
          )}

          {tab === "resumen" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-8">
                <MapPanel data={data} validating={isValidating} focus={focus} fitKey={fitKey} onPickTramo={pickSearch} />
              </div>
              <Panel title="Estados" subtitle="Clic para filtrar por estado" className="lg:col-span-4">
                {data ? <EstadoPanelBody data={data} selected={filters.estados} onToggle={toggleEstado} /> : <Skeleton className="h-[420px] w-full" />}
              </Panel>
            </div>
          )}

          {tab === "tendencias" && <TrendsPanel filterQs={qs} />}

          {tab === "analisis" && (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Panel title="Eventos más frecuentes" subtitle="Excluye reportes sin evento · clic para buscar">
                  {data ? <EventosChart data={data} onPick={pickSearch} /> : <Skeleton className="h-[260px] w-full" />}
                </Panel>
                <Panel title="Reportes por tipo de vía">
                  {data ? <TipoChart data={data} /> : <Skeleton className="h-[220px] w-full" />}
                </Panel>
              </div>
              <Panel title="Tramos con más reportes" subtitle="La parte roja de la barra es el tráfico cerrado · clic para filtrar">
                {data ? <TopTramos data={data} onPick={pickSearch} /> : <Skeleton className="h-[200px] w-full" />}
              </Panel>
            </>
          )}

          {tab === "datos" && <DataTable filterQs={qs} onLocate={locate} />}
        </div>

        <footer className="pb-8 pt-2 text-[12px] text-muted">
          Datos de mapa © OpenStreetMap contributors. Las fechas y horas se muestran en la zona horaria del archivo de datos.
        </footer>
      </main>
    </div>
  );
}
