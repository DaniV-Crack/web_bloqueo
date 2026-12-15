import { Dashboard } from "@/components/dashboard";
import { getMeta } from "@/lib/data/repository";

// Los datos se leen en el servidor; no se prerenderiza en el build.
export const dynamic = "force-dynamic";

export default async function Page() {
  const meta = await getMeta();
  return <Dashboard meta={meta} />;
}
