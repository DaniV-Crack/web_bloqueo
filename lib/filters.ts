import { ESTADOS } from "./constants";
import type { EstadoCode, Filters, Meta } from "./types";

const DAY = 86400000;
const isDay = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** Rango por defecto: los últimos 12 meses de datos disponibles. */
export function defaultFilters(meta: Pick<Meta, "minDate" | "maxDate">): Filters {
  const from = addDays(meta.maxDate, -364);
  return { from: from < meta.minDate ? meta.minDate : from, to: meta.maxDate, estados: [], tipo: "", categoria: "", q: "" };
}

export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  p.set("from", f.from);
  p.set("to", f.to);
  if (f.estados.length) p.set("estado", f.estados.join(","));
  if (f.tipo) p.set("tipo", f.tipo);
  if (f.categoria) p.set("cat", f.categoria);
  if (f.q.trim()) p.set("q", f.q.trim());
  return p;
}

export function parseFilters(p: URLSearchParams, meta: Pick<Meta, "minDate" | "maxDate">): Filters {
  const def = defaultFilters(meta);
  let from = p.get("from");
  let to = p.get("to");
  const f: Filters = {
    from: isDay(from) ? from : def.from,
    to: isDay(to) ? to : def.to,
    estados: (p.get("estado") ?? "").split(",").filter((c): c is EstadoCode => c in ESTADOS),
    tipo: p.get("tipo") ?? "",
    categoria: p.get("cat") ?? "",
    q: (p.get("q") ?? "").slice(0, 120),
  };
  if (f.from > f.to) [f.from, f.to] = [f.to, f.from];
  return f;
}
