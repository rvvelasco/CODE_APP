import { defineConfig } from "tsup";

// Un solo bundle por punto de entrada; incluye @app/shared (es TypeScript sin
// compilar dentro del monorepo) y deja afuera los paquetes de node_modules.
export default defineConfig({
  entry: { server: "src/server.ts", "jobs/diario": "src/jobs/diario.ts" },
  format: ["esm"],
  platform: "node",
  target: "node22",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  noExternal: ["@app/shared"],
});
