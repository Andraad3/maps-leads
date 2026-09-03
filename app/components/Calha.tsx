import { faixaScore } from "@/lib/ui";

/**
 * A calha de severidade: a barra à esquerda de cada linha, junto do número.
 * É o elemento que faz a lista ser lida de relance — e que "revela" a
 * prioridade conforme a auditoria vai chegando.
 */
export function Calha({
  score,
  alto = false,
}: {
  score: number | null;
  alto?: boolean;
}) {
  const { cor } = faixaScore(score);
  const medindo = score === null;

  return (
    <div className="flex items-stretch gap-3">
      <div
        key={score ?? "medindo"}
        className="calha w-[5px] shrink-0 rounded-full"
        style={{
          background: cor,
          opacity: medindo ? 0.35 : 1,
        }}
        aria-hidden
      />
      <div
        className={`num shrink-0 text-right tabular-nums ${alto ? "text-3xl" : "text-xl"}`}
        style={{ color: cor, fontWeight: 600, width: alto ? "3ch" : "2.4ch" }}
      >
        {medindo ? <span className="text-tinta-fraca opacity-50">··</span> : score}
      </div>
    </div>
  );
}
