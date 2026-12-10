// one.dropestudio.com.br/comprar → cria um link de pagamento só deste pedido e manda a pessoa para a InfinitePay.
// Depois de pagar, a InfinitePay devolve a pessoa para /cadastro.
export const dynamic = "force-dynamic";
const FALLBACK = "https://link.infinitepay.io/drope97/VC1D-EnS1CCSyFP-19,90";

export async function GET() {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/compra`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
      body: JSON.stringify({ action: "link" }),
      cache: "no-store",
    });
    const j = await r.json();
    if (j?.url) return Response.redirect(j.url, 303);
  } catch { /* cai no link fixo */ }
  return Response.redirect(FALLBACK, 303);
}
