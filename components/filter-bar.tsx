"use client";

import clsx from "clsx";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { ESTADOS, ESTADO_ORDER } from "@/lib/constants";
import { addDays } from "@/lib/filters";
import { fmtInt } from "@/lib/format";
import type { EstadoCode, Filters, Meta } from "@/lib/types";

const PRESETS = [
  { label: "30 días", days: 30 },
  { label: "90 días", days: 90 },
  { label: "12 meses", days: 365 },
  { label: "Todo", days: 0 },
];

const field =
  "h-9 rounded-md border border-line bg-surface px-2.5 text-[13px] text-ink placeholder:text-muted";

export function FilterBar({
  filters, meta, total, loading, onChange, onReset, activeCount,
}: {
  filters: Filters;
  meta: Meta;
  total: number | null;
  loading: boolean;
  onChange: (patch: Partial<Filters>) => void;
  onReset: () => void;
  activeCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const secondary = (filters.estados.length ? 1 : 0) + (filters.tipo ? 1 : 0) + (filters.categoria ? 1 : 0);

  const presetRange = (days: number) =>
    days === 0
      ? { from: meta.minDate, to: meta.maxDate }
      : { from: addDays(meta.maxDate, -(days - 1)), to: meta.maxDate };
  const isPreset = (days: number) => {
    const r = presetRange(days);
    return filters.from === r.from && filters.to === r.to;
  };

  const toggleEstado = (code: EstadoCode) =>
    onChange({
      estados: filters.estados.includes(code) ? filters.estados.filter((c) => c !== code) : [...filters.estados, code],
    });

  return (
    <div className="border-b border-line bg-bg/90 backdrop-blur md:sticky md:top-0 md:z-30">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        {/* Barra móvil */}
        <div className="flex items-center justify-between gap-3 md:hidden">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-3 text-[13px] font-medium"
          >
            <SlidersHorizontal size={15} />
            Filtros{activeCount > 0 && <span className="rounded bg-accent px-1.5 text-[11px] text-accent-ink">{activeCount}</span>}
            <ChevronDown size={15} className={clsx("transition-transform", open && "rotate-180")} />
          </button>
          <p className="text-[13px] text-muted" aria-live="polite">
            {total === null ? "Cargando…" : `${fmtInt(total)} reportes`}
          </p>
        </div>

        <div className={clsx("mt-3 flex-col gap-3 md:mt-0 md:flex", open ? "flex" : "hidden")}>
          {/* Fila 1: fechas + búsqueda */}
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <label className="flex flex-col gap-1 text-[12px] text-muted">
              Desde
              <input
                type="date"
                className={clsx(field, "w-[9.5rem]")}
                value={filters.from}
                min={meta.minDate}
                max={meta.maxDate}
                onChange={(e) => e.target.value && onChange({ from: e.target.value, to: e.target.value > filters.to ? e.target.value : filters.to })}
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px] text-muted">
              Hasta
              <input
                type="date"
                className={clsx(field, "w-[9.5rem]")}
                value={filters.to}
                min={meta.minDate}
                max={meta.maxDate}
                onChange={(e) => e.target.value && onChange({ to: e.target.value, from: e.target.value < filters.from ? e.target.value : filters.from })}
              />
            </label>
            <div role="group" aria-label="Rangos rápidos" className="inline-flex h-9 rounded-md border border-line bg-surface p-0.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={isPreset(p.days)}
                  onClick={() => onChange(presetRange(p.days))}
                  className={clsx(
                    "rounded px-2.5 text-[13px] font-medium transition-colors",
                    isPreset(p.days) ? "bg-accent text-accent-ink" : "text-muted hover:text-ink",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <label className="relative flex min-w-[14rem] flex-1 flex-col gap-1 text-[12px] text-muted">
              Buscar tramo, sector o evento
              <Search size={15} className="pointer-events-none absolute bottom-[10px] left-2.5 text-muted" />
              <input
                type="search"
                className={clsx(field, "w-full pl-8 pr-8 [&::-webkit-search-cancel-button]:hidden")}
                placeholder="Ej.: derrumbe, Unduavi, puente…"
                value={filters.q}
                onChange={(e) => onChange({ q: e.target.value })}
              />
              {filters.q && (
                <button
                  type="button"
                  aria-label="Borrar búsqueda"
                  onClick={() => onChange({ q: "" })}
                  className="absolute bottom-[6px] right-1.5 rounded p-1 text-muted hover:text-ink"
                >
                  <X size={15} />
                </button>
              )}
            </label>
            <button
              type="button"
              onClick={() => setMore((m) => !m)}
              aria-expanded={more}
              className="hidden h-9 items-center gap-2 rounded-md border border-line bg-surface px-3 text-[13px] font-medium md:inline-flex"
            >
              <SlidersHorizontal size={15} />
              Más filtros{secondary > 0 && <span className="rounded bg-accent px-1.5 text-[11px] text-accent-ink">{secondary}</span>}
              <ChevronDown size={15} className={clsx("transition-transform", more && "rotate-180")} />
            </button>
            <p className={clsx("hidden h-9 items-center text-[13px] text-muted md:flex", loading && "opacity-60")} aria-live="polite">
              {total === null ? "Cargando…" : <><strong className="mr-1 font-semibold text-ink tabular-nums">{fmtInt(total)}</strong> reportes</>}
            </p>
          </div>

          {/* Fila 2: estado + selects */}
          <div className={clsx("flex-wrap items-center gap-x-4 gap-y-2", more ? "flex" : "hidden max-md:flex")}>
            <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5">
              {ESTADO_ORDER.map((code) => {
                const e = ESTADOS[code];
                const on = filters.estados.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={on}
                    title={e.label}
                    onClick={() => toggleEstado(code)}
                    className={clsx(
                      "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors",
                      on ? "font-medium text-ink" : "border-line bg-surface text-muted hover:text-ink",
                    )}
                    style={on ? { borderColor: e.color, backgroundColor: `${e.color}26` } : undefined}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: e.color }} />
                    {e.short}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Tipo de vía"
                className={clsx(field, "pr-7")}
                value={filters.tipo}
                onChange={(e) => onChange({ tipo: e.target.value })}
              >
                <option value="">Todas las vías</option>
                {meta.tipos.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <select
                aria-label="Categoría de evento"
                className={clsx(field, "max-w-[15rem] pr-7")}
                value={filters.categoria}
                onChange={(e) => onChange({ categoria: e.target.value })}
              >
                <option value="">Todos los eventos</option>
                {meta.categorias.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-accent hover:underline"
                >
                  <X size={14} /> Limpiar filtros ({activeCount})
                </button>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
