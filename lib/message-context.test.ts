import assert from "node:assert/strict";
import test from "node:test";
import type { Auditoria } from "./audit";
import type { LeadView } from "./serialize";
import { montarContextoMensagem, selecionarGancho } from "./message-context";

const auditoriaBase: Auditoria = {
  url: "https://exemplo.com",
  urlFinal: "https://exemplo.com/",
  alcancavel: true,
  status: 200,
  erro: null,
  https: true,
  redirecionaParaHttps: true,
  temViewport: true,
  parqueado: false,
  ttfbMs: 100,
  totalMs: 300,
  htmlBytes: 1000,
  lento: false,
  htmlPesado: false,
  titulo: "Exemplo",
  instagram: null,
  facebook: null,
  email: null,
  whatsappDoSite: null,
  temFormulario: false,
  checadoEm: "2026-09-21T00:00:00.000Z",
};

function lead(parcial: Partial<LeadView> = {}): LeadView {
  return {
    id: "lead-1",
    placeId: "place-1",
    nome: "Negócio Exemplo",
    endereco: "Fortaleza, CE",
    categoria: "Restaurante",
    telefone: null,
    telefoneE164: null,
    whatsappUrl: null,
    whatsappConfirmado: false,
    site: "https://exemplo.com",
    instagram: null,
    facebook: null,
    email: null,
    rating: 4.7,
    avaliacoes: 42,
    mapsUrl: null,
    lat: null,
    lng: null,
    businessStatus: "OPERATIONAL",
    score: 0,
    scoreMotivos: [],
    audit: auditoriaBase,
    auditedAt: null,
    status: "NOVO",
    notas: null,
    createdAt: new Date("2026-09-21T00:00:00.000Z"),
    updatedAt: new Date("2026-09-21T00:00:00.000Z"),
    ...parcial,
  };
}

test("usa abordagem neutra quando não há problema verificado", () => {
  assert.equal(selecionarGancho(lead()), null);
  assert.equal(selecionarGancho(lead({ audit: null })), null);
});

test("prioriza um único gancho verificável e o descreve sem jargão", () => {
  assert.equal(selecionarGancho(lead({ site: null }))?.tipo, "sem-site");

  const gancho = selecionarGancho(
    lead({
      audit: {
        ...auditoriaBase,
        temViewport: false,
        https: false,
        lento: true,
      },
    }),
  );

  assert.equal(gancho?.tipo, "sem-viewport");
  assert.match(gancho?.fato ?? "", /celular/);
  assert.doesNotMatch(gancho?.fato ?? "", /viewport/i);
});

test("usa indisponibilidade antes de sinais derivados da página", () => {
  const gancho = selecionarGancho(
    lead({
      audit: {
        ...auditoriaBase,
        alcancavel: false,
        erro: "Não respondeu (timeout)",
        temViewport: false,
        https: false,
      },
    }),
  );

  assert.equal(gancho?.tipo, "site-indisponivel");
  assert.match(gancho?.fato ?? "", /não abriu/i);
});

test("inclui apenas dados preenchidos do remetente", () => {
  const contexto = montarContextoMensagem(lead(), {
    ABORDAGEM_NOME: "  João  ",
    ABORDAGEM_CIDADE: " ",
    ABORDAGEM_SERVICO: undefined,
    ABORDAGEM_PORTFOLIO_URL: "https://portfolio.exemplo",
  });

  assert.deepEqual(contexto.remetente, {
    nome: "João",
    portfolio_disponivel_em: "https://portfolio.exemplo",
  });
  assert.equal(
    contexto.negocio.avaliacao_google?.elogio_comprovavel,
    "O negócio tem nota 4.7 com 42 avaliações no Google.",
  );
});

test("não autoriza elogio quando a avaliação não sustenta a afirmação", () => {
  const contexto = montarContextoMensagem(
    lead({ rating: 3.9, avaliacoes: 100 }),
    {},
  );

  assert.equal(contexto.negocio.avaliacao_google?.elogio_comprovavel, null);
});
