// Tareas diarias. En Railway: un servicio "cron" con el mismo repo, comando
// `npm run job:diario -w @app/api` y horario `0 6 * * *` (06:00 UTC).
import { prisma } from "../lib/prisma";
import { vencerCanjes } from "../servicios/canjes";
import { vencerLotes } from "../servicios/puntos";

async function main() {
  const puntos = await vencerLotes();
  const canjes = await vencerCanjes();
  console.log(`[job diario] puntos vencidos: ${puntos} · canjes vencidos: ${canjes}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
