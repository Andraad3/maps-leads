/**
 * Canais e tons vivem separados de lib/message.ts porque os componentes de
 * cliente precisam deles — e importar message.ts arrastaria o SDK da
 * Anthropic para dentro do bundle do navegador.
 */
export const CANAIS = ["whatsapp", "email", "instagram"] as const;
export const TONS = ["consultivo", "direto", "informal"] as const;

export type Canal = (typeof CANAIS)[number];
export type Tom = (typeof TONS)[number];

export const ROTULO_CANAL: Record<Canal, string> = {
  whatsapp: "WhatsApp",
  email: "E-mail",
  instagram: "Instagram",
};
