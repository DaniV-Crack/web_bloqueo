import type { EstadoCode } from "../types";

/** Registro normalizado que usa todo el dashboard. */
export interface RoadRecord {
  id: number;
  ts: number; // fecha del reporte, ms UTC
  estado: EstadoCode;
  evento: string;
  categoria: string;
  tipo: string;
  restriccion: string;
  sinAlternativa: boolean;
  clima: string;
  seccion: string;
  sector: string;
  lat: number | null;
  lon: number | null;
  /** Texto en minúsculas y sin acentos para la búsqueda. */
  hay: string;
}
