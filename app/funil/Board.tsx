"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Calha } from "@/app/components/Calha";
import { Canal } from "@/app/components/Canal";
import { STATUS_LEAD, type StatusLead } from "@/lib/ui";
import { resumirMotivos } from "@/lib/scoring";
import type { LeadView } from "@/lib/serialize";

type Filtro = "todos" | "quentes" | "sem-site";
type LeadFunil = LeadView & { buscas: { nicho: string; cidade: string }[] };

export function Board() {
  const [leads, setLeads] = useState<LeadFunil[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [nicho, setNicho] = useState("todos");
  const [cidade, setCidade] = useState("todas");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  useEffect(() => {
    let vivo = true;
    fetch("/api/leads")
      .then((res) => res.json())
      .then((d: { leads: LeadFunil[] }) => {
        if (vivo) setLeads(d.leads);
      })
      .catch(() => {
        if (vivo) setErro("Não foi possível carregar os leads.");
      });
    return () => {
      vivo = false;
    };
  }, []);

  const nichos = useMemo(() => opcoes(leads, (b) => b.nicho), [leads]);
  const cidades = useMemo(() => opcoes(leads, (b) => b.cidade), [leads]);

  async function moverLead(id: string, novoStatus: StatusLead) {
    if (!leads) return;
    const anterior = leads;
    setErro(null);
    setLeads(leads.map((l) => (l.id === id ? { ...l, status: novoStatus } : l)));
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: novoStatus }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setLeads(anterior);
      setErro("Não foi possível mover o lead. Tente de novo.");
    }
  }

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over) return;
    const novoStatus = over.id as StatusLead;
    const statusAtual = active.data.current?.status as StatusLead | undefined;
    if (novoStatus === statusAtual) return;
    moverLead(active.id as string, novoStatus);
  }

  if (!leads) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-16">
        <p className="eyebrow" style={erro ? { color: "var(--s4)" } : undefined}>
          {erro ?? "Carregando"}
        </p>
      </main>
    );
  }

  const filtrados = filtrar(leads, { filtro, busca, nicho, cidade });
  const colunas = STATUS_LEAD.map((status) => ({
    status,
    leads: filtrados.filter((l) => l.status === status),
  }));

  return (
    <main className="flex min-h-0 w-full flex-1 flex-col overflow-hidden px-5 py-6">
      {erro && (
        <p className="eyebrow mb-4 shrink-0" style={{ color: "var(--s4)" }}>
          {erro}
        </p>
      )}

      <div className="mb-4 flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-b border-linha pb-3">
        {(
          [
            ["todos", "Todos"],
            ["quentes", "Score 60+"],
            ["sem-site", "Sem site"],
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

        <select
          value={nicho}
          onChange={(e) => setNicho(e.target.value)}
          className="rounded-sm border border-linha-forte bg-papel-alto px-2 py-1 text-[0.8rem] text-tinta"
        >
          <option value="todos">Todos os nichos</option>
          {nichos.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>

        <select
          value={cidade}
          onChange={(e) => setCidade(e.target.value)}
          className="rounded-sm border border-linha-forte bg-papel-alto px-2 py-1 text-[0.8rem] text-tinta"
        >
          <option value="todas">Todas as localidades</option>
          {cidades.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome…"
          className="ml-auto w-56 rounded-sm border border-linha-forte bg-papel-alto px-2 py-1 text-[0.85rem] text-tinta placeholder:text-tinta-fraca"
        />
      </div>

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex min-h-0 flex-1 gap-4 overflow-x-auto pb-3">
          {colunas.map((c) => (
            <Coluna
              key={c.status}
              status={c.status}
              leads={c.leads}
              onDescartar={(id) => moverLead(id, "descartado")}
            />
          ))}
        </div>
      </DndContext>
    </main>
  );
}

function opcoes(
  leads: LeadFunil[] | null,
  campo: (b: { nicho: string; cidade: string }) => string,
): string[] {
  if (!leads) return [];
  const vistos = new Set<string>();
  for (const lead of leads) {
    for (const b of lead.buscas) vistos.add(campo(b));
  }
  return [...vistos].sort((a, b) => a.localeCompare(b));
}

function filtrar(
  leads: LeadFunil[],
  { filtro, busca, nicho, cidade }: { filtro: Filtro; busca: string; nicho: string; cidade: string },
): LeadFunil[] {
  let resultado = leads;
  if (busca.trim()) {
    const termo = busca.trim().toLowerCase();
    resultado = resultado.filter((l) => l.nome.toLowerCase().includes(termo));
  }
  if (nicho !== "todos") {
    resultado = resultado.filter((l) => l.buscas.some((b) => b.nicho === nicho));
  }
  if (cidade !== "todas") {
    resultado = resultado.filter((l) => l.buscas.some((b) => b.cidade === cidade));
  }
  switch (filtro) {
    case "quentes":
      return resultado.filter((l) => (l.score ?? 0) >= 60);
    case "sem-site":
      return resultado.filter((l) => !l.site);
    default:
      return resultado;
  }
}

function Coluna({
  status,
  leads,
  onDescartar,
}: {
  status: StatusLead;
  leads: LeadFunil[];
  onDescartar: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className="flex min-h-0 w-72 shrink-0 flex-col rounded-sm transition-colors"
      style={{
        background: isOver ? "var(--papel-alto)" : "transparent",
        outline: isOver ? "1px dashed var(--linha-forte)" : "1px solid transparent",
      }}
    >
      <div className="flex shrink-0 items-baseline justify-between border-b border-linha px-1 pb-2">
        <p className="eyebrow">{status}</p>
        <p className="num text-[0.7rem] text-tinta-fraca">{leads.length}</p>
      </div>
      <div className="flex min-h-16 flex-1 flex-col gap-2 overflow-y-auto py-3 pr-1">
        {leads.map((lead) => (
          <Cartao key={lead.id} lead={lead} onDescartar={onDescartar} />
        ))}
      </div>
    </div>
  );
}

function Cartao({
  lead,
  onDescartar,
}: {
  lead: LeadFunil;
  onDescartar: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
    data: { status: lead.status },
  });
  const resumo =
    lead.score === null
      ? "medindo o site…"
      : resumirMotivos(lead.scoreMotivos) || "Presença digital em ordem";

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{
        transform: transform
          ? `translate(${transform.x}px, ${transform.y}px)`
          : undefined,
        opacity: isDragging ? 0.4 : 1,
        zIndex: isDragging ? 10 : "auto",
        touchAction: "none",
      }}
      className="group cursor-grab rounded-sm border border-linha bg-papel-alto p-3 active:cursor-grabbing"
    >
      <Link href={`/lead/${lead.id}`} className="block">
        <div className="flex items-start gap-2">
          <Calha score={lead.score} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.85rem] font-500 text-tinta">
              {lead.nome}
            </p>
            <p className="mt-0.5 truncate text-[0.75rem] text-tinta-media">
              {resumo}
            </p>
          </div>
          {lead.status !== "descartado" && (
            <button
              type="button"
              title="Descartar lead"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.preventDefault();
                onDescartar(lead.id);
              }}
              className="shrink-0 rounded-sm px-1 text-[0.7rem] text-tinta-fraca opacity-0 transition-opacity hover:text-s4 group-hover:opacity-100"
            >
              ✕
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Canal ativo={Boolean(lead.telefone)} rotulo="tel" />
          <Canal
            ativo={Boolean(lead.whatsappUrl)}
            rotulo="whats"
            firme={lead.whatsappConfirmado}
          />
          <Canal ativo={Boolean(lead.site)} rotulo="site" />
          <Canal ativo={Boolean(lead.instagram)} rotulo="insta" />
        </div>
      </Link>
    </div>
  );
}
