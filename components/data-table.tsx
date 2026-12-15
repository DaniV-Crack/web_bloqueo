"use client";

import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MapPin } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { ESTADOS } from "@/lib/constants";
import { fmtDateTime, fmtInt } from "@/lib/format";
import type { RecordRow, RecordsPage, SortKey } from "@/lib/types";
import { EmptyState, Panel, Skeleton } from "./ui";

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch");
    return r.json();
  });

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "ts", label: "Fecha del reporte", className: "w-[10.5rem]" },
  { key: "estado", label: "Estado", className: "w-[11rem]" },
  { key: "seccion", label: "Tramo" },
  { key: "evento", label: "Evento", className: "w-[12rem]" },
  { key: "tipo", label: "Vía", className: "w-[8.5rem]" },
  { key: "restriccion", label: "Restricción", className: "w-[10rem]" },
];

export function DataTable({
  filterQs, onLocate,
}: {
  filterQs: string;
  onLocate: (row: RecordRow) => void;
}) {
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "ts", dir: "desc" });
  // La página vuelve a 1 cuando cambian los filtros (sin renders ni peticiones extra).
  const [pg, setPg] = useState({ qs: filterQs, page: 1 });
  const page = pg.qs === filterQs ? pg.page : 1;
  const setPage = (p: number) => setPg({ qs: filterQs, page: p });

  const url = `/api/records?${filterQs}&page=${page}&pageSize=${pageSize}&sort=${sort.key}&dir=${sort.dir}`;
  const { data, error, isValidating, mutate } = useSWR<RecordsPage>(url, fetcher, { keepPreviousData: true, revalidateOnFocus: false });

  const toggleSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "ts" ? "desc" : "asc" }));
    setPage(1);
  };

  const from = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <Panel
      title="Detalle de reportes"
      subtitle={data ? `${fmtInt(data.total)} registros con los filtros actuales` : "Cargando registros…"}
      bodyClassName="p-0"
    >
      <div className={clsx("relative overflow-x-auto transition-opacity", isValidating && data && "opacity-60")}>
        <table className="w-full min-w-[920px] border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-line bg-surface-2 text-left text-muted">
              {COLUMNS.map((c) => {
                const active = sort.key === c.key;
                return (
                  <th key={c.key} scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={clsx("px-4 py-2 font-medium", c.className)}>
                    <button type="button" onClick={() => toggleSort(c.key)} className={clsx("inline-flex items-center gap-1 hover:text-ink", active && "text-ink")}>
                      {c.label}
                      {active ? (sort.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowDown size={13} className="opacity-0" />}
                    </button>
                  </th>
                );
              })}
              <th scope="col" className="w-10 px-2 py-2"><span className="sr-only">Ver en el mapa</span></th>
            </tr>
          </thead>
          <tbody>
            {!data && !error &&
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b border-line">
                  <td colSpan={7} className="px-4 py-2.5"><Skeleton className="h-5 w-full" /></td>
                </tr>
              ))}
            {data?.rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted">{fmtDateTime(r.ts)}</td>
                <td className="px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5" title={ESTADOS[r.estado].label}>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: ESTADOS[r.estado].color }} />
                    {ESTADOS[r.estado].short}
                  </span>
                </td>
                <td className="max-w-[26rem] px-4 py-2.5">
                  <p className="truncate" title={r.seccion}>{r.seccion}</p>
                  {r.sector && <p className="truncate text-[12px] text-muted" title={r.sector}>{r.sector}</p>}
                </td>
                <td className="px-4 py-2.5">{r.evento}</td>
                <td className="px-4 py-2.5">{r.tipo}</td>
                <td className="px-4 py-2.5">{r.restriccion}</td>
                <td className="px-2 py-2.5 text-right">
                  {r.lat !== null && r.lon !== null && (
                    <button
                      type="button"
                      onClick={() => onLocate(r)}
                      aria-label={`Ver ${r.seccion} en el mapa`}
                      title="Ver en el mapa"
                      className="rounded p-1.5 text-muted hover:bg-line hover:text-ink"
                    >
                      <MapPin size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {error && !data && (
          <EmptyState
            title="No se pudieron cargar los registros"
            hint="Revisa tu conexión e inténtalo de nuevo."
            action={<button type="button" onClick={() => mutate()} className="rounded-md bg-accent px-3 py-1.5 text-[13px] font-medium text-accent-ink">Reintentar</button>}
          />
        )}
        {data && data.rows.length === 0 && <EmptyState title="Sin resultados" hint="Ningún reporte coincide con los filtros. Amplía el rango de fechas o limpia la búsqueda." />}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[13px]">
        <div className="flex items-center gap-3 text-muted">
          <label className="flex items-center gap-2">
            Filas
            <select
              className="h-8 rounded-md border border-line bg-surface px-1.5 text-ink"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            >
              {[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <span className="tabular-nums" aria-live="polite">{data ? `${fmtInt(from)}–${fmtInt(to)} de ${fmtInt(data.total)}` : ""}</span>
        </div>
        <nav aria-label="Paginación" className="flex items-center gap-1">
          {[
            { label: "Primera página", icon: ChevronsLeft, go: 1, off: !data || data.page <= 1 },
            { label: "Página anterior", icon: ChevronLeft, go: page - 1, off: !data || data.page <= 1 },
          ].map(({ label, icon: Icon, go, off }) => (
            <button key={label} type="button" aria-label={label} title={label} disabled={off} onClick={() => setPage(go)} className="rounded-md border border-line p-1.5 enabled:hover:bg-surface-2 disabled:opacity-40">
              <Icon size={15} />
            </button>
          ))}
          <span className="px-2 tabular-nums text-muted">Página {data ? fmtInt(data.page) : "–"} de {data ? fmtInt(data.pageCount) : "–"}</span>
          {[
            { label: "Página siguiente", icon: ChevronRight, go: page + 1, off: !data || data.page >= data.pageCount },
            { label: "Última página", icon: ChevronsRight, go: data?.pageCount ?? 1, off: !data || data.page >= data.pageCount },
          ].map(({ label, icon: Icon, go, off }) => (
            <button key={label} type="button" aria-label={label} title={label} disabled={off} onClick={() => setPage(go)} className="rounded-md border border-line p-1.5 enabled:hover:bg-surface-2 disabled:opacity-40">
              <Icon size={15} />
            </button>
          ))}
        </nav>
      </footer>
    </Panel>
  );
}
