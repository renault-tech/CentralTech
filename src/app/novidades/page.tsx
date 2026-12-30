import { ChevronDown } from "lucide-react";
import { redirect } from "next/navigation";

import { CabecalhoHub } from "@/components/layout/cabecalho-hub";
import { TituloCentral } from "@/components/layout/titulo-central";
import { MostrarMais } from "@/components/modulo/mostrar-mais";
import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { obterUsuarioAtual } from "@/lib/auth/perfil";
import { NOVIDADES, novidadesPorMes } from "@/lib/novidades";

export const dynamic = "force-dynamic";

const dia = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

/** O que mudou, mês a mês. O mês mais recente abre sozinho; os outros abrem quando a pessoa quiser. */
export default async function PaginaNovidades() {
  const usuario = await obterUsuarioAtual();
  if (!usuario) redirect("/login");
  const meses = novidadesPorMes(NOVIDADES);
  return (
    <div className="min-h-dvh bg-slate-50">
      <CabecalhoHub usuario={usuario} />
      <main id="conteudo" className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
        <TituloCentral titulo="Novidades" info="O que mudou na plataforma, do mais recente ao mais antigo." />
        <div className="flex flex-col gap-3">
          {meses.map((m, i) => (
            <details key={m.chave} open={i === 0} className="group/mes overflow-hidden rounded-xl border border-slate-200 bg-white">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-2 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
                <h2 className="flex-1 text-[0.9375rem] font-semibold text-cataguases-marinho first-letter:uppercase">{m.nome}</h2>
                <span className="text-xs tabular-nums text-slate-600">{m.itens.length === 1 ? "1 mudança" : `${m.itens.length} mudanças`}</span>
                <ChevronDown aria-hidden className="h-4 w-4 text-slate-500 transition-transform group-open/mes:rotate-180 motion-reduce:transition-none" />
              </summary>
              <MostrarMais inicial={20} passo={40} nome="mudanças" className="divide-y divide-slate-200/70 border-t border-slate-200">
                {m.itens.map((n) => (
                  <li key={n.data + n.titulo}>
                    <details className="group/item">
                      <summary className="flex cursor-pointer list-none items-baseline gap-3 px-4 py-2.5 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
                        <time dateTime={n.data} className="w-9 flex-none text-xs tabular-nums text-slate-600">{dia(n.data)}</time>
                        <span className="min-w-0 flex-1 text-sm font-medium leading-snug text-cataguases-marinho">{n.titulo}</span>
                        <ChevronDown aria-hidden className="h-3.5 w-3.5 flex-none self-center text-slate-400 transition-transform group-open/item:rotate-180 motion-reduce:transition-none" />
                      </summary>
                      <p className="max-w-[72ch] pb-3.5 pl-[4rem] pr-4 text-sm leading-relaxed text-slate-700 sm:pl-[4.25rem]">{n.descricao}</p>
                    </details>
                  </li>
                ))}
              </MostrarMais>
            </details>
          ))}
        </div>
      </main>
      <VoltarAoTopo />
    </div>
  );
}
