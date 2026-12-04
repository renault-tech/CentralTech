"use client";

import * as React from "react";

import { mascararCnpjDigitando, mascararCpfDigitando, problemaDoDocumento } from "@/lib/emendas/documentos";
import { cn } from "@/lib/utils";

/**
 * Campo de CNPJ ou CPF: formata enquanto digita, não aceita letras nem passar do tamanho e mostra o que falta (ou que o dígito
 * verificador não confere). Também marca o campo como inválido para o formulário (`setCustomValidity`), então um <form> com
 * botão de envio não deixa gravar CNPJ incompleto. Quem salva por clique usa `problemaDoDocumento` antes de gravar.
 */
export function CampoDocumento({
  tipo,
  value,
  onChange,
  className,
  required,
  "aria-label": ariaLabel,
  placeholder,
}: {
  tipo: "cnpj" | "cpf";
  value: string;
  onChange: (valor: string) => void;
  className?: string;
  required?: boolean;
  "aria-label"?: string;
  placeholder?: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const [tocado, setTocado] = React.useState(false);
  const problema = problemaDoDocumento(tipo, value);
  const idAviso = React.useId();

  React.useEffect(() => {
    ref.current?.setCustomValidity(problema ?? "");
  }, [problema]);

  const mascara = tipo === "cnpj" ? mascararCnpjDigitando : mascararCpfDigitando;
  const mostrar = problema && (tocado || value.replace(/\D/g, "").length === (tipo === "cnpj" ? 14 : 11));
  return (
    <>
      <input
        ref={ref}
        className={cn(className, mostrar && "border-red-500")}
        inputMode="numeric"
        autoComplete="off"
        maxLength={tipo === "cnpj" ? 18 : 14}
        required={required}
        aria-label={ariaLabel}
        aria-invalid={mostrar ? true : undefined}
        aria-describedby={mostrar ? idAviso : undefined}
        placeholder={placeholder ?? (tipo === "cnpj" ? "00.000.000/0000-00" : "000.000.000-00")}
        value={mascara(value)}
        onChange={(e) => onChange(mascara(e.target.value))}
        onBlur={() => setTocado(true)}
      />
      {mostrar && (
        <span id={idAviso} role="alert" className="text-xs font-normal text-red-700">
          {problema}
        </span>
      )}
    </>
  );
}
