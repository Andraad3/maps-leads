# maps-leads

Você digita o nicho e a cidade. Ela busca os negócios no Google Maps, audita o
site de cada um, ordena por oportunidade e escreve a mensagem de abordagem.

Roda local, para uso próprio.

## Começar

```bash
npm install
cp .env.example .env   # preencha as duas chaves
npx prisma db push
npm run dev
```

### As duas chaves

**`GOOGLE_MAPS_API_KEY`** — Google Cloud Console: crie um projeto, ative
**Places API (New)** e habilite o billing (obrigatório mesmo dentro do free
tier). Restrinja a chave à Places API.

**`ANTHROPIC_API_KEY`** — [console.anthropic.com](https://console.anthropic.com).

Para a mensagem se apresentar com seus dados, você também pode preencher
`ABORDAGEM_NOME`, `ABORDAGEM_CIDADE`, `ABORDAGEM_SERVICO` e
`ABORDAGEM_PORTFOLIO_URL`. Esses campos são opcionais. O link do portfólio não é
colado automaticamente na primeira abordagem; a mensagem pede permissão para
mostrar os exemplos.

## O que custa

| | |
|---|---|
| Busca (até 60 negócios) | 3 chamadas Text Search **Enterprise** |
| Free tier | **1.000 chamadas/mês** ≈ 333 buscas completas |
| Depois do free tier | US$ 35 / 1.000 chamadas → **US$ 0,105 por busca** |
| Auditoria dos sites | grátis (é fetch direto) |
| Mensagem gerada | ~US$ 0,015, só quando você pede |

Telefone, site e avaliações são campos do SKU Enterprise, e a cobrança é sempre
pelo SKU mais alto do request — não dá para baratear tirando um campo só. A home
mostra quantas chamadas você já gastou no mês.

## Como o score funciona

Determinístico, calculado em [`lib/scoring.ts`](lib/scoring.ts). Os pesos estão
na constante `WEIGHTS` no topo do arquivo — mexa neles quando a lista discordar
de você. A IA não participa do score, só da redação da mensagem.

Cruza dois eixos:

- **Necessidade** — sem site (40), site fora do ar ou parqueado (35), sem HTTPS
  (15), não adaptado para celular (15), lento (10), sem rede social (5).
- **Qualificação** — negócio movimentado e bem avaliado (15), ou com algum
  movimento (7). Um negócio que ninguém frequenta não é oportunidade.

E dois cortes: fechado no Google zera o score; sem nenhum canal de contato o
score não passa de 40.

## O que a ferramenta sabe e o que ela supõe

Duas coisas que a UI distingue de propósito, porque a diferença muda a abordagem:

- **WhatsApp** — chip com borda cheia quando o link `wa.me` foi achado no site
  do negócio (confirmado); borda tracejada quando foi inferido de um número de
  celular (provável). Não existe como confirmar sem a API oficial da Meta.
- **Instagram** — vem do link no site do negócio. Negócio sem site normalmente
  sai sem Instagram, e isso não é bug.

## Scripts

```bash
npx tsx scripts/try-places.ts "pizzaria" "Aracaju"   # valida a chave do Google
npx tsx scripts/try-audit.ts https://site.com        # audita uma URL avulsa
npx tsx scripts/try-reuso.ts                         # confere o reuso entre buscas
npx tsx scripts/seed.ts                              # popula com exemplos
npx tsx scripts/seed.ts --limpar                     # apaga tudo do banco
```

## Sobre abordar

O fluxo é manual de propósito: a ferramenta escreve, você lê e envia. As regras
que mantêm isso funcionando estão no system prompt de
[`lib/message.ts`](lib/message.ts) — dizer de onde veio o contato, usar no
máximo um fato verificado como oportunidade, não prometer resultado, pedir
permissão e parar quando pedirem. Quando a auditoria não encontra um gancho, a
abordagem é neutra em vez de inventar um problema. Volume alto de mensagem
idêntica derruba o número antes de dar cliente.
