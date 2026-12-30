"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";

import { toast } from "@/lib/toast";

/** Quem abre uma tela de gestão sem permissão volta ao início do módulo com `?aviso=restrito`: aqui isso vira uma explicação (e some da URL). */
export function AvisoRestrito() {
  const restrito = useSearchParams().get("aviso") === "restrito";
  React.useEffect(() => {
    if (!restrito) return;
    toast("info", "Essa tela é de quem administra o módulo. Se você precisa dela, fale com o gestor ou envie um feedback pelo megafone.");
    const u = new URL(window.location.href);
    u.searchParams.delete("aviso");
    window.history.replaceState(null, "", u.pathname + u.search);
  }, [restrito]);
  return null;
}
