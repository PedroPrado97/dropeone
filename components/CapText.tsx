"use client";
import { useLayoutEffect, useRef, useState } from "react";

type Props = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "rows"> & {
  value: string;
  onChange: (v: string) => void;
};

/**
 * Campo de texto que cresce e quebra linha (em vez de esconder o resto numa linha só).
 * Usado na captura rápida e no assistente de Finanças: enquanto a pessoa dita no microfone,
 * ela vê o texto inteiro aparecendo. Enter envia o formulário; Shift+Enter pula linha.
 */
export function CapText({ value, onChange, className, onKeyDown, ...rest }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [tall, setTall] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = "auto";
    const line = parseFloat(getComputedStyle(el).lineHeight) || 24;
    el.style.height = el.scrollHeight + "px";
    setTall(el.scrollHeight > line * 1.6);
    el.scrollTop = el.scrollHeight; // mostra sempre as últimas palavras ditas
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }
      }}
      className={`captext${tall ? " tall" : ""}${className ? " " + className : ""}`}
      {...rest}
    />
  );
}
