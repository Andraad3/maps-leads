/** Faixas da rampa de severidade. A cor codifica prioridade, nada mais. */
export function faixaScore(score: number | null): {
  cor: string;
  rotulo: string;
} {
  if (score === null) return { cor: "var(--linha-forte)", rotulo: "medindo" };
  if (score >= 75) return { cor: "var(--s4)", rotulo: "crítico" };
  if (score >= 60) return { cor: "var(--s3)", rotulo: "quente" };
  if (score >= 45) return { cor: "var(--s2)", rotulo: "morno" };
  if (score >= 25) return { cor: "var(--s1)", rotulo: "frio" };
  return { cor: "var(--s0)", rotulo: "sem brecha" };
}

export const STATUS_LEAD = [
  "novo",
  "irei chamar",
  "contactado",
  "respondeu",
  "fechou",
  "descartado",
] as const;

export type StatusLead = (typeof STATUS_LEAD)[number];

export function dataCurta(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
