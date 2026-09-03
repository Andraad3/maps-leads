/**
 * Verifica a regra que sustenta o CRM: o mesmo negócio reaparecendo numa
 * segunda busca não é re-auditado e não perde o status que você marcou.
 *
 *   npx tsx scripts/try-reuso.ts
 */
import "dotenv/config";
import { db } from "../lib/db";
import { salvarLead, auditarBusca } from "../lib/search";
import type { Negocio } from "../lib/places";

const NEGOCIO: Negocio = {
  placeId: "teste-reuso-fixo",
  nome: "Bar do Teste",
  endereco: "Aracaju, SE",
  categoria: "Bar",
  telefone: "(79) 99123-4567",
  telefoneE164: "+5579991234567",
  site: "https://vercel.com",
  rating: 4.3,
  avaliacoes: 55,
  businessStatus: "OPERATIONAL",
  mapsUrl: null,
  lat: null,
  lng: null,
};

async function main() {
  await db.searchHit.deleteMany({ where: { lead: { placeId: NEGOCIO.placeId } } });
  await db.lead.deleteMany({ where: { placeId: NEGOCIO.placeId } });

  const b1 = await db.search.create({
    data: { nicho: "bar", cidade: "Aracaju", query: "bar em Aracaju", status: "auditando" },
  });
  await salvarLead(b1.id, NEGOCIO);
  await auditarBusca(b1.id);

  const depoisDa1 = await db.lead.findUniqueOrThrow({ where: { placeId: NEGOCIO.placeId } });
  console.log(`busca 1 → score ${depoisDa1.score}, auditado ${depoisDa1.auditedAt?.toISOString()}`);

  // Você marca o lead e escreve uma nota.
  await db.lead.update({
    where: { id: depoisDa1.id },
    data: { status: "contactado", notas: "liguei terça, pediu pra chamar no zap" },
  });

  // O mesmo negócio aparece numa segunda busca.
  const b2 = await db.search.create({
    data: { nicho: "boteco", cidade: "Aracaju", query: "boteco em Aracaju", status: "auditando" },
  });
  await salvarLead(b2.id, NEGOCIO);
  await auditarBusca(b2.id);

  const depoisDa2 = await db.lead.findUniqueOrThrow({ where: { placeId: NEGOCIO.placeId } });

  const reauditou =
    depoisDa1.auditedAt?.getTime() !== depoisDa2.auditedAt?.getTime();
  const hits = await db.searchHit.count({ where: { leadId: depoisDa2.id } });

  console.log(`busca 2 → score ${depoisDa2.score}, auditado ${depoisDa2.auditedAt?.toISOString()}`);
  console.log("");
  console.log(`re-auditou?           ${reauditou ? "SIM (errado)" : "não ✓"}`);
  console.log(`status preservado?    ${depoisDa2.status === "contactado" ? "sim ✓" : `NÃO — virou "${depoisDa2.status}"`}`);
  console.log(`notas preservadas?    ${depoisDa2.notas ? "sim ✓" : "NÃO"}`);
  console.log(`ligado às 2 buscas?   ${hits === 2 ? "sim ✓" : `NÃO (${hits})`}`);

  // limpeza
  await db.searchHit.deleteMany({ where: { leadId: depoisDa2.id } });
  await db.lead.delete({ where: { id: depoisDa2.id } });
  await db.search.deleteMany({ where: { id: { in: [b1.id, b2.id] } } });
}

main();
