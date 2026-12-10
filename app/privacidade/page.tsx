import type { Metadata } from "next";
import Legal from "@/components/Legal";
import { privacy } from "@/lib/legal";

export const metadata: Metadata = { title: "Política de Privacidade · Drope One" };
export default function Page() {
  return <Legal title="Política de Privacidade" sections={privacy()} other={["/termos", "Termos de Uso"]} />;
}
