import Link from "next/link";

export function Cabecalho({ children }: { children?: React.ReactNode }) {
  return (
    <header className="shrink-0 border-b border-linha bg-papel-alto">
      <div className="mx-auto flex max-w-6xl items-baseline gap-4 px-5 py-3">
        <Link
          href="/"
          className="font-display text-[0.95rem] font-700 tracking-tight text-tinta"
          style={{ fontWeight: 700 }}
        >
          maps<span className="text-tinta-fraca">·</span>leads
        </Link>
        <div className="flex-1">{children}</div>
        <Link
          href="/funil"
          className="eyebrow text-tinta-media transition-colors hover:text-tinta"
        >
          Funil
        </Link>
      </div>
    </header>
  );
}
