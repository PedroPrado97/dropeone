import type { NextConfig } from "next";

// "Número" desta versão do site. Muda a cada publicação na Vercel; o aviso
// "Nova versão disponível" (components/NovaVersao.tsx) compara com /api/versao.
const BUILD = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || `local-${Date.now()}`;

const nextConfig: NextConfig = { env: { NEXT_PUBLIC_BUILD: BUILD } };
export default nextConfig;
