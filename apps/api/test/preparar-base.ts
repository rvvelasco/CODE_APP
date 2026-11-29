import { execSync } from "node:child_process";

// Aplica las migraciones pendientes a la base de pruebas (no borra nada; cada
// prueba vacía las tablas por su cuenta con limpiarBase()).
export default function prepararBase() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://app:app@localhost:5432/fidelizacion_test";
  execSync("npx prisma migrate deploy", {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: url },
  });
}
