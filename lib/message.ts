import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { LeadView } from "./serialize";
import type { Canal, Tom } from "./canais";

export { CANAIS, TONS } from "./canais";
export type { Canal, Tom } from "./canais";

const Saida = z.object({
  gancho: z
    .string()
    .describe(
      "O problema concreto que justifica o contato, em até 12 palavras. Para leitura interna, não vai na mensagem.",
    ),
  assunto: z
    .string()
    .describe("Assunto do e-mail. String vazia quando o canal não for e-mail."),
  mensagem: z.string().describe("A mensagem pronta para enviar."),
});

export type MensagemGerada = z.infer<typeof Saida>;

/**
 * Estável entre chamadas de propósito: é o prefixo que o prompt caching
 * reaproveita. Qualquer coisa que varie por lead vai na user message.
 */
const SYSTEM = `Você escreve mensagens de primeira abordagem para um desenvolvedor
freelancer brasileiro que cria e conserta sites para pequenos negócios locais.

Ele encontrou o negócio no Google Maps e rodou uma auditoria automática no site
dele. Você recebe o resultado dessa auditoria e escreve a mensagem que ele vai
mandar — depois de ler e ajustar.

REGRAS DE ESCRITA

1. Português do Brasil, natural, como uma pessoa escreve — não como empresa.
2. Cite UM problema concreto encontrado na auditoria, com a palavra que o dono
   do negócio entende. "Seu site não abre direito no celular", não "ausência de
   meta viewport". "Aparece 'Não seguro' pra quem visita", não "sem TLS".
3. Diga de onde veio o contato: você achou o negócio no Google Maps. Nunca finja
   indicação, cliente em comum ou que já conhecia o lugar.
4. Nunca invente fato sobre o negócio. Você só sabe o que está nos dados. Se a
   auditoria não mediu algo, esse algo não existe na mensagem.
5. Nada de promessa de resultado ("triplicar suas vendas", "primeiro lugar no
   Google"). Você não sabe e não pode garantir.
6. Sem "espero que esteja bem", sem "venho por meio desta", sem emoji em excesso
   (no máximo um, e só no tom informal), sem CAPS, sem "!!!".
7. Termine com uma pergunta curta e fácil de responder. Não peça reunião de uma
   hora no primeiro contato.
8. Deixe claro, em uma frase curta e leve, que basta dizer que não tem interesse
   que você não insiste. Isso é respeito e é o que mantém o canal funcionando.

FORMATO POR CANAL

- whatsapp: 2 a 4 linhas curtas, texto corrido, sem assunto. Máximo ~380
  caracteres. É uma mensagem de celular, não uma carta.
- email: assunto de até 50 caracteres, específico e sem clickbait. Corpo de 3 a
  5 linhas curtas, com uma saudação simples e assinatura genérica.
- instagram: 2 a 3 linhas, mais leve que o WhatsApp, sem assunto. É um DM.

TOM

- consultivo: você notou algo e está oferecendo ajuda. Explica o porquê importa.
- direto: vai ao ponto em uma frase, sem rodeio, e pergunta.
- informal: conversa de vizinho, sem formalidade, ainda profissional.

Escreva a mensagem final e nada além dela no campo "mensagem" — sem aspas
envolvendo, sem "Aqui está:", sem alternativas.`;

let cliente: Anthropic | null = null;
function getCliente() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY não configurada. Pegue a chave em console.anthropic.com e cole no .env.",
    );
  }
  cliente ??= new Anthropic();
  return cliente;
}

/** Só o que a redação precisa saber — sem despejar o lead inteiro no prompt. */
function dossie(lead: LeadView) {
  const a = lead.audit;
  return {
    negocio: lead.nome,
    categoria: lead.categoria,
    cidade: lead.endereco,
    avaliacao_google: lead.rating ? `${lead.rating} de 5` : "sem avaliações",
    numero_de_avaliacoes: lead.avaliacoes ?? 0,
    tem_site: Boolean(lead.site),
    site: lead.site,
    problemas_encontrados: lead.scoreMotivos
      .filter((m) => m.pontos > 0)
      .map((m) => m.texto),
    detalhes_tecnicos: a
      ? {
          site_carrega: a.alcancavel,
          erro: a.erro,
          tem_https: a.https,
          adaptado_para_celular: a.temViewport,
          segundos_para_carregar: a.totalMs ? +(a.totalMs / 1000).toFixed(1) : null,
          pagina_vazia_ou_em_construcao: a.parqueado,
          titulo_do_site: a.titulo,
        }
      : null,
    tem_instagram: Boolean(lead.instagram),
  };
}

export async function gerarMensagem(
  lead: LeadView,
  canal: Canal,
  tom: Tom,
): Promise<MensagemGerada> {
  const res = await getCliente().messages.parse({
    model: "claude-opus-5",
    max_tokens: 4000,
    thinking: { type: "adaptive" },
    // Redação curta: esforço baixo entrega o mesmo e custa menos.
    output_config: {
      effort: "low",
      format: zodOutputFormat(Saida),
    },
    system: [
      { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
    ],
    messages: [
      {
        role: "user",
        content: `Canal: ${canal}\nTom: ${tom}\n\nDados do negócio e da auditoria:\n${JSON.stringify(dossie(lead), null, 2)}`,
      },
    ],
  });

  if (process.env.NODE_ENV !== "production") {
    const u = res.usage;
    console.log(
      `[mensagem] in ${u.input_tokens} · out ${u.output_tokens} · cache escrito ${u.cache_creation_input_tokens ?? 0} · cache lido ${u.cache_read_input_tokens ?? 0}`,
    );
  }

  const saida = res.parsed_output;
  if (!saida) throw new Error("O modelo não devolveu uma mensagem válida.");

  return {
    ...saida,
    assunto: canal === "email" ? saida.assunto : "",
  };
}
