/**
 * Roda a auditoria contra URLs reais para calibrar os sinais.
 *
 *   npx tsx scripts/try-audit.ts https://site-um.com https://site-dois.com
 */
import { auditarSite } from "../lib/audit";

async function main() {
  const urls = process.argv.slice(2);
  if (urls.length === 0) {
    console.error("uso: npx tsx scripts/try-audit.ts <url> [url...]");
    process.exit(1);
  }

  for (const url of urls) {
    const a = await auditarSite(url);
    const sinais = [
      a.alcancavel ? "no ar" : `FORA DO AR (${a.erro})`,
      a.https ? "https" : "SEM HTTPS",
      a.temViewport ? "viewport" : "SEM VIEWPORT",
      a.parqueado ? "PARQUEADO" : null,
      a.lento ? "LENTO" : "rápido",
    ].filter(Boolean);

    console.log(`\n${url}`);
    console.log(`  ${sinais.join(" · ")}`);
    console.log(`  ttfb ${a.ttfbMs}ms · total ${a.totalMs}ms · ${a.htmlBytes ? Math.round(a.htmlBytes / 1024) : "?"}kb`);
    console.log(`  título: ${a.titulo ?? "-"}`);
    console.log(`  ig: ${a.instagram ?? "-"} · fb: ${a.facebook ?? "-"} · email: ${a.email ?? "-"} · wa: ${a.whatsappDoSite}`);
  }
}

main();
