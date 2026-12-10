// Diz qual versão do site está no ar agora. Quem estiver com uma versão antiga aberta
// vê o aviso "Nova versão disponível" (components/NovaVersao.tsx).
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ v: process.env.NEXT_PUBLIC_BUILD }, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
