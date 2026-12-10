"use client";
import { parseMoney } from "@/lib/finance";

/** Campo de dinheiro: digita do jeito que quiser (2000, 8,97…) e, ao sair do campo, vira "R$ 2.000,00". */
export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Dinheiro(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input {...props} inputMode="decimal" autoComplete="off"
      onFocus={(e) => { const n = parseMoney(e.target.value); if (n != null && e.target.value.includes("R$")) setNative(e.target, n.toFixed(2).replace(".", ",")); props.onFocus?.(e); }}
      onBlur={(e) => { const n = parseMoney(e.target.value); if (n != null) setNative(e.target, brl(n)); props.onBlur?.(e); }} />
  );
}

/** Troca o valor e avisa o React (dispara o onChange de quem usa o campo). */
function setNative(el: HTMLInputElement, v: string) {
  if (el.value === v) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}
