"use client";

import { useState } from "react";
import { Calha } from "@/app/components/Calha";
import { faixaScore, STATUS_LEAD, dataCurta, type StatusLead } from "@/lib/ui";
import { linkComMensagem } from "@/lib/whatsapp";
import { CANAIS, TONS, ROTULO_CANAL, type Canal, type Tom } from "@/lib/canais";
import type { LeadView } from "@/lib/serialize";

type Mensagem = {
  id: string;
  canal: string;
  tom: string;
  assunto: string | null;
  texto: string;
  gancho: string | null;
  createdAt: string;
};

export function DetalheLead({
  lead: leadInicial,
  mensagensIniciais,
}: {
  lead: LeadView;
  mensagensIniciais: Mensagem[];
}) {
  const [lead, setLead] = useState(leadInicial);
  const [mensagens, setMensagens] = useState(mensagensIniciais);
  // Cair num canal desabilitado é um beco sem saída: começa no primeiro que
  // este lead realmente tem.
  const [canal, setCanal] = useState<Canal>(() => primeiroCanal(leadInicial));
  const [tom, setTom] = useState<Tom>("consultivo");
  const [rascunho, setRascunho] = useState(mensagensIniciais[0]?.texto ?? "");
  const [assunto, setAssunto] = useState(mensagensIniciais[0]?.assunto ?? "");
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const { cor, rotulo } = faixaScore(lead.score);
  const a = lead.audit;
  const numeroWa = lead.whatsappUrl?.split("/").pop() ?? null;

  async function gerar() {
    setGerando(true);
    setErro(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canal, tom }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.erro ?? "Não foi possível gerar.");
        return;
      }
      setMensagens([dados, ...mensagens]);
      setRascunho(dados.texto);
      setAssunto(dados.assunto ?? "");
    } catch {
      setErro("Não foi possível falar com o servidor.");
    } finally {
      setGerando(false);
    }
  }

  async function mudarStatus(novo: StatusLead) {
    setLead({ ...lead, status: novo });
    await fetch(`/api/leads/${lead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: novo }),
    });
  }

  async function salvarNotas(notas: string) {
    setLead({ ...lead, notas });
    await fetch(`/api/leads/${lead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notas }),
    });
  }

  async function copiar() {
    await navigator.clipboard.writeText(
      canal === "email" && assunto ? `${assunto}\n\n${rascunho}` : rascunho,
    );
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1600);
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      {/* Cabeçalho do lead */}
      <div className="flex items-start gap-5 border-b border-linha pb-6">
        <Calha score={lead.score} alto />
        <div className="min-w-0 flex-1">
          <h1
            className="font-display text-2xl leading-tight tracking-tight text-tinta"
            style={{ fontWeight: 700 }}
          >
            {lead.nome}
          </h1>
          <p className="mt-1 text-[0.85rem] text-tinta-media">
            {[lead.categoria, lead.endereco].filter(Boolean).join(" · ")}
          </p>
          <p className="eyebrow mt-2" style={{ color: cor }}>
            {rotulo}
            {lead.rating && (
              <span className="num ml-3 text-tinta-fraca">
                {lead.rating.toFixed(1)}★ · {lead.avaliacoes} avaliações
              </span>
            )}
          </p>
        </div>

        <select
          value={lead.status}
          onChange={(e) => mudarStatus(e.target.value as StatusLead)}
          className="eyebrow rounded-sm border border-linha-forte bg-papel-alto px-2 py-1.5 text-tinta"
        >
          {STATUS_LEAD.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-10 py-7 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Coluna esquerda: gerador de mensagem */}
        <section>
          <h2 className="eyebrow">Mensagem de abordagem</h2>

          <div className="mt-3 flex flex-wrap gap-2">
            {CANAIS.map((c) => (
              <Pilula
                key={c}
                ativo={canal === c}
                onClick={() => setCanal(c)}
                disabled={!canalDisponivel(lead, c)}
                title={
                  canalDisponivel(lead, c)
                    ? undefined
                    : `Sem ${ROTULO_CANAL[c]} para este lead`
                }
              >
                {ROTULO_CANAL[c]}
              </Pilula>
            ))}
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {TONS.map((t) => (
              <Pilula key={t} ativo={tom === t} onClick={() => setTom(t)} sutil>
                {t}
              </Pilula>
            ))}
          </div>

          <button
            onClick={gerar}
            disabled={gerando}
            className="font-display mt-4 bg-tinta px-5 py-2.5 text-[0.75rem] uppercase tracking-[0.1em] text-papel-alto transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ fontWeight: 600 }}
          >
            {gerando
              ? "Escrevendo…"
              : rascunho
                ? "Gerar outra"
                : "Gerar mensagem"}
          </button>

          {erro && (
            <p
              className="mt-3 border-l-2 py-1 pl-3 text-[0.85rem]"
              style={{ borderColor: "var(--s4)", color: "var(--s4)" }}
            >
              {erro}
            </p>
          )}

          {rascunho && (
            <div className="mt-5">
              {canal === "email" && (
                <input
                  value={assunto}
                  onChange={(e) => setAssunto(e.target.value)}
                  placeholder="Assunto"
                  className="mb-px w-full border border-linha-forte bg-papel-alto px-3 py-2 text-[0.9rem] text-tinta outline-none"
                />
              )}
              <textarea
                value={rascunho}
                onChange={(e) => setRascunho(e.target.value)}
                rows={7}
                className="w-full resize-y border border-linha-forte bg-papel-alto px-3 py-2.5 text-[0.92rem] leading-relaxed text-tinta outline-none"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  onClick={copiar}
                  className="rounded-sm border border-linha-forte px-3 py-1.5 text-[0.8rem] text-tinta transition-colors hover:bg-papel-alto"
                >
                  {copiado ? "Copiado" : "Copiar"}
                </button>

                {canal === "whatsapp" && numeroWa && (
                  <a
                    href={linkComMensagem(numeroWa, rascunho)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-sm px-3 py-1.5 text-[0.8rem] text-papel-alto transition-opacity hover:opacity-90"
                    style={{ background: "#1a7f5a" }}
                  >
                    Abrir no WhatsApp
                  </a>
                )}

                {canal === "email" && lead.email && (
                  <a
                    href={`mailto:${lead.email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(rascunho)}`}
                    className="rounded-sm border border-linha-forte px-3 py-1.5 text-[0.8rem] text-tinta transition-colors hover:bg-papel-alto"
                  >
                    Abrir no e-mail
                  </a>
                )}

                {canal === "instagram" && lead.instagram && (
                  <a
                    href={lead.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-sm border border-linha-forte px-3 py-1.5 text-[0.8rem] text-tinta transition-colors hover:bg-papel-alto"
                  >
                    Abrir o perfil
                  </a>
                )}

                {canal === "whatsapp" &&
                  numeroWa &&
                  !lead.whatsappConfirmado && (
                    <span className="text-[0.75rem] text-tinta-fraca">
                      WhatsApp provável — inferido do número
                    </span>
                  )}
              </div>
            </div>
          )}

          {mensagens.length > 0 && (
            <div className="mt-8">
              <h3 className="eyebrow border-b border-linha pb-2">
                Geradas antes
              </h3>
              <ul>
                {mensagens.map((m) => (
                  <li key={m.id} className="border-b border-linha py-3">
                    <button
                      onClick={() => {
                        setRascunho(m.texto);
                        setAssunto(m.assunto ?? "");
                        setCanal(m.canal as Canal);
                        setTom(m.tom as Tom);
                      }}
                      className="w-full text-left"
                    >
                      <span className="eyebrow">
                        {m.canal} · {m.tom}
                        <span className="num ml-2 normal-case tracking-normal">
                          {dataCurta(m.createdAt)}
                        </span>
                      </span>
                      <p className="mt-1 line-clamp-2 text-[0.85rem] text-tinta-media">
                        {m.texto}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Coluna direita: diagnóstico e contato */}
        <aside className="space-y-7">
          <div>
            <h2 className="eyebrow border-b border-linha pb-2">Diagnóstico</h2>
            {lead.scoreMotivos.length === 0 ? (
              <p className="pt-3 text-[0.85rem] text-tinta-fraca">
                Ainda não auditado.
              </p>
            ) : (
              <ul className="pt-1">
                {lead.scoreMotivos.map((m, i) => (
                  <li
                    key={i}
                    className="flex gap-3 border-b border-linha py-2 last:border-0"
                  >
                    <span
                      className="num w-8 shrink-0 text-[0.8rem]"
                      style={{
                        color: m.pontos > 0 ? cor : "var(--tinta-fraca)",
                      }}
                    >
                      {m.pontos > 0 ? `+${m.pontos}` : "—"}
                    </span>
                    <span className="text-[0.85rem] leading-snug text-tinta-media">
                      {m.texto}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h2 className="eyebrow border-b border-linha pb-2">Contato</h2>
            <dl className="pt-1">
              <Linha rotulo="Telefone" valor={lead.telefone} />
              <Linha rotulo="E-mail" valor={lead.email} />
              <Linha
                rotulo="Site"
                valor={lead.site}
                href={lead.site ?? undefined}
              />
              <Linha
                rotulo="Instagram"
                valor={lead.instagram?.replace("https://instagram.com/", "@")}
                href={lead.instagram ?? undefined}
              />
              <Linha
                rotulo="Maps"
                valor={lead.mapsUrl ? "ver no mapa" : null}
                href={lead.mapsUrl ?? undefined}
              />
            </dl>
          </div>

          {a && (
            <div>
              <h2 className="eyebrow border-b border-linha pb-2">
                Medições do site
              </h2>
              <dl className="pt-1">
                <Linha rotulo="Carrega" valor={a.alcancavel ? "sim" : "não"} />
                {a.erro && <Linha rotulo="Erro" valor={a.erro} />}
                <Linha rotulo="HTTPS" valor={a.https ? "sim" : "não"} />
                <Linha
                  rotulo="Mobile"
                  valor={a.temViewport ? "adaptado" : "não adaptado"}
                />
                <Linha
                  rotulo="Tempo"
                  valor={a.totalMs ? `${(a.totalMs / 1000).toFixed(1)}s` : null}
                />
                <Linha
                  rotulo="Tamanho"
                  valor={
                    a.htmlBytes ? `${Math.round(a.htmlBytes / 1024)} kB` : null
                  }
                />
                <Linha rotulo="Título" valor={a.titulo} />
                <Linha
                  rotulo="Medido em"
                  valor={a.checadoEm ? dataCurta(a.checadoEm) : null}
                />
              </dl>
            </div>
          )}

          <div>
            <h2 className="eyebrow border-b border-linha pb-2">Notas</h2>
            <textarea
              defaultValue={lead.notas ?? ""}
              onBlur={(e) => salvarNotas(e.target.value)}
              rows={4}
              placeholder="O que rolou na conversa"
              className="mt-2 w-full resize-y border border-linha bg-papel-alto px-3 py-2 text-[0.85rem] text-tinta outline-none placeholder:text-tinta-fraca/60"
            />
          </div>
        </aside>
      </div>
    </main>
  );
}

function canalDisponivel(lead: LeadView, canal: Canal): boolean {
  if (canal === "whatsapp") return Boolean(lead.whatsappUrl);
  if (canal === "instagram") return Boolean(lead.instagram);
  return true; // e-mail pode ser escrito mesmo sem endereço achado
}

/** O primeiro canal com endereço de verdade para este lead. */
function primeiroCanal(lead: LeadView): Canal {
  if (lead.whatsappUrl) return "whatsapp";
  if (lead.email) return "email";
  if (lead.instagram) return "instagram";
  return "email";
}

function Pilula({
  ativo,
  children,
  onClick,
  disabled,
  sutil,
  title,
}: {
  ativo: boolean;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  sutil?: boolean;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="rounded-sm px-3 py-1.5 text-[0.8rem] transition-colors disabled:cursor-not-allowed disabled:opacity-35"
      style={{
        border: `1px solid ${ativo ? "var(--tinta)" : "var(--linha-forte)"}`,
        background: ativo && !sutil ? "var(--tinta)" : "transparent",
        color: ativo && !sutil ? "var(--papel-alto)" : "var(--tinta)",
      }}
    >
      {children}
    </button>
  );
}

function Linha({
  rotulo,
  valor,
  href,
}: {
  rotulo: string;
  valor?: string | null;
  href?: string;
}) {
  if (!valor) return null;
  return (
    <div className="flex gap-3 border-b border-linha py-2 last:border-0">
      <dt className="eyebrow w-20 shrink-0 pt-0.5">{rotulo}</dt>
      <dd className="min-w-0 flex-1 break-words text-[0.85rem] text-tinta-media">
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-linha-forte underline-offset-2 hover:text-tinta"
          >
            {valor}
          </a>
        ) : (
          valor
        )}
      </dd>
    </div>
  );
}
