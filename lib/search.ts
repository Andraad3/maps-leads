import { db } from "./db";
import { buscarNegocios, PlacesError, type Negocio } from "./places";
import { auditarEmLote, type Auditoria } from "./audit";
import { calcularScore } from "./scoring";
import { resolverWhatsapp } from "./whatsapp";

/** Auditoria mais velha que isso é refeita; mais nova é reaproveitada. */
const VALIDADE_AUDITORIA_DIAS = 30;

/**
 * Fase 1: busca no Places e grava os leads. Rápida (~2s) — a UI já mostra a
 * lista enquanto a fase 2 roda. A auditoria NÃO acontece aqui.
 */
export async function criarBusca(nicho: string, cidade: string) {
  const query = `${nicho} em ${cidade}`;
  const busca = await db.search.create({
    data: { nicho, cidade, query, status: "buscando" },
  });

  try {
    const { negocios, apiCalls } = await buscarNegocios(nicho, cidade);

    for (const n of negocios) {
      await salvarLead(busca.id, n);
    }

    await db.search.update({
      where: { id: busca.id },
      data: { status: "auditando", apiCalls },
    });

    return { id: busca.id, total: negocios.length };
  } catch (e) {
    const erro =
      e instanceof PlacesError ? e.message : e instanceof Error ? e.message : String(e);
    await db.search.update({
      where: { id: busca.id },
      data: { status: "erro", erro },
    });
    throw e;
  }
}

export async function salvarLead(searchId: string, n: Negocio) {
  const wa = resolverWhatsapp(n.telefoneE164, null);

  // Dados do Places sempre atualizam; o que é seu (status, notas) nunca.
  const doPlaces = {
    nome: n.nome,
    endereco: n.endereco,
    categoria: n.categoria,
    telefone: n.telefone,
    telefoneE164: n.telefoneE164,
    site: n.site,
    rating: n.rating,
    avaliacoes: n.avaliacoes,
    mapsUrl: n.mapsUrl,
    lat: n.lat,
    lng: n.lng,
    businessStatus: n.businessStatus,
  };

  const existente = await db.lead.findUnique({ where: { placeId: n.placeId } });

  const lead = existente
    ? await db.lead.update({
        where: { placeId: n.placeId },
        data: {
          ...doPlaces,
          // Só sobrescreve o WhatsApp se ainda não foi confirmado pelo site.
          ...(existente.whatsappConfirmado
            ? {}
            : { whatsappUrl: wa.url, whatsappConfirmado: false }),
        },
      })
    : await db.lead.create({
        data: {
          placeId: n.placeId,
          ...doPlaces,
          whatsappUrl: wa.url,
          whatsappConfirmado: wa.confirmado,
        },
      });

  await db.searchHit.upsert({
    where: { searchId_leadId: { searchId, leadId: lead.id } },
    create: { searchId, leadId: lead.id },
    update: {},
  });

  // Lead sem site pode ser pontuado agora: não há o que auditar.
  if (!lead.site) await pontuar(lead.id);

  return lead;
}

/**
 * Fase 2: audita os sites em paralelo e pontua. Roda em background, sem
 * ninguém esperando — a UI acompanha por polling em GET /api/search/[id].
 */
export async function auditarBusca(searchId: string) {
  try {
    const hits = await db.searchHit.findMany({
      where: { searchId },
      include: { lead: true },
    });

    const corte = new Date(Date.now() - VALIDADE_AUDITORIA_DIAS * 864e5);
    const pendentes = hits
      .map((h) => h.lead)
      .filter(
        (l) =>
          l.site &&
          (!l.auditedAt || l.auditedAt < corte || l.score === null),
      );

    await auditarEmLote(
      pendentes,
      (l) => l.site!,
      async (l, auditoria) => {
        await aplicarAuditoria(l.id, auditoria);
      },
    );

    // Leads reaproveitados de outra busca já têm auditoria válida, mas podem
    // nunca ter sido pontuados com os pesos atuais.
    for (const h of hits) {
      if (h.lead.score === null) await pontuar(h.leadId);
    }

    await db.search.update({
      where: { id: searchId },
      data: { status: "pronto" },
    });
  } catch (e) {
    await db.search.update({
      where: { id: searchId },
      data: {
        status: "erro",
        erro: e instanceof Error ? e.message : String(e),
      },
    });
  }
}

export async function aplicarAuditoria(leadId: string, auditoria: Auditoria) {
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) return;

  const wa = resolverWhatsapp(lead.telefoneE164, auditoria.whatsappDoSite);

  await db.lead.update({
    where: { id: leadId },
    data: {
      audit: JSON.stringify(auditoria),
      auditedAt: new Date(),
      instagram: auditoria.instagram ?? lead.instagram,
      facebook: auditoria.facebook ?? lead.facebook,
      email: auditoria.email ?? lead.email,
      ...(wa.url ? { whatsappUrl: wa.url, whatsappConfirmado: wa.confirmado } : {}),
    },
  });

  await pontuar(leadId);
}

/** Recalcula o score a partir do que está gravado. */
export async function pontuar(leadId: string) {
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) return;

  const auditoria = lead.audit ? (JSON.parse(lead.audit) as Auditoria) : null;

  const { score, motivos } = calcularScore({
    site: lead.site,
    telefone: lead.telefone,
    email: lead.email,
    instagram: lead.instagram,
    rating: lead.rating,
    avaliacoes: lead.avaliacoes,
    businessStatus: lead.businessStatus,
    auditoria,
  });

  await db.lead.update({
    where: { id: leadId },
    data: { score, scoreMotivos: JSON.stringify(motivos) },
  });
}
