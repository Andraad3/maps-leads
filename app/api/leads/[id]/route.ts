import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verLead } from "@/lib/serialize";

const STATUS_VALIDOS = [
  "novo",
  "contactado",
  "respondeu",
  "fechou",
  "descartado",
] as const;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const lead = await db.lead.findUnique({
    where: { id },
    include: { mensagens: { orderBy: { createdAt: "desc" } } },
  });

  if (!lead) {
    return NextResponse.json({ erro: "Lead não encontrado" }, { status: 404 });
  }

  const { mensagens, ...resto } = lead;
  return NextResponse.json({ ...verLead(resto), mensagens });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    status?: string;
    notas?: string;
  };

  const data: { status?: string; notas?: string } = {};

  if (body.status !== undefined) {
    if (!STATUS_VALIDOS.includes(body.status as never)) {
      return NextResponse.json(
        { erro: `Status inválido. Use: ${STATUS_VALIDOS.join(", ")}` },
        { status: 400 },
      );
    }
    data.status = body.status;
  }

  if (body.notas !== undefined) data.notas = body.notas;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ erro: "Nada para atualizar" }, { status: 400 });
  }

  const lead = await db.lead.update({ where: { id }, data });
  return NextResponse.json(verLead(lead));
}
