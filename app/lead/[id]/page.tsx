import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { verLead } from "@/lib/serialize";
import { Cabecalho } from "@/app/components/Cabecalho";
import { DetalheLead } from "./DetalheLead";

export const dynamic = "force-dynamic";

export default async function PaginaLead({ params }: PageProps<"/lead/[id]">) {
  const { id } = await params;

  const lead = await db.lead.findUnique({
    where: { id },
    include: { mensagens: { orderBy: { createdAt: "desc" } } },
  });
  if (!lead) notFound();

  const { mensagens, ...resto } = lead;

  return (
    <>
      <Cabecalho />
      <DetalheLead
        lead={verLead(resto)}
        mensagensIniciais={mensagens.map((m) => ({
          ...m,
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </>
  );
}
