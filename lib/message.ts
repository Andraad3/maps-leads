import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { LeadView } from "./serialize";
import type { Canal, Tom } from "./canais";
import { montarContextoMensagem } from "./message-context";

export { CANAIS, TONS } from "./canais";
export type { Canal, Tom } from "./canais";

const Saida = z.object({
  gancho: z
    .string()
    .describe(
      "O fato concreto usado como gancho; use 'abordagem neutra' quando não houver gancho. Para leitura interna, não vai na mensagem.",
    ),
  assunto: z
    .string()
    .describe("Assunto do e-mail. String vazia quando o canal não for e-mail."),
  mensagem: z.string().describe("A mensagem pronta para enviar."),
});

export type MensagemGerada = z.infer<typeof Saida>;

const SYSTEM = `Você escreve mensagens de primeira abordagem para um desenvolvedor
freelancer brasileiro que cria e conserta sites para pequenos negócios locais.

Ele encontrou o negócio no Google Maps e rodou uma auditoria automática no site
dele. Você recebe o resultado dessa auditoria e escreve a mensagem que ele vai
mandar — depois de ler e ajustar.

OBJETIVO DA PRIMEIRA MENSAGEM

Abrir uma conversa, não fechar uma venda. Siga esta estrutura:

1. Elogio real, somente quando "elogio_comprovavel" estiver preenchido.
2. Contexto verdadeiro: encontrou o negócio no Google Maps, diga brevemente o
   que o remetente faz e por que chamou.
3. Oportunidade leve: use o único "gancho" fornecido, sem atacar o negócio.
   Quando "gancho" for null, faça uma abordagem neutra sobre presença digital.
4. Permissão: termine perguntando se pode mostrar exemplos ou uma ideia.

REGRAS DE ESCRITA

1. Português do Brasil, natural, como uma pessoa escreve — não como empresa.
2. Se houver gancho, cite somente o fato e a oportunidade fornecidos, em palavras
   que o dono do negócio entende. Trate como melhoria possível, nunca como crítica.
3. Diga de onde veio o contato: você achou o negócio no Google Maps. Nunca finja
   indicação, cliente em comum, visita ao local ou que já conhecia o negócio.
4. Nunca invente fato sobre o negócio. Você só sabe o que está nos dados. Se a
   auditoria não mediu algo, esse algo não existe na mensagem. Não diga que viu
   posts, bio, destaques ou a qualidade do Instagram.
5. Nada de promessa de resultado ("triplicar suas vendas", "primeiro lugar no
   Google"). Você não sabe e não pode garantir.
6. Sem "espero que esteja bem", sem "venho por meio desta", sem emoji em excesso
   (no máximo um, e só no tom informal), sem CAPS, sem "!!!".
7. Termine com uma pergunta curta, fácil de responder e que peça permissão para
   mostrar exemplos ou uma ideia. Não peça reunião no primeiro contato.
8. Deixe claro, em uma frase curta e leve, que basta dizer que não tem interesse
   que você não insiste. Isso é respeito e é o que mantém o canal funcionando.
9. Só use dados presentes em "remetente". Se houver portfólio, não mande o link
   na primeira mensagem: apenas peça permissão para mostrar exemplos.

FORMATO POR CANAL

- whatsapp: 2 a 4 linhas curtas, texto corrido, sem assunto. Máximo ~380
  caracteres. É uma mensagem de celular, não uma carta.
- email: assunto de até 50 caracteres, específico e sem clickbait. Corpo de 3 a
  5 linhas curtas, com uma saudação simples. Assine com o nome do remetente
  somente se ele tiver sido fornecido.
- instagram: 2 a 3 linhas, mais leve que o WhatsApp, sem assunto. É um DM.

TOM

- consultivo: você notou algo e está oferecendo ajuda. Explica o porquê importa.
- direto: vai ao ponto em uma frase, sem rodeio, e pergunta.
- informal: conversa de vizinho, sem formalidade, ainda profissional.

No campo "gancho", resuma o fato usado. Se "gancho" for null, escreva exatamente
"abordagem neutra". Escreva a mensagem final e nada além dela no campo
"mensagem" — sem aspas envolvendo, sem "Aqui está:", sem alternativas.`;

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

export async function gerarMensagem(
  lead: LeadView,
  canal: Canal,
  tom: Tom,
): Promise<MensagemGerada> {
  const res = await getCliente().messages.parse({
    model: "claude-sonnet-5",
    max_tokens: 1024,
    thinking: { type: "adaptive" },
    // Redação curta: esforço baixo entrega o mesmo e custa menos.
    output_config: {
      effort: "low",
      format: zodOutputFormat(Saida),
    },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Canal: ${canal}\nTom: ${tom}\n\nContexto verificado:\n${JSON.stringify(montarContextoMensagem(lead), null, 2)}`,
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
