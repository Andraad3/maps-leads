import * as cheerio from "cheerio";

const TIMEOUT_MS = 10_000;
const UA =
  "Mozilla/5.0 (compatible; MapsLeadsBot/1.0; auditoria de presenca digital)";

const TTFB_LENTO_MS = 1_500;
const TOTAL_LENTO_MS = 4_000;
/**
 * Só conta como peso quando é absurdo. Sites modernos (React/Next) mandam
 * HTML grande e carregam rápido — medir tamanho como se fosse lentidão
 * marcava vercel.com como lento com TTFB de 122ms.
 */
const HTML_ABSURDO_BYTES = 1_500_000;

/** Frases que denunciam domínio parqueado ou site que nunca saiu do lugar. */
const MARCADORES_PARQUEADO = [
  "domínio à venda",
  "dominio a venda",
  "this domain is for sale",
  "buy this domain",
  "em construção",
  "em construcao",
  "under construction",
  "site em manutenção",
  "coming soon",
  "página não encontrada",
  "default web site page",
  "apache2 ubuntu default page",
  "welcome to nginx",
  "index of /",
];

export type Auditoria = {
  url: string;
  /** URL final após redirects — revela http->https e domínio trocado. */
  urlFinal: string | null;
  alcancavel: boolean;
  status: number | null;
  erro: string | null;
  https: boolean;
  /** true quando o http:// redireciona sozinho para https. */
  redirecionaParaHttps: boolean;
  temViewport: boolean;
  parqueado: boolean;
  ttfbMs: number | null;
  totalMs: number | null;
  htmlBytes: number | null;
  lento: boolean;
  htmlPesado: boolean;
  titulo: string | null;
  instagram: string | null;
  facebook: string | null;
  email: string | null;
  /** Número (E.164 sem +) achado num link wa.me do próprio site. */
  whatsappDoSite: string | null;
  temFormulario: boolean;
  checadoEm: string;
};

function vazia(url: string, extra: Partial<Auditoria> = {}): Auditoria {
  return {
    url,
    urlFinal: null,
    alcancavel: false,
    status: null,
    erro: null,
    https: false,
    redirecionaParaHttps: false,
    temViewport: false,
    parqueado: false,
    ttfbMs: null,
    totalMs: null,
    htmlBytes: null,
    lento: false,
    htmlPesado: false,
    titulo: null,
    instagram: null,
    facebook: null,
    email: null,
    whatsappDoSite: null,
    temFormulario: false,
    checadoEm: new Date().toISOString(),
    ...extra,
  };
}

function normalizar(url: string): string | null {
  const limpa = url.trim();
  if (!limpa) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(limpa) ? limpa : `https://${limpa}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

type Resposta = {
  res: Response;
  html: string;
  ttfbMs: number;
  totalMs: number;
  bytes: number;
};

async function baixar(url: string): Promise<Resposta> {
  const t0 = Date.now();
  const res = await fetch(url, {
    redirect: "follow",
    headers: { "User-Agent": UA, Accept: "text/html,*/*" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const ttfbMs = Date.now() - t0;
  const buf = await res.arrayBuffer();
  const totalMs = Date.now() - t0;
  return {
    res,
    html: new TextDecoder("utf-8").decode(buf),
    ttfbMs,
    totalMs,
    bytes: buf.byteLength,
  };
}

/**
 * Audita o site de um negócio. Nunca lança: uma falha de rede É o
 * resultado — é justamente o sinal mais valioso que a ferramenta procura.
 */
export async function auditarSite(urlBruta: string): Promise<Auditoria> {
  const url = normalizar(urlBruta);
  if (!url) return vazia(urlBruta, { erro: "URL inválida" });

  const httpsUrl = url.replace(/^http:/i, "https:");

  let r: Resposta;
  let https = true;
  let redirecionaParaHttps = false;

  try {
    r = await baixar(httpsUrl);
  } catch (e) {
    // O https falhou (certificado inválido, sem TLS, host fora do ar).
    // Tentar o http diz se o site existe e simplesmente não tem SSL —
    // distinção que muda o discurso da abordagem.
    const erroHttps = descreverErro(e);
    try {
      r = await baixar(url.replace(/^https:/i, "http:"));
      https = r.res.url.startsWith("https:");
      redirecionaParaHttps = https;
    } catch {
      return vazia(url, { erro: erroHttps });
    }
  }

  const { res, html, ttfbMs, totalMs, bytes } = r;
  const urlFinal = res.url || httpsUrl;
  https = urlFinal.startsWith("https:");
  if (!httpsUrl.startsWith("http:") && https) redirecionaParaHttps = true;

  if (!res.ok) {
    return vazia(url, {
      urlFinal,
      status: res.status,
      https,
      ttfbMs,
      totalMs,
      htmlBytes: bytes,
      erro: `HTTP ${res.status}`,
    });
  }

  const $ = cheerio.load(html);
  const texto = $("body").text().toLowerCase().slice(0, 4000);
  const titulo = $("title").first().text().trim() || null;

  const viewport = $('meta[name="viewport"]').attr("content");
  const temViewport = Boolean(viewport && viewport.trim().length > 0);

  const alvo = `${titulo?.toLowerCase() ?? ""} ${texto}`;
  const parqueado =
    MARCADORES_PARQUEADO.some((m) => alvo.includes(m)) || texto.length < 60;

  const hrefs = $("a[href]")
    .map((_, el) => $(el).attr("href") ?? "")
    .get();
  const alvoLinks = `${hrefs.join(" ")} ${html}`;

  // Lentidão é uma medida de tempo. O tamanho vira sinal separado.
  const lento = ttfbMs > TTFB_LENTO_MS || totalMs > TOTAL_LENTO_MS;
  const htmlPesado = bytes > HTML_ABSURDO_BYTES;

  return {
    url,
    urlFinal,
    alcancavel: true,
    status: res.status,
    erro: null,
    https,
    redirecionaParaHttps,
    temViewport,
    parqueado,
    ttfbMs,
    totalMs,
    htmlBytes: bytes,
    lento,
    htmlPesado,
    titulo,
    instagram: acharInstagram(alvoLinks),
    facebook: acharFacebook(alvoLinks),
    email: acharEmail(alvoLinks),
    whatsappDoSite: acharWhatsapp(alvoLinks),
    temFormulario: $("form").length > 0,
    checadoEm: new Date().toISOString(),
  };
}

/** Caminhos do Instagram que não são o perfil do negócio. */
const IG_RESERVADOS = new Set([
  "p", "reel", "reels", "explore", "stories", "tv", "accounts",
  "about", "developer", "legal", "directory", "sharer", "share",
]);

function acharInstagram(texto: string): string | null {
  const re = /instagram\.com\/([A-Za-z0-9._]{1,30})/gi;
  for (const m of texto.matchAll(re)) {
    const handle = m[1];
    if (IG_RESERVADOS.has(handle.toLowerCase())) continue;
    return `https://instagram.com/${handle}`;
  }
  return null;
}

