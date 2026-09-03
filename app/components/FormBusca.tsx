"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FormBusca() {
  const router = useRouter();
  const [nicho, setNicho] = useState("");
  const [cidade, setCidade] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setBuscando(true);

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nicho, cidade }),
      });
      const dados = await res.json();

      if (!res.ok) {
        setErro(dados.erro ?? "Não foi possível buscar.");
        setBuscando(false);
        return;
      }
      router.push(`/busca/${dados.id}`);
    } catch {
      setErro("Não foi possível falar com o servidor.");
      setBuscando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="mt-8 max-w-2xl">
      <div className="flex flex-col gap-px overflow-hidden rounded border border-linha-forte bg-linha-forte sm:flex-row">
        <label className="flex-1 bg-papel-alto px-4 py-3">
          <span className="eyebrow block">Nicho</span>
          <input
            value={nicho}
            onChange={(e) => setNicho(e.target.value)}
            placeholder="pizzaria, dentista, oficina mecânica"
            required
            disabled={buscando}
            className="mt-1 w-full bg-transparent text-[0.95rem] text-tinta outline-none placeholder:text-tinta-fraca/60"
          />
        </label>

        <label className="flex-1 bg-papel-alto px-4 py-3">
          <span className="eyebrow block">Cidade</span>
          <input
            value={cidade}
            onChange={(e) => setCidade(e.target.value)}
            placeholder="Aracaju, SE"
            required
            disabled={buscando}
            className="mt-1 w-full bg-transparent text-[0.95rem] text-tinta outline-none placeholder:text-tinta-fraca/60"
          />
        </label>

        <button
          type="submit"
          disabled={buscando}
          className="font-display bg-tinta px-6 py-4 text-[0.8rem] uppercase tracking-[0.1em] text-papel-alto transition-opacity hover:opacity-90 disabled:opacity-50 sm:py-0"
          style={{ fontWeight: 600 }}
        >
          {buscando ? "Buscando…" : "Buscar"}
        </button>
      </div>

      <p className="mt-2 text-[0.75rem] text-tinta-fraca">
        Até 60 negócios por busca · 3 chamadas ao Google
      </p>

      {erro && (
        <p
          className="mt-3 border-l-2 py-1 pl-3 text-[0.85rem]"
          style={{ borderColor: "var(--s4)", color: "var(--s4)" }}
        >
          {erro}
        </p>
      )}
    </form>
  );
}
