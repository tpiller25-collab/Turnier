import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Knopf für Zufallsergebnisse: nur lokal und in Vercel-Vorschauen, nie auf der echten Seite
    NEXT_PUBLIC_TESTHILFE:
      process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development" ? "1" : "",
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
