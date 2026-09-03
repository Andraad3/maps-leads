const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";

/**
 * Campos pedidos ao Places. Atenção ao custo: nationalPhoneNumber,
 * websiteUri, rating e userRatingCount pertencem ao SKU "Text Search
 * Enterprise" ($35/1.000 após 1.000 chamadas grátis/mês), e a cobrança é
 * sempre pelo SKU mais alto presente no request. Tirar um campo Enterprise
 * só barateia se TODOS saírem — o que aqui inviabilizaria a ferramenta.
 */
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "places.businessStatus",
  "places.googleMapsUri",
  "places.location",
  "places.primaryTypeDisplayName",
  "nextPageToken",
].join(",");

/** O teto da API é 60 resultados: 3 páginas de 20. */
const MAX_PAGES = 3;

type PlacesResponse = {
  places?: RawPlace[];
  nextPageToken?: string;
};

type RawPlace = {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  googleMapsUri?: string;
  location?: { latitude?: number; longitude?: number };
  primaryTypeDisplayName?: { text?: string };
};

export type Negocio = {
  placeId: string;
  nome: string;
  endereco: string | null;
  categoria: string | null;
  telefone: string | null;
  telefoneE164: string | null;
  site: string | null;
  rating: number | null;
  avaliacoes: number | null;
  businessStatus: string | null;
  mapsUrl: string | null;
  lat: number | null;
  lng: number | null;
};

export type ResultadoBusca = {
  negocios: Negocio[];
  /** Chamadas gastas — cada uma conta contra o free tier mensal. */
  apiCalls: number;
};

export class PlacesError extends Error {}

function mapear(p: RawPlace): Negocio {
  return {
    placeId: p.id,
    nome: p.displayName?.text ?? "(sem nome)",
    endereco: p.formattedAddress ?? null,
    categoria: p.primaryTypeDisplayName?.text ?? null,
    telefone: p.nationalPhoneNumber ?? null,
    telefoneE164: p.internationalPhoneNumber?.replace(/[^\d+]/g, "") ?? null,
    site: p.websiteUri ?? null,
    rating: p.rating ?? null,
    avaliacoes: p.userRatingCount ?? null,
    businessStatus: p.businessStatus ?? null,
    mapsUrl: p.googleMapsUri ?? null,
    lat: p.location?.latitude ?? null,
    lng: p.location?.longitude ?? null,
  };
}

/**
 * Busca negócios no Google Places. Pagina até o teto de 60 resultados.
 */
export async function buscarNegocios(
  nicho: string,
  cidade: string,
): Promise<ResultadoBusca> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    throw new PlacesError(
      "GOOGLE_MAPS_API_KEY não configurada. Crie a chave no Google Cloud Console com a Places API (New) ativada e cole no .env.",
    );
  }

  const textQuery = `${nicho} em ${cidade}`;
  const negocios: Negocio[] = [];
  const vistos = new Set<string>();
  let pageToken: string | undefined;
  let apiCalls = 0;

  for (let pagina = 0; pagina < MAX_PAGES; pagina++) {
    const body: Record<string, unknown> = {
      textQuery,
      languageCode: "pt-BR",
      regionCode: "BR",
      pageSize: 20,
    };
    if (pageToken) body.pageToken = pageToken;

    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": FIELD_MASK,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    apiCalls++;

    if (!res.ok) {
      const detalhe = await res.text().catch(() => "");
      throw new PlacesError(
        `Places respondeu ${res.status}. ${resumirErro(detalhe)}`,
      );
    }

    const data = (await res.json()) as PlacesResponse;
    for (const place of data.places ?? []) {
      // A paginação do Places ocasionalmente repete um resultado na virada.
      if (!place.id || vistos.has(place.id)) continue;
      vistos.add(place.id);
      negocios.push(mapear(place));
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  return { negocios, apiCalls };
}

function resumirErro(corpo: string): string {
  try {
    const j = JSON.parse(corpo) as { error?: { message?: string } };
    return j.error?.message ?? corpo.slice(0, 300);
  } catch {
    return corpo.slice(0, 300);
  }
}
