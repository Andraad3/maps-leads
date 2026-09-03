import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verLead } from "@/lib/serialize";

/** Alvo do polling da tela de resultados. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const busca = await db.search.findUnique({
    where: { id },
    include: { hits: { include: { lead: true } } },
  });

  if (!busca) {
    return NextResponse.json({ erro: "Busca não encontrada" }, { status: 404 });
  }

  const leads = busca.hits
    .map((h) => verLead(h.lead))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  const { hits: _hits, ...resto } = busca;

  return NextResponse.json({
    ...resto,
    leads,
    auditados: leads.filter((l) => l.score !== null).length,
    total: leads.length,
  });
}
