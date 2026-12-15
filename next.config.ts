import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Garantiza que el CSV viaje con el despliegue (Vercel, Docker standalone, etc.).
  // Si cambias a una API o base de datos, puedes eliminar esta línea.
  outputFileTracingIncludes: {
    "/**/*": ["./data/**/*"],
  },
};

export default nextConfig;
