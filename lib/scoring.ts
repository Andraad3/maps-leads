import type { Auditoria } from "./audit";

/**
 * Pesos do score. Ajuste aqui — é o único lugar que decide a ordem da lista.
 *
 * O score cruza dois eixos: NECESSIDADE (o quanto a presença digital está
 * ruim) e QUALIFICAÇÃO (se vale a pena abordar). Um negócio sem site que
 * ninguém frequenta não é uma oportunidade; um negócio movimentado com site
 * quebrado é.
 */
export const WEIGHTS = {
  semSite: 40,
  siteForaDoAr: 35,
  siteParqueado: 35,
  semHttps: 15,
  semViewport: 15,
  lento: 10,
  semRedeSocial: 5,

  movimentoForte: 15, // rating >= 4,0 e >= 20 avaliações
  movimentoFraco: 7, // >= 5 avaliações

  /** Sem nenhum canal de contato, o lead não é acionável. */
  tetoSemContato: 40,
} as const;

export const LIMIARES = {
  ratingBom: 4.0,
  avaliacoesMuitas: 20,
  avaliacoesAlgumas: 5,
} as const;

export type Motivo = {
  sinal: string;
  pontos: number;
  texto: string;
};

export type Resultado = {
  score: number;
  motivos: Motivo[];
};

export type EntradaScore = {
  site: string | null;
  telefone: string | null;
  email: string | null;
  instagram: string | null;
  rating: number | null;
  avaliacoes: number | null;
  businessStatus: string | null;
  auditoria: Auditoria | null;
};

export function calcularScore(e: EntradaScore): Resultado {
  const motivos: Motivo[] = [];

  // Fechado permanente ou temporário não é lead, é ruído.
  if (e.businessStatus && e.businessStatus !== "OPERATIONAL") {
    return {
      score: 0,
      motivos: [
        {
          sinal: "fechado",
          pontos: 0,
          texto:
            e.businessStatus === "CLOSED_PERMANENTLY"
              ? "Fechado permanentemente segundo o Google"
              : "Fechado temporariamente segundo o Google",
        },
      ],
    };
  }

  const add = (sinal: string, pontos: number, texto: string) =>
    motivos.push({ sinal, pontos, texto });

  // --- Necessidade ---
  const a = e.auditoria;

  if (!e.site) {
    add("sem-site", WEIGHTS.semSite, "Não tem site nenhum");
  } else if (!a) {
    // Ainda não auditado — o score sai parcial e a UI mostra isso.
  } else if (a.parqueado) {
    add(
      "site-parqueado",
      WEIGHTS.siteParqueado,
      "O site é uma página vazia, em construção ou domínio parqueado",
    );
  } else if (!a.alcancavel) {
    add(
      "site-fora-do-ar",
      WEIGHTS.siteForaDoAr,
      `O site não carrega: ${a.erro ?? "não respondeu"}`,
    );
  } else {
    if (!a.https) {
      add(
        "sem-https",
        WEIGHTS.semHttps,
        "Sem HTTPS — o navegador mostra 'Não seguro' para quem visita",
      );
    }
    if (!a.temViewport) {
      add(
        "sem-viewport",
        WEIGHTS.semViewport,
        "Não é adaptado para celular (sem meta viewport)",
      );
    }
    if (a.lento) {
      const s = a.totalMs ? `${(a.totalMs / 1000).toFixed(1)}s` : "muito tempo";
      add("lento", WEIGHTS.lento, `Site lento: leva ${s} para carregar`);
    }
  }

  const temRedeSocial = Boolean(e.instagram || a?.instagram || a?.facebook);
  if (!temRedeSocial) {
    add(
      "sem-rede-social",
      WEIGHTS.semRedeSocial,
      "Nenhum Instagram ou Facebook encontrado",
    );
  }

  // --- Qualificação ---
  const av = e.avaliacoes ?? 0;
  if (e.rating !== null && e.rating >= LIMIARES.ratingBom && av >= LIMIARES.avaliacoesMuitas) {
    add(
      "movimento-forte",
      WEIGHTS.movimentoForte,
      `Negócio movimentado e bem avaliado (${e.rating.toFixed(1)}★, ${av} avaliações)`,
    );
  } else if (av >= LIMIARES.avaliacoesAlgumas) {
    add("movimento-fraco", WEIGHTS.movimentoFraco, `${av} avaliações no Google`);
  }

  let score = motivos.reduce((soma, m) => soma + m.pontos, 0);

  // --- Ajuste: sem canal de contato, não é acionável ---
  const temContato = Boolean(e.telefone || e.email || a?.email || temRedeSocial);
  if (!temContato && score > WEIGHTS.tetoSemContato) {
    score = WEIGHTS.tetoSemContato;
    add(
      "sem-contato",
      0,
      `Score limitado a ${WEIGHTS.tetoSemContato}: nenhum telefone, e-mail ou rede social para abordar`,
    );
  }

  return { score: Math.max(0, Math.min(100, score)), motivos };
}

/** Uma linha de resumo para a tabela. */
export function resumirMotivos(motivos: Motivo[], max = 3): string {
  return motivos
    .filter((m) => m.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, max)
    .map((m) => m.texto)
    .join(" · ");
}
