import type { Auditoria } from "./audit";
import type { Motivo } from "./scoring";
import type { LeadModel } from "@/app/generated/prisma/models";

/**
 * SQLite não tem tipo JSON, então scoreMotivos e audit são TEXT. Isso
 * desempacota nas bordas para o resto do app trabalhar com objetos.
 */
export type LeadView = Omit<LeadModel, "scoreMotivos" | "audit"> & {
  scoreMotivos: Motivo[];
  audit: Auditoria | null;
};

function parse<T>(valor: string | null, fallback: T): T {
  if (!valor) return fallback;
  try {
    return JSON.parse(valor) as T;
  } catch {
    return fallback;
  }
}

export function verLead(lead: LeadModel): LeadView {
  return {
    ...lead,
    scoreMotivos: parse<Motivo[]>(lead.scoreMotivos, []),
    audit: parse<Auditoria | null>(lead.audit, null),
  };
}
