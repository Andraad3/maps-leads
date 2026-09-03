import { NextResponse } from "next/server";
import { criarBusca, auditarBusca } from "@/lib/search";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  let body: { nicho?: string; cidade?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  const nicho = body.nicho?.trim();
  const cidade = body.cidade?.trim();

  if (!nicho || !cidade) {
    return NextResponse.json(
      { erro: "Informe o nicho e a cidade." },
      { status: 400 },
    );
  }

  try {
    const busca = await criarBusca(nicho, cidade);

    // Dispara a auditoria sem esperar: a resposta sai agora e a UI faz
    // polling. Funciona porque o processo Node local persiste depois da
    // resposta — em serverless isso exigiria uma fila.
    void auditarBusca(busca.id);

    return NextResponse.json(busca, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { erro: e instanceof Error ? e.message : "Falha na busca" },
      { status: 502 },
    );
  }
}

export async function GET() {
  const buscas = await db.search.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { _count: { select: { hits: true } } },
  });
  return NextResponse.json(buscas);
}
