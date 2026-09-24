/**
 * Um canal disponível. O contorno tracejado marca o WhatsApp inferido do
 * número — provável, não confirmado.
 */
export function Canal({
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
