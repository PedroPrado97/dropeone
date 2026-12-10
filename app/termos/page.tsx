import type { Metadata } from "next";
import Legal from "@/components/Legal";
import { terms } from "@/lib/legal";

export const metadata: Metadata = { title: "Termos de Uso · Drope One" };
export default function Page() {
  return <Legal title="Termos de Uso" sections={terms()} other={["/privacidade", "Política de Privacidade"]} />;
}
