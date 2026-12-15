"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Popup, Rectangle, TileLayer, useMap } from "react-leaflet";
import { ESTADOS, ESTADO_ORDER, GRUPOS } from "@/lib/constants";
import { fmtDate, fmtDec, fmtInt } from "@/lib/format";
import type { EstadoCode, MapPoint } from "@/lib/types";

export type MapMode = "marcadores" | "zonas";
export type ColorBy = "frecuente" | "grave";
export interface MapFocus { lat: number; lon: number }

const CELL = 0.5; // grados (~55 km)
const NO_TRANSITABLE_IDX = ESTADO_ORDER.map((c, i) => (ESTADOS[c].grupo === "noTransitable" ? i : -1)).filter((i) => i >= 0);

const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const CARTO_ATTR = `${OSM_ATTR} &copy; <a href="https://carto.com/attributions">CARTO</a>`;

/**
 * Mapa base. Orden de prioridad (ver README):
 * 1. NEXT_PUBLIC_TILE_URL  → cualquier proveedor (MapTiler, Stadia, Mapbox…)
 * 2. NEXT_PUBLIC_CARTO_KEY → CARTO Positron / Dark Matter (clave gratuita)
 * 3. Sin configurar         → OpenStreetMap estándar, sin clave (en oscuro se tiñe con CSS)
 */
function tileConfig(theme: "light" | "dark") {
  const custom = process.env.NEXT_PUBLIC_TILE_URL;
  const key = process.env.NEXT_PUBLIC_CARTO_KEY;
  if (custom) return { url: custom, attribution: process.env.NEXT_PUBLIC_TILE_ATTRIBUTION ?? OSM_ATTR, className: "", subdomains: "abc" };
  if (key)
    return {
      url: `https://basemaps.cartocdn.com/rastertiles/${theme === "dark" ? "dark_all" : "light_all"}/{z}/{x}/{y}{r}.png?key=${key}`,
      attribution: CARTO_ATTR, className: "", subdomains: "abc",
    };
  return { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: OSM_ATTR, className: theme === "dark" ? "tiles-dark" : "", subdomains: "abc" };
}

function estadoDe(c: number[], by: ColorBy): EstadoCode {
  let best = -1;
  let score = -1;
  c.forEach((n, i) => {
    if (n <= 0) return;
    const s = by === "frecuente" ? n : ESTADOS[ESTADO_ORDER[i]].severity;
    if (s > score) { score = s; best = i; }
  });
  return ESTADO_ORDER[Math.max(best, 0)];
}

interface Zone { key: string; bounds: [[number, number], [number, number]]; n: number; sites: number; c: number[]; pctNo: number }

function buildZones(points: MapPoint[]): Zone[] {
  const m = new Map<string, Zone>();
  for (const p of points) {
    const cy = Math.floor(p.lat / CELL);
    const cx = Math.floor(p.lon / CELL);
    const key = `${cy}:${cx}`;
    let z = m.get(key);
    if (!z) {
      z = { key, bounds: [[cy * CELL, cx * CELL], [(cy + 1) * CELL, (cx + 1) * CELL]], n: 0, sites: 0, c: ESTADO_ORDER.map(() => 0), pctNo: 0 };
      m.set(key, z);
    }
    z.n += p.n;
    z.sites++;
    p.c.forEach((v, i) => (z!.c[i] += v));
  }
  return [...m.values()].map((z) => ({ ...z, pctNo: z.n ? (NO_TRANSITABLE_IDX.reduce((a, i) => a + z.c[i], 0) / z.n) * 100 : 0 }));
}

export const zoneColor = (pctNo: number) =>
  pctNo >= 50 ? GRUPOS.noTransitable.color : pctNo >= 20 ? GRUPOS.restringido.color : GRUPOS.transitable.color;

function Fit({ points, fitKey, ready }: { points: MapPoint[]; fitKey: string; ready: boolean }) {
  const map = useMap();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || last.current === fitKey || !points.length) return;
    last.current = fitKey;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number]));
    map.fitBounds(bounds.pad(0.08), { maxZoom: 10, animate: true });
  }, [ready, fitKey, points, map]);
  return null;
}

function Focus({ focus }: { focus: MapFocus | null }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.flyTo([focus.lat, focus.lon], Math.max(map.getZoom(), 11), { duration: 0.8 });
  }, [focus, map]);
  return null;
}

