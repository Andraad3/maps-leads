/**
 * Popula o banco com uma busca de exemplo para conferir as telas sem gastar
 * chamada do Google. As AUDITORIAS são reais — só a chamada ao Places é que
 * está substituída por esta lista.
 *
 *   npx tsx scripts/seed.ts          # cria
 *   npx tsx scripts/seed.ts --limpar # apaga tudo
 */
import "dotenv/config";
import { db } from "../lib/db";
import { auditarEmLote } from "../lib/audit";
import { aplicarAuditoria, pontuar } from "../lib/search";
import { resolverWhatsapp } from "../lib/whatsapp";

const NEGOCIOS = [
  { nome: "Padaria e Confeitaria São José", categoria: "Padaria", telefone: "(79) 99811-2233", e164: "+5579998112233", site: null, rating: 4.6, avaliacoes: 184 },
  { nome: "Restaurante Sabor da Terra", categoria: "Restaurante", telefone: "(79) 3211-4455", e164: "+557932114455", site: "http://127.0.0.1:8899/site-velho.html", rating: 4.4, avaliacoes: 92 },
  { nome: "Oficina do Carlão", categoria: "Oficina mecânica", telefone: "(79) 99744-1020", e164: "+5579997441020", site: "https://dominio-morto-xyz-987.com.br", rating: 4.8, avaliacoes: 61 },
  { nome: "Clínica Odontológica Sorriso", categoria: "Dentista", telefone: "(79) 3025-7788", e164: "+557930257788", site: "https://vercel.com", rating: 4.9, avaliacoes: 213 },
  { nome: "Salão Beleza Pura", categoria: "Salão de beleza", telefone: "(79) 99612-8080", e164: "+5579996128080", site: null, rating: 4.2, avaliacoes: 12 },
  { nome: "Auto Peças Central", categoria: "Loja de autopeças", telefone: null, e164: null, site: null, rating: null, avaliacoes: 2 },
  { nome: "Pizzaria Forno a Lenha", categoria: "Pizzaria", telefone: "(79) 99333-1717", e164: "+5579993331717", site: "https://expired.badssl.com", rating: 4.5, avaliacoes: 340 },
  { nome: "Mercadinho do Bairro", categoria: "Mercearia", telefone: "(79) 3241-0099", e164: "+557932410099", site: null, rating: 4.0, avaliacoes: 28 },
];

async function limpar() {
  await db.message.deleteMany();
  await db.searchHit.deleteMany();
  await db.lead.deleteMany();
  await db.search.deleteMany();
  console.log("banco limpo");
}

async function main() {
  if (process.argv.includes("--limpar")) {
    await limpar();
    return;
  }

  const busca = await db.search.create({
    data: {
      nicho: "comércio local",
      cidade: "Aracaju, SE (exemplo)",
      query: "comércio local em Aracaju",
      status: "auditando",
      apiCalls: 3,
    },
  });

  for (const [i, n] of NEGOCIOS.entries()) {
    const wa = resolverWhatsapp(n.e164, null);
    const lead = await db.lead.create({
      data: {
        placeId: `seed-${i}-${Date.now()}`,
        nome: n.nome,
        categoria: n.categoria,
        endereco: "Aracaju, SE",
        telefone: n.telefone,
        telefoneE164: n.e164,
        site: n.site,
        rating: n.rating,
        avaliacoes: n.avaliacoes,
        businessStatus: "OPERATIONAL",
        mapsUrl: "https://maps.google.com",
        whatsappUrl: wa.url,
        whatsappConfirmado: wa.confirmado,
      },
    });
    await db.searchHit.create({
      data: { searchId: busca.id, leadId: lead.id },
    });
    if (!lead.site) await pontuar(lead.id);
  }

  const hits = await db.searchHit.findMany({
    where: { searchId: busca.id },
    include: { lead: true },
  });
  const comSite = hits.map((h) => h.lead).filter((l) => l.site);

  console.log(`auditando ${comSite.length} sites de verdade…`);
  await auditarEmLote(
    comSite,
    (l) => l.site!,
    async (l, a) => {
      await aplicarAuditoria(l.id, a);
      console.log(`  ${l.nome}: ${a.alcancavel ? "no ar" : a.erro}`);
    },
  );

  await db.search.update({
    where: { id: busca.id },
    data: { status: "pronto" },
  });

  console.log(`\npronto: http://localhost:3000/busca/${busca.id}`);
}

main();
