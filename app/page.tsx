import Link from "next/link";
import { db } from "@/lib/db";
import { Cabecalho } from "./components/Cabecalho";
import { FormBusca } from "./components/FormBusca";
import { dataCurta } from "@/lib/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const buscas = await db.search.findMany({
    orderBy: { createdAt: "desc" },
    take: 12,
    include: { _count: { select: { hits: true } } },
  });

  const gastoMes = await chamadasDoMes();

  return (
    <>
      <Cabecalho />
      <main className="mx-auto max-w-6xl px-5 py-12">
        <div className="max-w-2xl">
          <p className="eyebrow">Prospecção local</p>
          <h1
            className="font-display mt-2 max-w-[19ch] text-3xl leading-[1.12] tracking-tight text-balance text-tinta sm:text-[2.6rem]"
            style={{ fontWeight: 700 }}
          >
            Quem, nesta cidade, tem um site quebrado e movimento
            suficiente pra consertar.
          </h1>
          <p className="mt-3 max-w-lg text-[0.9rem] leading-relaxed text-tinta-media">
            Busca no Google Maps, audita o site de cada negócio e ordena por
            oportunidade. Você revisa e envia.
          </p>
        </div>

        <FormBusca />

        <section className="mt-14">
          <div className="flex items-baseline justify-between border-b border-linha pb-2">
            <h2 className="eyebrow">Buscas recentes</h2>
            <p className="num text-[0.7rem] text-tinta-fraca">
              {gastoMes} / 1000 chamadas este mês
            </p>
          </div>

          {buscas.length === 0 ? (
            <p className="py-8 text-[0.9rem] text-tinta-fraca">
              Nenhuma busca ainda. Comece por um nicho que você já sabe atender.
            </p>
          ) : (
            <ul>
              {buscas.map((b) => (
                <li key={b.id} className="border-b border-linha">
                  <Link
                    href={`/busca/${b.id}`}
                    className="group flex items-baseline gap-4 py-3 transition-colors hover:bg-papel-alto"
                  >
                    <span className="flex-1 text-[0.95rem] text-tinta group-hover:underline">
                      {b.nicho}{" "}
                      <span className="text-tinta-fraca">em</span> {b.cidade}
                    </span>
                    <span className="num text-[0.8rem] text-tinta-media">
                      {b._count.hits} leads
                    </span>
                    <span className="num w-32 text-right text-[0.75rem] text-tinta-fraca">
                      {dataCurta(b.createdAt)}
                    </span>
                    <StatusBusca status={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

function StatusBusca({ status }: { status: string }) {
  const cor =
    status === "pronto"
      ? "var(--tinta-fraca)"
      : status === "erro"
        ? "var(--s4)"
        : "var(--s2)";
  return (
    <span className="eyebrow w-20 text-right" style={{ color: cor }}>
      {status}
    </span>
  );
}

/** Chamadas ao Places gastas no mês corrente — o free tier é por mês. */
async function chamadasDoMes() {
  const inicio = new Date();
  inicio.setDate(1);
  inicio.setHours(0, 0, 0, 0);

  const r = await db.search.aggregate({
    where: { createdAt: { gte: inicio } },
    _sum: { apiCalls: true },
  });
  return r._sum.apiCalls ?? 0;
}
