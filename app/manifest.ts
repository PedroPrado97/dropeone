import type { MetadataRoute } from "next";

// Deixa o Drope One "instalável": no celular vira um ícone na tela inicial e abre como app.
// No iPhone isso é obrigatório para receber os lembretes.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Drope One",
    short_name: "Drope One",
    description: "Sua vida organizada.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "pt-BR",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
