import Link from "next/link";

import type { GrupoDefinicoes } from "@/lib/emendas/ciclo/definicoes";

/** Uma linha nas Configurações: quais valores desta tela uma lei ainda pode mudar. */
export function LembreteADefinir({ ano, secao, grupos }: { ano: number; secao: "regras" | "limites"; grupos: GrupoDefinicoes[] }) {
  const daqui = grupos.map((g) => ({ nome: g.nome, itens: g.itens.filter((i) => i.href.endsWith(`s=${secao}`)) })).filter((g) => g.itens.length > 0);
  if (!daqui.length) return null;
  return (
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-950">
      Ainda pode mudar: {daqui.map((g) => `${g.itens.map((i) => i.titulo.toLowerCase()).join(", ")} (${g.nome})`).join("; ")}. Até lá, vale o que está aqui.{" "}
      <Link href={`/emendas/preparacao?ano=${ano}`} className="font-medium underline underline-offset-2">Ver na Preparação</Link>
    </p>
  );
}
