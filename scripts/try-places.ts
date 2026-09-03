/**
 * Valida a chave do Google e mostra o que o Places devolve, antes de
 * construir qualquer UI em cima.
 *
 *   npx tsx scripts/try-places.ts "pizzaria" "Aracaju"
 */
import "dotenv/config";
import { buscarNegocios } from "../lib/places";

async function main() {
  const [nicho, cidade] = process.argv.slice(2);

  if (!nicho || !cidade) {
    console.error('uso: npx tsx scripts/try-places.ts "<nicho>" "<cidade>"');
    process.exit(1);
  }

  const t0 = Date.now();
  const { negocios, apiCalls } = await buscarNegocios(nicho, cidade);
  const ms = Date.now() - t0;

  const comTelefone = negocios.filter((n) => n.telefone).length;
  const comSite = negocios.filter((n) => n.site).length;

  console.log(`\n"${nicho} em ${cidade}"`);
  console.log(`${negocios.length} negócios · ${apiCalls} chamadas · ${ms}ms`);
  console.log(`${comTelefone} com telefone · ${comSite} com site · ${negocios.length - comSite} SEM SITE\n`);

  for (const n of negocios) {
    const nota = n.rating ? `${n.rating}★ (${n.avaliacoes})` : "sem avaliações";
    console.log(`  ${n.nome}`);
    console.log(`    ${nota} · ${n.telefone ?? "sem telefone"} · ${n.site ?? "SEM SITE"}`);
  }

  console.log(
    `\nCusto: ${apiCalls} chamadas Text Search Enterprise ` +
      `(1.000/mês grátis, depois US$ ${((apiCalls * 35) / 1000).toFixed(3)})`,
  );
}

main();
