import type { Metadata } from "next";
import CriarConta from "@/components/CriarConta";

export const metadata: Metadata = { title: "Criar conta · Drope One" };
export default function Page() { return <CriarConta />; }
