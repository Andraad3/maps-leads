/**
 * Não existe forma de confirmar que um número tem WhatsApp sem a API oficial
 * da Meta. O que dá para fazer é distinguir dois estados honestos:
 *
 *   confirmado  — link wa.me achado no próprio site do negócio
 *   provável    — número brasileiro no formato de celular (DDD + 9 + 8 díg.)
 *
 * O link wa.me é gerado nos dois casos; a UI é que rotula a diferença.
 */

export type Whatsapp = {
  numero: string | null;
  url: string | null;
  confirmado: boolean;
};

/**
 * Normaliza para E.164 sem "+". Aceita o internationalPhoneNumber do Places
 * ("+55 79 99999-8888") e números nacionais soltos.
 */
export function normalizarBR(telefone: string): string | null {
  const d = telefone.replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return d;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return null;
}

/** Celular brasileiro: 55 + DDD (2) + 9 + 8 dígitos = 13. */
export function ehCelularBR(e164: string): boolean {
  return e164.length === 13 && e164.startsWith("55") && e164[4] === "9";
}

export function resolverWhatsapp(
  telefoneE164: string | null,
  whatsappDoSite: string | null,
): Whatsapp {
  if (whatsappDoSite) {
    return {
      numero: whatsappDoSite,
      url: `https://wa.me/${whatsappDoSite}`,
      confirmado: true,
    };
  }

  if (telefoneE164) {
    const n = normalizarBR(telefoneE164);
    if (n && ehCelularBR(n)) {
      return { numero: n, url: `https://wa.me/${n}`, confirmado: false };
    }
  }

  return { numero: null, url: null, confirmado: false };
}

/** Link wa.me já com a mensagem preenchida. */
export function linkComMensagem(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
