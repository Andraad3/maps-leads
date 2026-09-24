import type { LeadView } from "./serialize";

export type GanchoMensagem = {
  tipo:
    | "sem-site"
    | "site-indisponivel"
    | "site-parqueado"
    | "sem-viewport"
    | "sem-https"
    | "lento";
  fato: string;
  oportunidade: string;
};

type AmbienteAbordagem = Partial<
  Record<
    | "ABORDAGEM_NOME"
    | "ABORDAGEM_CIDADE"
    | "ABORDAGEM_SERVICO"
    | "ABORDAGEM_PORTFOLIO_URL",
    string | undefined
  >
>;

function valorPreenchido(valor: string | undefined) {
  const limpo = valor?.trim();
  return limpo || undefined;
}

/**
 * Escolhe um único fato verificável para a abordagem. A ordem prioriza o que
 * é mais fácil de explicar para o dono do negócio e evita transformar sinais
 * de qualificação (avaliações, redes sociais) em defeitos inventados.
 */
export function selecionarGancho(lead: LeadView): GanchoMensagem | null {
  if (!lead.site) {
    return {
      tipo: "sem-site",
      fato: "Não foi encontrado um site próprio para o negócio.",
      oportunidade:
        "Apresentar serviços e facilitar o contato de quem encontra o negócio no Google.",
    };
  }

  const auditoria = lead.audit;
  if (!auditoria) return null;

  if (auditoria.parqueado) {
    return {
      tipo: "site-parqueado",
      fato: "O endereço do site abre uma página vazia, em construção ou parqueada.",
      oportunidade: "Colocar uma página útil e profissional no endereço que já existe.",
    };
  }

  if (!auditoria.alcancavel) {
    return {
      tipo: "site-indisponivel",
      fato: `O site não abriu durante a verificação${auditoria.erro ? ` (${auditoria.erro})` : ""}.`,
      oportunidade: "Ajudar a deixar o site acessível novamente.",
    };
  }

  if (!auditoria.temViewport) {
    return {
      tipo: "sem-viewport",
      fato: "O site não está adaptado corretamente para telas de celular.",
      oportunidade: "Facilitar a navegação de quem acessa pelo celular.",
    };
  }

  if (!auditoria.https) {
    return {
      tipo: "sem-https",
      fato: "O site abre sem a conexão segura HTTPS.",
      oportunidade: "Evitar o aviso de site não seguro para visitantes.",
    };
  }

  if (auditoria.lento) {
    const tempo = auditoria.totalMs
      ? `; a verificação levou ${(auditoria.totalMs / 1000).toFixed(1)} segundos`
      : "";
    return {
      tipo: "lento",
      fato: `O site demorou para carregar${tempo}.`,
      oportunidade: "Tornar o acesso mais rápido para potenciais clientes.",
    };
  }

  return null;
}

export function montarContextoMensagem(
  lead: LeadView,
  ambiente?: AmbienteAbordagem,
) {
  const env = ambiente ?? process.env;
  const remetente = {
    nome: valorPreenchido(env.ABORDAGEM_NOME),
    cidade: valorPreenchido(env.ABORDAGEM_CIDADE),
    servico: valorPreenchido(env.ABORDAGEM_SERVICO),
    portfolio_disponivel_em: valorPreenchido(
      env.ABORDAGEM_PORTFOLIO_URL,
    ),
  };

  return {
    remetente: Object.fromEntries(
      Object.entries(remetente).filter(([, valor]) => valor !== undefined),
    ),
    negocio: {
      nome: lead.nome,
      categoria: lead.categoria,
      localizacao_no_google: lead.endereco,
      avaliacao_google:
        lead.rating !== null && lead.avaliacoes !== null
          ? {
              nota: lead.rating,
              quantidade: lead.avaliacoes,
              elogio_comprovavel:
                lead.rating >= 4 && lead.avaliacoes >= 20
                  ? `O negócio tem nota ${lead.rating.toFixed(1)} com ${lead.avaliacoes} avaliações no Google.`
                  : null,
            }
          : null,
      gancho: selecionarGancho(lead),
    },
  };
}
