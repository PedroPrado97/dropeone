import type { Metadata } from "next";
import CriarConta from "@/components/CriarConta";

// Teste grátis de 7 dias: e-mail → código → senha, sem pagamento (1 teste por e-mail).
export const metadata: Metadata = { title: "Teste grátis · Drope One" };
export default function Page() { return <CriarConta teste />; }
