/** Lugares reais do destino (servidor): OpenStreetMap (Nominatim + Overpass), grátis e sem chave.
 *  O Drope Travel recebe essa lista e só pode citar lugares dela, pra não misturar cidades. */

const UA = "DropeOne/1.0 (roteiros de viagem; contato pelo site)";
type Lugar = { name: string; kind: string; famous: boolean };
export type LugaresReais = { place: string; atracoes: Lugar[]; comida: Lugar[] };

const cache = new Map<string, { at: number; v: LugaresReais | null }>();
const DAY = 864e5;

const KIND: Record<string, string> = {
  attraction: "atração", museum: "museu", viewpoint: "mirante", gallery: "galeria", zoo: "zoológico", aquarium: "aquário", theme_park: "parque temático",
  monument: "monumento", castle: "castelo/forte", fort: "forte", church: "igreja", park: "parque", beach: "praia", market: "mercado", restaurant: "restaurante", cafe: "café",
};

async function geocode(q: string) {
  const u = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
  const r = await fetch(u, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(6000) });
  const j = (await r.json()) as { lat: string; lon: string; display_name: string; boundingbox: string[]; addresstype?: string }[];
  return j[0] ?? null;
}

/** Busca até ~40 atrações e ~15 lugares de comida com nome, perto do centro do destino. */
export async function lugaresReais(destino: string): Promise<LugaresReais | null> {
  const key = destino.trim().toLowerCase();
  if (!key) return null;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < DAY) return hit.v;
  let v: LugaresReais | null = null;
  try {
    const g = await geocode(destino);
    if (g) {
      const big = ["country", "state", "region"].includes(g.addresstype ?? "");
      const radius = big ? 25000 : 12000;
      const around = `(around:${radius},${g.lat},${g.lon})`;
      const q = `[out:json][timeout:20];(
        nwr["tourism"~"^(attraction|museum|viewpoint|gallery|zoo|aquarium|theme_park)$"]["name"]${around};
        nwr["historic"~"^(monument|castle|fort|church)$"]["name"]${around};
        nwr["natural"="beach"]["name"]${around};
        nwr["amenity"="marketplace"]["name"]${around};
        nwr["amenity"~"^(restaurant|cafe)$"]["name"]["wikidata"]${around};
      );out tags 400;`;
      const r = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST", headers: { "user-agent": UA, "content-type": "application/x-www-form-urlencoded" },
        body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(15000),
      });
      const j = (await r.json()) as { elements: { tags?: Record<string, string> }[] };
      const seen = new Set<string>();
      const atracoes: Lugar[] = [], comida: Lugar[] = [];
      for (const e of j.elements ?? []) {
        const t = e.tags ?? {}; const name = t["name:pt"] || t.name;
        if (!name || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const raw = t.amenity === "marketplace" ? "market" : t.natural === "beach" ? "beach" : t.tourism || t.historic || t.amenity || "attraction";
        const l = { name, kind: KIND[raw] ?? raw, famous: !!(t.wikipedia || t.wikidata) };
        (t.amenity === "restaurant" || t.amenity === "cafe" ? comida : atracoes).push(l);
      }
      const rank = (a: Lugar, b: Lugar) => Number(b.famous) - Number(a.famous);
      v = { place: g.display_name, atracoes: atracoes.sort(rank).slice(0, 45), comida: comida.sort(rank).slice(0, 15) };
      if (!v.atracoes.length) v = null;
    }
  } catch (e) { console.error("lugares reais", e); }
  cache.set(key, { at: Date.now(), v });
  return v;
}

export function lugaresTexto(v: LugaresReais) {
  const fmt = (l: Lugar) => `- ${l.name} (${l.kind}${l.famous ? ", famoso" : ""})`;
  return `LUGARES REAIS DO DESTINO (fonte: OpenStreetMap, ${v.place}):
Atrações:
${v.atracoes.map(fmt).join("\n")}
${v.comida.length ? `Comida:\n${v.comida.map(fmt).join("\n")}` : "Comida: nenhum restaurante confirmado na lista."}

REGRA OBRIGATÓRIA: cite SOMENTE atrações e restaurantes desta lista, com o nome exatamente como está. Não use nenhum lugar de outra cidade nem invente nomes. Prefira os marcados como "famoso". Para comida fora da lista, indique só o tipo de prato e a região (ex.: "restaurante de comida típica perto do Pelourinho"). Se a lista não tiver algo que a pessoa pediu, diga com honestidade.`;
}

/** Acha o destino na primeira mensagem (formulário: "- Pra onde: ..."). */
export function destinoDe(text: string) {
  return text.match(/^- Pra onde: (.+)$/m)?.[1]?.trim() ?? null;
}
