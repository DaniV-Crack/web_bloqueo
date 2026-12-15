import type { EstadoCode, GrupoId } from "./types";

export interface EstadoMeta {
  label: string;
  short: string;
  color: string;
  grupo: GrupoId;
  /** Mayor = más grave. */
  severity: number;
}

export const ESTADOS: Record<EstadoCode, EstadoMeta> = {
  b: { label: "Transitable con precaución", short: "Precaución", color: "#3FA7A0", grupo: "transitable", severity: 2 },
  c: { label: "Transitable con desvíos", short: "Con desvíos", color: "#4A82C4", grupo: "transitable", severity: 1 },
  g: { label: "Restricción vehicular", short: "Restricción", color: "#E08A2B", grupo: "restringido", severity: 5 },
  h: { label: "Restricción vehicular especial", short: "Restricción especial", color: "#A978D1", grupo: "restringido", severity: 4 },
  i: { label: "Obstrucción por limpieza", short: "Limpieza", color: "#8794A0", grupo: "restringido", severity: 3 },
  d: { label: "No transitable, tráfico cerrado", short: "Tráfico cerrado", color: "#D1363A", grupo: "noTransitable", severity: 7 },
  e: { label: "No transitable por conflictos sociales", short: "Conflicto social", color: "#B4306B", grupo: "noTransitable", severity: 6 },
};

/** Orden de presentación: de menos a más grave. */
export const ESTADO_ORDER: EstadoCode[] = ["c", "b", "i", "h", "g", "e", "d"];

export const GRUPOS: Record<GrupoId, { label: string; color: string; estados: EstadoCode[] }> = {
  transitable: { label: "Transitable", color: "#4A9BB5", estados: ["b", "c"] },
  restringido: { label: "Con restricción", color: "#E3902F", estados: ["g", "h", "i"] },
  noTransitable: { label: "No transitable", color: "#C9343B", estados: ["d", "e"] },
};

export const GRUPO_ORDER: GrupoId[] = ["transitable", "restringido", "noTransitable"];
