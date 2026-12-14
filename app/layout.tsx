import type { Metadata, Viewport } from "next";
import "./globals.css";
import NovaVersao from "@/components/NovaVersao";
import AvisoCookies from "@/components/AvisoCookies";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
const description = "Tarefas, notas, projetos, agenda e finanças num lugar só.";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "Drope One",
  description,
  openGraph: { title: "Drope One · Sua vida organizada", description, siteName: "Drope One", type: "website", locale: "pt_BR" },
  appleWebApp: { capable: true, title: "Drope One", statusBarStyle: "default" },
  twitter: { card: "summary_large_image", title: "Drope One · Sua vida organizada", description },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        {/* General Sans, the Drope Studio brand typeface, served by Fontshare */}
        <link rel="preconnect" href="https://api.fontshare.com" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600,700&display=swap" />
      </head>
      <body>{children}<NovaVersao /><AvisoCookies /></body>
    </html>
  );
}
