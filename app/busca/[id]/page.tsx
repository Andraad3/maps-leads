import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Cabecalho } from "@/app/components/Cabecalho";
import { Resultados } from "./Resultados";

export const dynamic = "force-dynamic";

export default async function PaginaBusca({
  params,
}: PageProps<"/busca/[id]">) {
  const { id } = await params;
  const busca = await db.search.findUnique({ where: { id } });
  if (!busca) notFound();

  return (
    <>
      <Cabecalho>
        <span className="text-[0.9rem] text-tinta-media">
          {busca.nicho} <span className="text-tinta-fraca">em</span>{" "}
          {busca.cidade}
        </span>
      </Cabecalho>
      <Resultados id={id} />
    </>
  );
}