const FB_RESERVADOS = new Set([
  "sharer", "share", "plugins", "tr", "dialog", "profile.php", "pages",
]);

function acharFacebook(texto: string): string | null {
  const re = /facebook\.com\/([A-Za-z0-9._-]{1,50})/gi;
  for (const m of texto.matchAll(re)) {
    const handle = m[1];
    if (FB_RESERVADOS.has(handle.toLowerCase())) continue;
    return `https://facebook.com/${handle}`;
  }
  return null;
}

function acharWhatsapp(texto: string): string | null {
  const m = texto.match(
    /(?:wa\.me\/|(?:api|web)\.whatsapp\.com\/send\/?\?phone=)(\+?\d{10,15})/i,
  );
  if (!m) return null;
  const d = m[1].replace(/\D/g, "");
  return d.startsWith("55") ? d : `55${d}`;
}

function acharEmail(texto: string): string | null {
  const mailto = texto.match(
    /mailto:([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i,
  );
  if (mailto) return mailto[1].toLowerCase();
  const solto = texto.match(
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(?:com|com\.br|br|net|org|io)\b/i,
  );
  // Descarta o que claramente pertence ao construtor do site, não ao negócio.
  if (solto && !/(example|sentry|wixpress|@2x|\.png|\.jpg)/i.test(solto[0])) {
    return solto[0].toLowerCase();
  }
  return null;
}

function descreverErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  const causa =
    e instanceof Error && e.cause instanceof Error ? e.cause.message : "";
  const todo = `${msg} ${causa}`;
  if (/timeout|aborted|TimeoutError/i.test(todo)) return "Não respondeu (timeout)";
  if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(todo)) return "Domínio não resolve (DNS)";
  if (/ECONNREFUSED/i.test(todo)) return "Conexão recusada";
  if (/CERT|SSL|TLS|certificate|DEPTH_ZERO|ERR_TLS/i.test(todo)) return "Certificado SSL inválido";
  if (/ECONNRESET/i.test(todo)) return "Conexão interrompida";
  return causa || msg;
}

/**
 * Roda as auditorias com concorrência limitada. Sem o limite, 60 fetches
 * simultâneos afogam o event loop e os timeouts começam a mentir.
 */
export async function auditarEmLote<T>(
  itens: T[],
  urlDe: (item: T) => string,
  aoTerminar: (item: T, auditoria: Auditoria) => Promise<void>,
  concorrencia = 8,
): Promise<void> {
  let i = 0;
  const trabalhador = async () => {
    while (i < itens.length) {
      const item = itens[i++];
      const auditoria = await auditarSite(urlDe(item));
      await aoTerminar(item, auditoria);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concorrencia, itens.length) }, trabalhador),
  );
}
