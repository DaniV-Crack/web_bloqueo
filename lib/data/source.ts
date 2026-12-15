/**
 * FUENTE DE DATOS
 * ---------------
 * Aquí se leen los datos "crudos" y se convierten a `RoadRecord`.
 * Para usar una API o base de datos, reemplaza `loadRecords()` (ver README).
 * El resto de la app solo depende del tipo `RoadRecord`.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { parse } from "csv-parse/sync";
import type { Meta } from "../types";
import type { RoadRecord } from "./model";
import {
  CATEGORIA_LIST, categoriaDeEvento, displayEvento, displaySeccion, norm,
  parseClima, parseEstado, parseRestriccion, parseTipo,
} from "./normalize";

// Bolivia (con margen). Las coordenadas fuera de este recuadro se descartan del mapa.
const inBolivia = (lat: number, lon: number) => lat <= -9 && lat >= -23 && lon >= -70 && lon <= -57;

async function loadRecords(): Promise<RoadRecord[]> {
  const file = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATA_CSV_PATH ?? "data/transitabilidad.csv");
  const raw = await fs.readFile(file);
  const rows: Record<string, string>[] = parse(raw, { columns: true, skip_empty_lines: true, bom: true, relax_quotes: true });

  const out: RoadRecord[] = [];
  rows.forEach((r, i) => {
    const ts = Date.parse(`${(r.fecha_reporte ?? "").trim().replace(" ", "T")}Z`);
    const estado = parseEstado(r.estado ?? "");
    if (Number.isNaN(ts) || !estado) return;

    const lat = parseFloat(r.latitud);
    const lon = parseFloat(r.longitud);
    const validCoords = Number.isFinite(lat) && Number.isFinite(lon) && inBolivia(lat, lon);

    const evento = displayEvento(r.evento ?? "");
    const seccion = displaySeccion(r["sección"] ?? "");
    const sector = displaySeccion(r.sector ?? "");

    out.push({
      id: i,
      ts,
      estado,
      evento,
      categoria: categoriaDeEvento(r.evento ?? ""),
      tipo: parseTipo(r.tipo_de_carretera ?? ""),
      restriccion: parseRestriccion(r["restricción_vehicular"] ?? ""),
      sinAlternativa: norm(r["alternativa_de_circulación_o_desvios"] ?? "").startsWith("no se tiene"),
      clima: parseClima(r.clima ?? ""),
      seccion,
      sector,
      lat: validCoords ? lat : null,
      lon: validCoords ? lon : null,
      hay: norm(`${seccion} ${sector} ${evento}`),
    });
  });
  return out;
}

export interface Dataset {
  records: RoadRecord[];
  meta: Meta;
}

async function build(): Promise<Dataset> {
  const records = await loadRecords();
  let min = Infinity;
  let max = -Infinity;
  const tipos = new Set<string>();
  const cats = new Set<string>();
  for (const r of records) {
    if (r.ts < min) min = r.ts;
    if (r.ts > max) max = r.ts;
    tipos.add(r.tipo);
    cats.add(r.categoria);
  }
  const day = (ts: number) => new Date(ts).toISOString().slice(0, 10);
  return {
    records,
    meta: {
      minDate: day(min),
      maxDate: day(max),
      totalRecords: records.length,
      tipos: [...tipos].sort((a, b) => a.localeCompare(b, "es")),
      categorias: CATEGORIA_LIST.filter((c) => cats.has(c)),
    },
  };
}

// Caché en memoria (sobrevive a recargas en desarrollo).
const g = globalThis as unknown as { __dataset?: Promise<Dataset> };
export function getDataset(): Promise<Dataset> {
  if (!g.__dataset) {
    g.__dataset = build().catch((e) => {
      g.__dataset = undefined; // permite reintentar si falló
      throw e;
    });
  }
  return g.__dataset;
}
