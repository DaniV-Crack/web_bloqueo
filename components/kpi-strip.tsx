"use client";

import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { fmtDay, fmtDec, fmtInt } from "@/lib/format";
import type { DashboardData, Kpi } from "@/lib/types";
import { Skeleton } from "./ui";

interface KpiDef {
  key: keyof DashboardData["kpis"];
  label: string;
  hint: string;
  /** "badUp": si sube, es negativo. "neutral": sin juicio de valor. */
  tone: "badUp" | "neutral";
}

const DEFS: KpiDef[] = [
  { key: "reportes", label: "Reportes", hint: "Registros de estado vial en el periodo", tone: "neutral" },
  { key: "tramos", label: "Tramos con reportes", hint: "Tramos distintos mencionados en el periodo", tone: "neutral" },
  { key: "noTransitable", label: "No transitable", hint: "Porcentaje de reportes con tráfico cerrado o bloqueo social", tone: "badUp" },
  { key: "sinAlternativa", label: "Sin alternativa de paso", hint: "Porcentaje de reportes sin desvío ni vía alterna", tone: "badUp" },
];

function Delta({ kpi, tone }: { kpi: Kpi; tone: KpiDef["tone"] }) {
  if (kpi.delta === null) return <span className="text-[13px] text-muted">Sin periodo previo</span>;
  const d = kpi.delta;
  const flat = Math.abs(d) < 0.05;
  const up = d > 0;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  const color = flat || tone === "neutral" ? "text-muted" : up ? "text-bad" : "text-good";
  const text = `${flat ? "" : up ? "+" : "−"}${fmtDec(Math.abs(d))}${kpi.unit === "pct" ? " pp" : " %"}`;
  return (
    <span className={clsx("inline-flex items-center gap-1 text-[13px] font-medium tabular-nums", color)}>
      <Icon size={15} aria-hidden /> {text}
      <span className="sr-only">{up ? " más" : " menos"} que el periodo anterior</span>
    </span>
  );
}

export function KpiStrip({ data, loading }: { data?: DashboardData; loading: boolean }) {
  return (
    <section aria-label="Indicadores clave" className="grid grid-cols-2 overflow-hidden rounded-md border border-line bg-surface lg:grid-cols-4">
      {DEFS.map((def, i) => {
        const kpi = data?.kpis[def.key];
        return (
          <div
            key={def.key}
            title={def.hint}
            className={clsx(
              "flex min-w-0 flex-col gap-1 p-4",
              i % 2 === 1 && "border-l border-line",
              i >= 2 && "border-t border-line lg:border-t-0",
              i >= 1 && "lg:border-l",
              loading && data && "opacity-60 transition-opacity",
            )}
          >
            <p className="text-[13px] text-muted">{def.label}</p>
            {kpi ? (
              <>
                <p className="font-display text-[44px] font-semibold leading-none tabular-nums">
                  {kpi.unit === "pct" ? `${fmtDec(kpi.value)}\u202f%` : fmtInt(kpi.value)}
                </p>
                <div className="flex flex-wrap items-center gap-x-2">
                  <Delta kpi={kpi} tone={def.tone} />
                  {kpi.delta !== null && data && (
                    <span className="text-[12px] text-muted" title={`Periodo anterior: ${fmtDay(data.previousRange.from)} – ${fmtDay(data.previousRange.to)}`}>
                      vs. periodo anterior
                    </span>
                  )}
                </div>
                <div className="-mx-1 mt-1 h-9" aria-hidden>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={kpi.spark.map((v, n) => ({ n, v }))} margin={{ top: 2, right: 2, bottom: 0, left: 2 }}>
                      <Area type="monotone" dataKey="v" stroke="var(--accent)" strokeWidth={1.5} fill="var(--accent)" fillOpacity={0.14} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <>
                <Skeleton className="mt-1 h-10 w-28" />
                <Skeleton className="mt-1 h-4 w-24" />
                <Skeleton className="mt-2 h-9 w-full" />
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
