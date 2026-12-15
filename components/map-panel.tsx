"use client";

import { LocateFixed } from "lucide-react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useState } from "react";
import { ESTADOS, ESTADO_ORDER, GRUPOS } from "@/lib/constants";
import { fmtInt } from "@/lib/format";
import type { DashboardData } from "@/lib/types";
import type { ColorBy, MapFocus, MapMode } from "./road-map";
import { Panel, Segmented, Skeleton } from "./ui";

// Leaflet necesita `window`: se carga solo en el navegador.
const RoadMap = dynamic(() => import("./road-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

function Legend({ mode, colorBy, compact }: { mode: MapMode; colorBy: ColorBy; compact?: boolean }) {
  const items: [string, string, string][] =
    mode === "marcadores"
      ? ESTADO_ORDER.map((c) => [ESTADOS[c].short, ESTADOS[c].color, "rounded-full"])
      : [
          ["Menos de 20 %", GRUPOS.transitable.color, "rounded-sm"],
          ["20 – 50 %", GRUPOS.restringido.color, "rounded-sm"],
          ["50 % o más", GRUPOS.noTransitable.color, "rounded-sm"],
        ];
  const title = mode === "marcadores" ? (colorBy === "frecuente" ? "Estado más frecuente" : "Estado más grave") : "% no transitable";
  const note = mode === "marcadores" ? "Tamaño = nº de reportes" : "Opacidad = nº de reportes";
  return (
    <>
      <p className="mb-1 font-medium">{title}</p>
      <ul className={compact ? "flex flex-wrap gap-x-3 gap-y-0.5" : "space-y-0.5"}>
        {items.map(([label, color, shape]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 ${shape}`} style={{ backgroundColor: color }} />
            {label}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-muted">{note}</p>
    </>
  );
}

export function MapPanel({
  data, validating, focus, fitKey, onPickTramo,
}: {
  data?: DashboardData;
  validating: boolean;
  focus: MapFocus | null;
  fitKey: string;
  onPickTramo: (name: string) => void;
}) {
  const { resolvedTheme } = useTheme();
  const [mode, setMode] = useState<MapMode>("marcadores");
  const [colorBy, setColorBy] = useState<ColorBy>("frecuente");
  const [fitSignal, setFitSignal] = useState(0);
  const points = data?.points ?? [];

  return (
    <Panel
      title="Mapa de reportes"
      subtitle={data ? `${fmtInt(points.length)} ubicaciones con reportes` : "Cargando ubicaciones…"}
      className="h-full"
      bodyClassName="relative p-0"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Segmented<MapMode>
            label="Tipo de capa"
            value={mode}
            onChange={setMode}
            options={[{ value: "marcadores", label: "Marcadores" }, { value: "zonas", label: "Zonas" }]}
          />
          {mode === "marcadores" && (
            <Segmented<ColorBy>
              label="Criterio de color"
              value={colorBy}
              onChange={setColorBy}
              options={[{ value: "frecuente", label: "Más frecuente" }, { value: "grave", label: "Más grave" }]}
            />
          )}
          <button
            type="button"
            onClick={() => setFitSignal((n) => n + 1)}
            title="Ajustar vista a los resultados"
            aria-label="Ajustar vista a los resultados"
            className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-md border border-line bg-surface-2 text-muted hover:text-ink"
          >
            <LocateFixed size={15} />
          </button>
        </div>
      }
    >
      <div className="relative isolate h-[440px] sm:h-[520px]">
        {data ? (
          <RoadMap
            points={points}
            mode={mode}
            colorBy={colorBy}
            theme={resolvedTheme === "dark" ? "dark" : "light"}
            focus={focus}
            fitKey={`${fitKey}|${fitSignal}`}
            ready={!validating}
            onPickTramo={onPickTramo}
          />
        ) : (
          <Skeleton className="h-full w-full rounded-none" />
        )}

        {data && points.length === 0 && (
          <div className="absolute inset-0 z-[900] flex items-center justify-center bg-surface/70 p-6 text-center text-[13px]">
            No hay reportes con ubicación para estos filtros.
          </div>
        )}

        <div className="pointer-events-none absolute bottom-6 left-3 z-[800] hidden max-w-[12.5rem] rounded-md border border-line bg-surface/90 px-3 py-2 text-[12px] backdrop-blur sm:block">
          <Legend mode={mode} colorBy={colorBy} />
        </div>
      </div>
      <div className="border-t border-line px-4 py-2 text-[12px] sm:hidden">
        <Legend mode={mode} colorBy={colorBy} compact />
      </div>
      {data && data.unmapped > 0 && (
        <p className="border-t border-line px-4 py-2 text-[12px] text-muted">
          {fmtInt(data.unmapped)} reportes sin coordenadas válidas no aparecen en el mapa.
        </p>
      )}
    </Panel>
  );
}
