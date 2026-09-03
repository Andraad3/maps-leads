@AGENTS.md

# maps-leads

Ferramenta local de prospecção. Next.js 16 · React 19 · Tailwind 4 · Prisma 7 ·
SQLite. Português nos nomes de domínio (lead, busca, score, motivos, canal) —
inglês só onde o framework obriga.

## Onde ficam as decisões

| Arquivo | O que decide |
|---|---|
| `lib/places.ts` | O que se pede ao Google — o `FIELD_MASK` define o SKU cobrado |
| `lib/audit.ts` | Como um site é medido (SSL, viewport, tempo, redes sociais) |
| `lib/scoring.ts` | `WEIGHTS` — a ordem da lista sai daqui, e só daqui |
| `lib/message.ts` | O system prompt da abordagem |
| `lib/search.ts` | Orquestração: fase 1 (Places) e fase 2 (auditoria) |

## Coisas que não são óbvias

- **SQLite não tem JSON.** `Lead.scoreMotivos` e `Lead.audit` são TEXT com JSON
  dentro; `lib/serialize.ts` desempacota nas bordas. Não use `Json` no schema.
- **Prisma 7 precisa de driver adapter** (`@prisma/adapter-better-sqlite3`) e o
  tipo do modelo é `LeadModel`, não `Lead`.
- **`npm install prisma` quebra** com um bug do npm no peer-set do vitest — use
  `--legacy-peer-deps`.
- **A auditoria roda depois da resposta HTTP** (`void auditarBusca(id)` em
  `app/api/search/route.ts`). Funciona porque o processo Node local persiste. Ir
  para serverless exige trocar isso por uma fila.
- **`lib/canais.ts` existe separado de `lib/message.ts`** para que os componentes
  de cliente não arrastem o SDK da Anthropic para o bundle do navegador.
- **`lead.placeId` é único global**, não por busca — é o que faz a auditoria ser
  reaproveitada e o status sobreviver entre buscas.

## Depois de mexer em rotas

`npx next typegen` — os tipos de `PageProps<"/rota">` são gerados.
