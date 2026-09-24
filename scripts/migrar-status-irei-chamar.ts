/**
 * Leads marcados como "contactado" antes da introdução do estágio
 * "irei chamar" na prática nunca foram contactados de verdade — a intenção
 * era só "vou chamar". Reclassifica esses leads uma vez.
 *
 *   npx tsx scripts/migrar-status-irei-chamar.ts
 */
import "dotenv/config";
import { db } from "../lib/db";

async function main() {
  const { count } = await db.lead.updateMany({
    where: { status: "contactado" },
    data: { status: "irei chamar" },
  });
  console.log(`${count} lead(s) movidos de "contactado" para "irei chamar"`);
}

main().finally(() => db.$disconnect());
