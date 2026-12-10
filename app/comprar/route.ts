// one.dropestudio.com.br/comprar → cria um link de pagamento só deste pedido e manda a pessoa para a InfinitePay.
// Depois de pagar, a InfinitePay devolve a pessoa para /cadastro.
export const dynamic = "force-dynamic";
// Se der erro, volta pra landing (o link fixo antigo tinha preço velho e não voltava pro cadastro).
const FALLBACK = "https://dropeone.dropestudio.com.br/?erro=pagamento#precos";

export async function GET(req: Request) {
  const plano = new URL(req.url).searchParams.get("plano") === "mensal" ? "mensal" : "anual";
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/compra`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
      body: JSON.stringify({ action: "link", plano }),
      cache: "no-store",
    });
    const j = await r.json();
    if (j?.url) return Response.redirect(j.url, 303);
  } catch { /* cai no link fixo */ }
  return Response.redirect(FALLBACK, 303);
}
