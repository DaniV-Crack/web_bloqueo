import type { EstadoCode } from "../types";
import { ESTADOS } from "../constants";

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// ---------- Estado ----------
export function parseEstado(raw: string): EstadoCode | null {
  const code = raw.trim().charAt(0).toLowerCase();
  return code in ESTADOS ? (code as EstadoCode) : null;
}

// ---------- Tipo de carretera ----------
export function parseTipo(raw: string): string {
  const s = norm(raw);
  if (s.includes("construcc")) return "En construcción";
  if (s.includes("definici")) return "En definición";
  if (s.includes("asfalt")) return "Asfaltada";
  if (s.includes("tierra") || s.includes("ripio")) return "Tierra o ripio";
  return "Otro";
}

// ---------- Restricción vehicular ----------
export function parseRestriccion(raw: string): string {
  const s = norm(raw);
  if (s.startsWith("no circular")) return "No circular";
  if (s.startsWith("reduccion")) return "Reducción de velocidad";
  if (s.startsWith("circulacion con precau")) return "Con precaución";
  if (s.startsWith("circulacion normal")) return "Circulación normal";
  return cap(raw.trim());
}

// ---------- Clima ----------
export const parseClima = (raw: string) => cap(raw.split(",")[0].trim().toLowerCase());

// ---------- Eventos ----------
const CATEGORIAS: Record<string, string[]> = {
  "Bloqueos y conflictos": ["bloqueo por motivos sociales", "bloqueo", "bloqueo por demandas locales"],
  "Clima y desastres naturales": [
    "derrumbe", "derrumbes menores", "crecida de rio", "caida de rocas", "deslizamiento", "flujo de barro",
    "inundacion", "socavacion", "plataforma congelada", "caida de arboles", "flujo de escombros",
    "falla de macizo rocoso", "no transitar en lluvias", "palizada", "erosion de bermas",
  ],
  "Estado de la plataforma": [
    "saturacion de plataforma", "perdida de plataforma", "reposicion de plataforma", "falla de plataforma",
    "plataforma humeda", "plataforma resbaladiza", "ahuellamiento en plataforma", "ahuellamientos profundos en plataforma",
  ],
  "Obras e infraestructura": [
    "tramo en construccion", "rehabilitacion", "trazo en evaluacion", "afectacion de puente",
    "colapso de puente", "colapso de alcantarilla", "colapso de muro de gavion",
  ],
  "Tráfico y eventos": [
    "accidente de transito", "carrera de autos", "carrera de ciclismo", "carrera pedestre",
    "obstruccion al trafico por escombros", "horario de restriccion",
  ],
  Normativa: ["cuarentena sanitaria", "decreto nacional", "ley nacional", "resolucion municipal", "trabajos de la prefectura"],
  "Sin evento": ["ningun evento"],
};

const CATEGORIA_BY_EVENTO = new Map<string, string>();
for (const [cat, list] of Object.entries(CATEGORIAS)) for (const e of list) CATEGORIA_BY_EVENTO.set(e, cat);

export const categoriaDeEvento = (raw: string) => CATEGORIA_BY_EVENTO.get(norm(raw)) ?? "Otros";
export const CATEGORIA_LIST = [...Object.keys(CATEGORIAS), "Otros"];

// El CSV trae los eventos sin tildes; las restauramos para mostrarlos.
const ACCENTS: [RegExp, string][] = [
  [/\bconstruccion\b/g, "construcción"], [/\bevaluacion\b/g, "evaluación"], [/\brehabilitacion\b/g, "rehabilitación"],
  [/\bsaturacion\b/g, "saturación"], [/\bperdida\b/g, "pérdida"], [/\breposicion\b/g, "reposición"],
  [/\bhumeda\b/g, "húmeda"], [/\brio\b/g, "río"], [/\bcaida\b/g, "caída"], [/\binundacion\b/g, "inundación"],
  [/\bsocavacion\b/g, "socavación"], [/\bafectacion\b/g, "afectación"], [/\btransito\b/g, "tránsito"],
  [/\btrafico\b/g, "tráfico"], [/\berosion\b/g, "erosión"], [/\bresolucion\b/g, "resolución"],
  [/\bningun\b/g, "ningún"], [/\brestriccion\b/g, "restricción"], [/\barboles\b/g, "árboles"],
  [/\bobstruccion\b/g, "obstrucción"],
];
export function displayEvento(raw: string) {
  let s = raw.trim().toLowerCase();
  for (const [re, rep] of ACCENTS) s = s.replace(re, rep);
  return cap(s);
}

// ---------- Tramo (sección) ----------
export const displaySeccion = (raw: string) => cap(raw.replace(/\s*\(\*+\)/g, "").replace(/\s+/g, " ").trim());
