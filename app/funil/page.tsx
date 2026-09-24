import { Cabecalho } from "@/app/components/Cabecalho";
import { Board } from "./Board";

export default function PaginaFunil() {
  return (
    <div className="flex h-screen flex-col">
      <Cabecalho />
      <Board />
    </div>
  );
}
