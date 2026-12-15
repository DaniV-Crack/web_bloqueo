"use client";

import clsx from "clsx";
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ESTADOS, GRUPOS, GRUPO_ORDER } from "@/lib/constants";
import { fmtDec, fmtInt, fmtPct } from "@/lib/format";
import type { DashboardData, EstadoCode } from "@/lib/types";
import { EmptyState } from "./ui";

const tick = { fill: "var(--muted)", fontSize: 12 };

function TipBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-44 rounded-md border border-line bg-surface px-3 py-2 text-[13px] shadow-sm">
      <p className="mb-1 font-semibold">{title}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function TipRow({ color, label, value, strong }: { color?: string; label: string; value: string; strong?: boolean }) {
  return (
    <div className={clsx("flex items-center justify-between gap-4", strong && "mt-1 border-t border-line pt-1 font-semibold")}>
      <span className="flex items-center gap-1.5 text-muted">
        {color && <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />}
        {label}
      </span>
      <span className="tabular-nums text-ink">{value}</span>
    </div>
  );
}

export function GroupLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
      {GRUPO_ORDER.map((id) => (
        <li key={id} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: GRUPOS[id].color }} />
          {GRUPOS[id].label}
        </li>
      ))}
    </ul>
  );
}

// ---------- Estados (dona + selector) ----------
export function EstadoPanelBody({
  data, selected, onToggle,
}: {
  data: DashboardData;
  selected: EstadoCode[];
  onToggle: (c: EstadoCode) => void;
}) {
  const sum = data.byEstado.reduce((a, b) => a + b.count, 0);
  if (sum === 0) return <EmptyState title="Sin reportes" hint="Prueba con otro rango o menos filtros." />;
  const filtering = selected.length > 0;
  const shown = data.byEstado.filter((d) => d.count > 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="relative mx-auto h-[190px] w-full max-w-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={shown}
              dataKey="count"
              nameKey="code"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={1.5}
              stroke="var(--surface)"
              strokeWidth={2}
              isAnimationActive={false}
              onClick={(d: any) => onToggle((d.code ?? d.payload?.code) as EstadoCode)}
              cursor="pointer"
            >
              {shown.map((d) => (
                <Cell key={d.code} fill={ESTADOS[d.code].color} fillOpacity={!filtering || selected.includes(d.code) ? 1 : 0.25} />
              ))}
            </Pie>
            <Tooltip
              content={(p: any) => {
                if (!p.active || !p.payload?.length) return null;
                const d = p.payload[0].payload as { code: EstadoCode; count: number };
                return (
                  <TipBox title={ESTADOS[d.code].label}>
                    <TipRow label="Reportes" value={fmtInt(d.count)} />
                    <TipRow label="Del total" value={fmtPct((d.count / sum) * 100)} />
                  </TipBox>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[32px] font-semibold leading-none tabular-nums">{fmtInt(sum)}</span>
          <span className="text-[12px] text-muted">reportes</span>
        </div>
      </div>

      <ul className="flex flex-col">
        {data.byEstado.map((d) => {
          const on = selected.includes(d.code);
          return (
            <li key={d.code}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(d.code)}
                className={clsx(
                  "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-surface-2",
                  filtering && !on && "opacity-50",
                  on && "bg-surface-2",
                )}
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: ESTADOS[d.code].color }} />
                <span className="min-w-0 flex-1 truncate" title={ESTADOS[d.code].label}>{ESTADOS[d.code].label}</span>
                <span className="tabular-nums text-muted">{fmtInt(d.count)}</span>
                <span className="w-12 text-right tabular-nums">{fmtDec((d.count / sum) * 100)} %</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- Eventos más frecuentes ----------
export function EventosChart({ data, onPick }: { data: DashboardData; onPick: (name: string) => void }) {
  if (!data.byEvento.length) return <EmptyState title="Sin eventos registrados" hint="Los reportes de este periodo no indican un evento." />;
  const total = data.byEvento.reduce((a, b) => a + b.count, 0);
  const h = Math.max(220, data.byEvento.length * 34 + 12);
  return (
    <div style={{ height: h }} role="img" aria-label="Eventos más frecuentes">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.byEvento} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }} barCategoryGap={6}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={150}
            tick={tick}
            tickLine={false}
            axisLine={false}
            tickFormatter={(s: string) => (s.length > 24 ? `${s.slice(0, 23)}…` : s)}
          />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            content={(p: any) => {
              if (!p.active || !p.payload?.length) return null;
              const d = p.payload[0].payload as DashboardData["byEvento"][number];
              return (
                <TipBox title={d.name}>
                  <TipRow label="Categoría" value={d.categoria} />
                  <TipRow label="Reportes" value={fmtInt(d.count)} />
                  <TipRow label="Entre los 8 primeros" value={fmtPct((d.count / total) * 100)} />
                  <p className="pt-1 text-[12px] text-muted">Clic para buscar este evento</p>
                </TipBox>
              );
            }}
          />
          <Bar dataKey="count" fill="var(--accent)" radius={[0, 3, 3, 0]} isAnimationActive={false} cursor="pointer" onClick={(d: any) => onPick(d.name ?? d.payload?.name)}>
            <LabelList dataKey="count" position="right" formatter={(v: any) => fmtInt(Number(v))} fill="var(--muted)" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- Tipo de vía ----------
export function TipoChart({ data }: { data: DashboardData }) {
  if (!data.byTipo.length) return <EmptyState title="Sin datos" />;
  return (
    <div className="flex flex-col gap-3">
      <GroupLegend />
      <div style={{ height: Math.max(180, data.byTipo.length * 46) }} role="img" aria-label="Reportes por tipo de vía">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.byTipo} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }} barCategoryGap={10}>
            <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="3 3" />
            <XAxis type="number" tick={tick} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmtInt(v)} />
            <YAxis type="category" dataKey="name" width={104} tick={tick} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ fill: "var(--surface-2)" }}
              content={(p: any) => {
                if (!p.active || !p.payload?.length) return null;
                const d = p.payload[0].payload as DashboardData["byTipo"][number];
                return (
                  <TipBox title={d.name}>
                    {GRUPO_ORDER.map((id) => (
                      <TipRow key={id} color={GRUPOS[id].color} label={GRUPOS[id].label} value={fmtInt(d[id])} />
                    ))}
                    <TipRow label="Total" value={fmtInt(d.total)} strong />
                    <TipRow label="% no transitable" value={fmtPct(d.total ? (d.noTransitable / d.total) * 100 : 0)} />
                  </TipBox>
                );
              }}
            />
            {GRUPO_ORDER.slice().reverse().map((id, i, arr) => (
              <Bar key={id} dataKey={id} stackId="t" fill={GRUPOS[id].color} fillOpacity={0.85} isAnimationActive={false} radius={i === arr.length - 1 ? [0, 3, 3, 0] : 0} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------- Tramos con más reportes ----------
export function TopTramos({ data, onPick }: { data: DashboardData; onPick: (name: string) => void }) {
  if (!data.topTramos.length) return <EmptyState title="Sin tramos" />;
  const max = data.topTramos[0].count;
  return (
    <ol className="grid gap-x-6 gap-y-1 md:grid-cols-2">
      {data.topTramos.map((t) => (
        <li key={t.name}>
          <button
            type="button"
            onClick={() => onPick(t.name)}
            title={`${t.name}\nClic para filtrar por este tramo`}
            className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded px-2 py-1.5 text-left hover:bg-surface-2"
          >
            <span className="truncate text-[13px]">{t.name}</span>
            <span className="text-[13px] tabular-nums text-muted">
              {fmtInt(t.count)} <span className="text-[12px]">· {fmtDec(t.pctNoTransitable)} % cerrado</span>
            </span>
            <span className="col-span-2 flex h-1.5 overflow-hidden rounded-full bg-surface-2 group-hover:bg-line" style={{ width: `${(t.count / max) * 100}%` }}>
              <span className="h-full" style={{ width: `${t.pctNoTransitable}%`, backgroundColor: GRUPOS.noTransitable.color }} />
              <span className="h-full flex-1" style={{ backgroundColor: "var(--accent)", opacity: 0.7 }} />
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
