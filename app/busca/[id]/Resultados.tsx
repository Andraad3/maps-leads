"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Calha } from "@/app/components/Calha";
import { faixaScore } from "@/lib/ui";
import type { LeadView } from "@/lib/serialize";

type Dados = {
  id: string;
  nicho: string;
  cidade: string;
  status: string;
  erro: string | null;
  apiCalls: number;
  leads: LeadView[];
  auditados: number;
  total: number;
};

type Filtro = "todos" | "sem-site" | "quentes" | "nao-contactados";

export function Resultados({ id }: { id: string }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");

  useEffect(() => {
    let vivo = true;
    let timer: ReturnType<typeof setTimeout>;

    async function puxar() {
      try {
        const res = await fetch(`/api/search/${id}`);
        if (!res.ok) return;
        const d: Dados = await res.json();
        if (!vivo) return;
        setDados(d);
        // Para de perguntar quando a auditoria terminou.
        if (d.status !== "pronto" && d.status !== "erro") {
          timer = setTimeout(puxar, 2000);
        }
      } catch {
        if (vivo) timer = setTimeout(puxar, 4000);
      }
    }

    puxar();
    return () => {
      vivo = false;
      clearTimeout(timer);
    };
  }, [id]);

  if (!dados) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        <p className="eyebrow">Carregando</p>
      </main>
    );
  }

  if (dados.status === "erro") {
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        <p className="eyebrow" style={{ color: "var(--s4)" }}>
          A busca falhou
        </p>
        <p className="mt-2 max-w-xl text-[0.95rem] text-tinta">{dados.erro}</p>
        <Link
          href="/"
          className="mt-6 inline-block text-[0.85rem] text-tinta-media underline"
        >
          Voltar e tentar de novo
        </Link>
      </main>
    );
  }

  const leads = filtrar(dados.leads, filtro);
  const rodando = dados.status !== "pronto";

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Progresso dados={dados} rodando={rodando} />

      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-b border-linha pb-3">
        {(
          [
            ["todos", `Todos ${dados.total}`],
            ["quentes", "Score 60+"],
            ["sem-site", "Sem site"],
            ["nao-contactados", "Não contactados"],
          ] as const
        ).map(([chave, rotulo]) => (
          <button
            key={chave}
            onClick={() => setFiltro(chave)}
            className="eyebrow transition-colors"
            style={{
              color: filtro === chave ? "var(--tinta)" : "var(--tinta-fraca)",
              borderBottom:
                filtro === chave ? "2px solid var(--tinta)" : "2px solid transparent",
              paddingBottom: "0.4rem",
              marginBottom: "-0.85rem",
            }}
          >
            {rotulo}
          </button>
        ))}
      </div>

      {leads.length === 0 ? (
        <p className="py-12 text-[0.9rem] text-tinta-fraca">
          Nenhum lead com esse filtro.
        </p>
      ) : (
        <ul className="mt-1">
          {leads.map((l) => (
            <LinhaLead key={l.id} lead={l} />
          ))}
        </ul>
      )}
    </main>
  );
}

function Progresso({ dados, rodando }: { dados: Dados; rodando: boolean }) {
  const pct = dados.total ? (dados.auditados / dados.total) * 100 : 0;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="eyebrow">
          {rodando ? "Auditando sites" : "Triagem completa"}
        </p>
        <p className="num text-[0.75rem] text-tinta-fraca">
          {dados.auditados}/{dados.total} · {dados.apiCalls} chamadas
        </p>
      </div>
      <div className="mt-2 h-px w-full bg-linha">
        <div
          className="h-px transition-[width] duration-700 ease-out"
          style={{
            width: `${pct}%`,
            background: rodando ? "var(--s2)" : "var(--tinta-fraca)",
          }}
        />
      </div>
    </div>
  );
}

function LinhaLead({ lead }: { lead: LeadView }) {
  const { rotulo } = faixaScore(lead.score);
  // O problema maior primeiro: a linha trunca, e o que sobra tem que ser o
  // que decide se vale ligar.
  const motivos = lead.scoreMotivos
    .filter((m) => m.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos);

  return (
    <li className="border-b border-linha">
      <Link
        href={`/lead/${lead.id}`}
        className="flex items-start gap-4 py-3.5 transition-colors hover:bg-papel-alto"
      >
        <Calha score={lead.score} />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-[0.95rem] font-500 text-tinta">
              {lead.nome}
            </span>
            {lead.rating && (
              <span className="num shrink-0 text-[0.75rem] text-tinta-fraca">
                {lead.rating.toFixed(1)}★ {lead.avaliacoes}
              </span>
            )}
          </div>

          <p className="mt-0.5 truncate text-[0.8rem] text-tinta-media">
            {lead.score === null
              ? "medindo o site…"
              : motivos.length > 0
                ? motivos.map((m) => m.texto).join(" · ")
                : "Presença digital em ordem"}
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 pt-0.5 sm:flex">
          <Canal ativo={Boolean(lead.telefone)} rotulo="tel" />
          <Canal
            ativo={Boolean(lead.whatsappUrl)}
            rotulo="whats"
            firme={lead.whatsappConfirmado}
          />
          <Canal ativo={Boolean(lead.site)} rotulo="site" />
          <Canal ativo={Boolean(lead.instagram)} rotulo="insta" />
        </div>

        <span
          className="eyebrow w-24 shrink-0 pt-1 text-right"
          style={{
            color:
              lead.status === "novo" ? "var(--tinta-fraca)" : "var(--tinta)",
          }}
        >
          {lead.status === "novo" ? rotulo : lead.status}
        </span>
      </Link>
    </li>
  );
}

/**
 * Um canal disponível. O contorno tracejado marca o WhatsApp inferido do
 * número — provável, não confirmado.
 */
function Canal({
  ativo,
  rotulo,
  firme = true,
}: {
  ativo: boolean;
  rotulo: string;
  firme?: boolean;
}) {
  if (!ativo) return null;
  return (
    <span
      className="num rounded-sm px-1.5 py-0.5 text-[0.65rem] text-tinta-media"
      style={{
        border: `1px ${firme ? "solid" : "dashed"} var(--linha-forte)`,
      }}
      title={firme ? undefined : "Provável — inferido do número, não confirmado"}
    >
      {rotulo}
    </span>
  );
}

function filtrar(leads: LeadView[], filtro: Filtro): LeadView[] {
  switch (filtro) {
    case "sem-site":
      return leads.filter((l) => !l.site);
    case "quentes":
      return leads.filter((l) => (l.score ?? 0) >= 60);
    case "nao-contactados":
      return leads.filter((l) => l.status === "novo");
    default:
      return leads;
  }
}
