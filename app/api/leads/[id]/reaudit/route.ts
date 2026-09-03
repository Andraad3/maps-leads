import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auditarSite } from "@/lib/audit";
import { aplicarAuditoria, pontuar } from "@/lib/search";
import { verLead } from "@/lib/serialize";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const lead = await db.lead.findUnique({ where: { id } });

  if (!lead) {
    return NextResponse.json({ erro: "Lead não encontrado" }, { status: 404 });
  }

  if (lead.site) {
    await aplicarAuditoria(id, await auditarSite(lead.site));
  } else {
    await pontuar(id);
  }

  const atualizado = await db.lead.findUniqueOrThrow({ where: { id } });
  return NextResponse.json(verLead(atualizado));
}
