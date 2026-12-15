const nf = new Intl.NumberFormat("es", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("es", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export const fmtInt = (n: number) => nf.format(n);
export const fmtDec = (n: number) => nf1.format(n);
export const fmtPct = (n: number) => `${nf1.format(n)} %`;

const dateFmt = new Intl.DateTimeFormat("es", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const dateTimeFmt = new Intl.DateTimeFormat("es", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC",
});
const monthFmt = new Intl.DateTimeFormat("es", { month: "short", year: "2-digit", timeZone: "UTC" });
const dayShortFmt = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", timeZone: "UTC" });

export const fmtDate = (ts: number) => dateFmt.format(ts);
export const fmtDateTime = (ts: number) => dateTimeFmt.format(ts);

/** Formatea el inicio de un intervalo (YYYY-MM-DD) según la granularidad. */
export function fmtBucket(t: string, g: "day" | "week" | "month", long = false) {
  const ts = Date.parse(`${t}T00:00:00Z`);
  if (g === "month") return long ? new Intl.DateTimeFormat("es", { month: "long", year: "numeric", timeZone: "UTC" }).format(ts) : monthFmt.format(ts);
  if (g === "week") return long ? `Semana del ${dateFmt.format(ts)}` : dayShortFmt.format(ts);
  return long ? dateFmt.format(ts) : dayShortFmt.format(ts);
}

export const fmtDay = (d: string) => dateFmt.format(Date.parse(`${d}T00:00:00Z`));
