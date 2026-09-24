import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verLead } from "@/lib/serialize";

export async function GET() {
  const leads = await db.lead.findMany({
    include: { hits: { include: { search: { select: { nicho: true, cidade: true } } } } },
  });

  const vistos = leads
    .map((lead) => {
      const { hits, ...resto } = lead;
      return {
        ...verLead(resto),
        buscas: hits.map((h) => ({ nicho: h.search.nicho, cidade: h.search.cidade })),
      };
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  return NextResponse.json({ leads: vistos });
}