function Breakdown({ c, n }: { c: number[]; n: number }) {
  return (
    <div className="mt-2">
      <div className="flex h-2 overflow-hidden rounded-full bg-surface-2">
        {c.map((v, i) => v > 0 && <span key={i} style={{ width: `${(v / n) * 100}%`, backgroundColor: ESTADOS[ESTADO_ORDER[i]].color }} />)}
      </div>
      <ul className="mt-2 space-y-0.5">
        {c.map((v, i) => v > 0 && (
          <li key={i} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ESTADOS[ESTADO_ORDER[i]].color }} />
            <span className="flex-1">{ESTADOS[ESTADO_ORDER[i]].short}</span>
            <span className="tabular-nums text-muted">{fmtInt(v)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Selected = { kind: "point"; p: MapPoint } | { kind: "zone"; z: Zone } | null;

export default function RoadMap({
  points, mode, colorBy, theme, focus, fitKey, ready, onPickTramo,
}: {
  points: MapPoint[];
  mode: MapMode;
  colorBy: ColorBy;
  theme: "light" | "dark";
  focus: MapFocus | null;
  fitKey: string;
  ready: boolean;
  onPickTramo: (name: string) => void;
}) {
  const [selected, setSelected] = useState<Selected>(null);
  const tiles = tileConfig(theme);
  const zones = useMemo(() => (mode === "zonas" ? buildZones(points) : []), [points, mode]);
  const maxZone = useMemo(() => Math.max(1, ...zones.map((z) => z.n)), [zones]);

  // Al cambiar los datos o el modo, cerramos el popup abierto.
  useEffect(() => setSelected(null), [points, mode]);

  return (
    <MapContainer center={[-16.7, -64.7]} zoom={6} minZoom={5} zoomSnap={0.25} zoomDelta={0.5} preferCanvas scrollWheelZoom className="h-full w-full" attributionControl>
      <TileLayer key={theme} url={tiles.url} subdomains={tiles.subdomains} maxZoom={18} className={tiles.className} attribution={tiles.attribution} />
      <Fit points={points} fitKey={fitKey} ready={ready} />
      <Focus focus={focus} />

      {mode === "marcadores" &&
        points.map((p) => {
          const color = ESTADOS[estadoDe(p.c, colorBy)].color;
          return (
            <CircleMarker
              key={`${p.lat},${p.lon}`}
              center={[p.lat, p.lon]}
              radius={Math.min(18, 4 + Math.sqrt(p.n) * 0.9)}
              pathOptions={{ color: theme === "dark" ? "#151f25" : "#ffffff", weight: 1, fillColor: color, fillOpacity: 0.8 }}
              eventHandlers={{ click: () => setSelected({ kind: "point", p }) }}
            />
          );
        })}

      {mode === "zonas" &&
        zones.map((z) => (
          <Rectangle
            key={z.key}
            bounds={z.bounds}
            pathOptions={{
              color: zoneColor(z.pctNo),
              weight: 1,
              fillColor: zoneColor(z.pctNo),
              fillOpacity: 0.18 + 0.5 * (Math.log(z.n + 1) / Math.log(maxZone + 1)),
            }}
            eventHandlers={{ click: () => setSelected({ kind: "zone", z }) }}
          />
        ))}

      {selected?.kind === "point" && (
        <Popup key={`${selected.p.lat},${selected.p.lon}`} position={[selected.p.lat, selected.p.lon]} eventHandlers={{ remove: () => setSelected(null) }} minWidth={230} maxWidth={290}>
          <p className="font-semibold">{selected.p.name || "Tramo sin nombre"}</p>
          {selected.p.evento && <p className="text-muted">{selected.p.evento}</p>}
          <p className="mt-1 text-muted">
            <span className="font-medium text-ink tabular-nums">{fmtInt(selected.p.n)}</span> reportes · último el {fmtDate(selected.p.last)}
          </p>
          <Breakdown c={selected.p.c} n={selected.p.n} />
          <button
            type="button"
            className="mt-3 w-full rounded-md border border-line bg-surface-2 px-3 py-1.5 text-[13px] font-medium hover:border-accent"
            onClick={() => onPickTramo(selected.p.name)}
          >
            Filtrar por este tramo
          </button>
        </Popup>
      )}

      {selected?.kind === "zone" && (
        <Popup key={selected.z.key} position={[(selected.z.bounds[0][0] + selected.z.bounds[1][0]) / 2, (selected.z.bounds[0][1] + selected.z.bounds[1][1]) / 2]} eventHandlers={{ remove: () => setSelected(null) }} minWidth={230}>
          <p className="font-semibold">Zona de ~55 km</p>
          <p className="mt-1 text-muted">
            <span className="font-medium text-ink tabular-nums">{fmtInt(selected.z.n)}</span> reportes en {fmtInt(selected.z.sites)} ubicaciones
          </p>
          <p className="text-muted">
            <span className="font-medium text-ink tabular-nums">{fmtDec(selected.z.pctNo)} %</span> no transitable
          </p>
          <Breakdown c={selected.z.c} n={selected.z.n} />
        </Popup>
      )}
    </MapContainer>
  );
}
