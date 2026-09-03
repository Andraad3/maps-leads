import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verLead } from "@/lib/serialize";
import { gerarMensagem } from "@/lib/message";
import { CANAIS, TONS, type Canal, type Tom } from "@/lib/canais";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    canal?: string;
    tom?: string;
  };

  const canal = body.canal as Canal;
  const tom = body.tom as Tom;

  if (!CANAIS.includes(canal)) {
    return NextResponse.json(
      { erro: `Canal inválido. Use: ${CANAIS.join(", ")}` },
      { status: 400 },
    );
  }
  if (!TONS.includes(tom)) {
    return NextResponse.json(
      { erro: `Tom inválido. Use: ${TONS.join(", ")}` },
      { status: 400 },
    );
  }

  const lead = await db.lead.findUnique({ where: { id } });
  if (!lead) {
    return NextResponse.json({ erro: "Lead não encontrado" }, { status: 404 });
  }

  try {
    const gerada = await gerarMensagem(verLead(lead), canal, tom);

    const mensagem = await db.message.create({
      data: {
        leadId: id,
        canal,
        tom,
        assunto: gerada.assunto || null,
        texto: gerada.mensagem,
        gancho: gerada.gancho,
      },
    });

    return NextResponse.json(mensagem, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { erro: e instanceof Error ? e.message : "Falha ao gerar a mensagem" },
      { status: 502 },
    );
  }
}
