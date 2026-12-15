# Estado de las carreteras de Bolivia · Dashboard

Dashboard interactivo (Next.js 16 · App Router · Tailwind CSS 4) construido sobre el CSV de reportes de
transitabilidad incluido en `data/transitabilidad.csv` (41 715 reportes, 2020–2026).

## Puesta en marcha

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # producción
```

Requiere Node 20+. El mapa base se descarga desde CARTO/OpenStreetMap, así que necesita internet en el navegador.

## Librerías

| Librería | Para qué |
| --- | --- |
| `tailwindcss` 4 + `@tailwindcss/postcss` | Estilos y modo claro/oscuro con variables CSS |
| `recharts` | Gráficos de áreas, barras y dona, con tooltips personalizados |
| `leaflet` + `react-leaflet` | Mapa con marcadores y zonas (capas en canvas, fluido con cientos de puntos) |
| `lucide-react` | Iconos |
| `swr` | Carga de datos con caché, estados de carga y reintentos |
| `next-themes` | Tema claro/oscuro/sistema sin parpadeo |
| `csv-parse` | Lectura del CSV en el servidor |
| `@fontsource/*` | Tipografías (Barlow Condensed e IBM Plex Sans) autoalojadas |

## Qué incluye

El tablero se divide en pestañas para no saturar: **Resumen** (mapa + estados), **Tendencias** (líneas), **Análisis** (eventos, tipo de vía, tramos) y **Datos** (tabla). Los KPIs y los filtros globales siempre están visibles; los filtros secundarios (estado, vía, evento) están en «Más filtros».

- **KPIs** con variación frente al periodo anterior de igual duración (±% en conteos, ±pp en porcentajes) y mini-gráfico de tendencia.
- **Gráficos**: evolución temporal (día/semana/mes automático según el rango), estados (dona que además filtra),
  eventos más frecuentes, tipo de vía y tramos con más reportes. Los de eventos y tramos filtran al hacer clic.
- **Tendencias (líneas)**: indicador (reportes, % no transitable, % sin alternativa, tramos), desglose (nivel, estado,
  categoría de evento, tipo de vía), intervalo, comparación con el periodo anterior, suavizado, zoom con selector de rango,
  leyenda que oculta series, resumen (máx./mín./promedio/último) y vista «Comparar años» para ver estacionalidad.
  Endpoint: `/api/trends`.
- **Mapa**: marcadores (tamaño = nº de reportes; color = estado más frecuente o más grave) o zonas de ~55 km
  (color = % no transitable). Popup con desglose y botón «Filtrar por este tramo».
- **Filtros globales**: rango de fechas + atajos, estados, tipo de vía, categoría de evento y búsqueda libre.
- **Tabla** con orden por columna, paginación (10–100 filas) y botón «ver en el mapa» por fila.
- Responsive (los filtros se pliegan en móvil) y accesible (foco visible, `aria-pressed`, `aria-sort`).

## Estructura

```
app/
  page.tsx                  Carga los metadatos en el servidor y pinta <Dashboard />
  api/dashboard/route.ts    KPIs, series, mapa y rankings para unos filtros
  api/records/route.ts      Tabla paginada y ordenada
components/                 UI (filtros, KPIs, gráficos, mapa, tabla)
lib/
  types.ts                  Contrato de datos compartido (cliente ↔ API)
  constants.ts              Estados, colores y grupos de severidad
  filters.ts                Filtros ⇄ query string
  data/
    source.ts               ① Lectura y normalización del CSV  ← se reemplaza
    engine.ts               ② Filtros y agregaciones en memoria ← o se reemplaza
    repository.ts           ③ Única puerta de entrada de datos para las rutas /api
data/transitabilidad.csv    Datos de ejemplo
```

## Cómo se interpretan los datos

- La fecha de cada reporte es `fecha_reporte`.
- «No transitable» = estados `d` (tráfico cerrado) y `e` (conflictos sociales).
- «Sin alternativa de paso» = `alternativa_de_circulación_o_desvios` igual a «no se tiene alternativa de circulación».
- Tipo de vía, restricción y clima se normalizan (el CSV mezcla «asfaltada» y «carretera asfaltada», etc.) y los
  eventos se agrupan en categorías; ver `lib/data/normalize.ts`.
- Las coordenadas fuera de Bolivia (232 filas, p. ej. `0,0`) no se dibujan en el mapa, pero sí cuentan en el resto de métricas.
- Rango inicial: los últimos 12 meses con datos del archivo (no la fecha de hoy).

## Conectar datos reales

El resto de la app solo depende de **`lib/types.ts`** y de las **tres funciones de `lib/data/repository.ts`**:
`getMeta()`, `getDashboard(filters)` y `getRecordsPage(filters, opts)`. Tienes tres caminos:

### A) Otro CSV con las mismas columnas
Reemplaza `data/transitabilidad.csv` (o apunta `DATA_CSV_PATH` en `.env.local`). Si los nombres de columnas
cambian, solo ajusta el mapeo dentro de `loadRecords()` en `lib/data/source.ts`.

### B) Una base de datos o API, cargando los registros en memoria (hasta ~1 M de filas)
Sustituye `loadRecords()` en `lib/data/source.ts` por tu consulta y devuelve objetos `RoadRecord`
(ver `lib/data/model.ts`). El motor y la UI no cambian:

```ts
async function loadRecords(): Promise<RoadRecord[]> {
  const rows = await db.query("SELECT * FROM reportes");      // Prisma, Drizzle, pg, fetch…
  return rows.map(toRoadRecord);                              // normaliza igual que hoy
}
```
Para datos que cambian, añade caducidad a la caché (`getDataset()`), por ejemplo recargando cada 5 minutos.

### C) Delegar los filtros y agregaciones a la base de datos o a tu API (volúmenes grandes)
Reimplementa `lib/data/repository.ts` manteniendo las firmas:

```ts
export async function getDashboard(f: Filters): Promise<DashboardData> {
  const res = await fetch(`${process.env.DATA_API_URL}/dashboard?${filtersToParams(f)}`, {
    headers: { Authorization: `Bearer ${process.env.DATA_API_TOKEN}` },
    next: { revalidate: 60 },
  });
  if (!res.ok) throw new Error("API no disponible");
  return res.json();            // debe cumplir DashboardData (lib/types.ts)
}
```

O con SQL, cada bloque de `DashboardData` es un `GROUP BY`:

```sql
-- Serie temporal (por mes)
SELECT date_trunc('month', fecha_reporte) AS t,
       count(*) FILTER (WHERE estado IN ('b','c'))       AS transitable,
       count(*) FILTER (WHERE estado IN ('g','h','i'))   AS restringido,
       count(*) FILTER (WHERE estado IN ('d','e'))       AS "noTransitable",
       count(*)                                          AS total
FROM reportes
WHERE fecha_reporte BETWEEN $1 AND $2 AND ($3::text IS NULL OR tipo = $3)
GROUP BY 1 ORDER BY 1;
```

Los mismos filtros (fechas, estados, tipo, categoría y búsqueda) viajan como query string; ver
`filtersToParams` / `parseFilters` en `lib/filters.ts`.

## Notas

- Producción en Vercel: `next.config.ts` incluye `data/` en el despliegue. Si pasas a una API/BD, elimina ese bloque.
- **Mapa base.** CARTO ahora exige una clave gratuita; sin ella los mosaicos muestran «API key required». Por defecto la app
  usa OpenStreetMap estándar, que no necesita clave (apto para uso moderado; en producción con mucho tráfico usa un proveedor).
  Para un estilo más limpio, crea `.env.local` con `NEXT_PUBLIC_CARTO_KEY=tu_clave` (gratis en https://carto.com/basemaps/apikey),
  o con `NEXT_PUBLIC_TILE_URL` para MapTiler, Stadia, etc. Reinicia el servidor tras cambiarlo (las variables se fijan al compilar).
