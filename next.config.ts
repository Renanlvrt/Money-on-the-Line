import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // A second dev server (port 5555, the browser-only simulator) needs its own build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // On the simulator server, "/" opens the simulator.
  async rewrites() {
    return process.env.SIM_HOME ? { beforeFiles: [{ source: "/", destination: "/sim" }, { source: "/score/:id", destination: "/report/:id", missing: [{ type: "query", key: "kind", value: "drill" }] }], afterFiles: [], fallback: [] } : [];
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
