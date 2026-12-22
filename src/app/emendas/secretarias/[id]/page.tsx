import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import { BotaoExportarPrevia } from "@/components/modulo/previa-exportacao";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, ListFilter } from "lucide-react";

import { BotaoImprimir } from "@/components/emendas/botao-imprimir";
import { LinhaLink } from "@/components/emendas/linha-link";
import { BarraEtapas, Chip, LinkVoltar, SeloEtapa } from "@/components/emendas/ui";
import { listarEmendasEmCache, obterCatalogoEtapas, resolverExercicio } from "@/lib/emendas/dados";
import { COR_DINHEIRO } from "@/lib/emendas/cores-financeiras";
import { baseDeExecucao } from "@/lib/emendas/estado-financeiro";
import { brl, dataBr, pct } from "@/lib/emendas/regras";
import { dataNoFuso } from "@/lib/fuso";

export const dynamic = "force-dynamic";

const CORES = ["#0C1D33", "#6B4FBB", "#2563A8", "#16A34A", "#E9A63B", "#C63B22", "#0D9488", "#94A3B8", "#9479DD", "#475569", "#B45309", "#7C3AED", "#0369A1", "#65A30D"];

export default async function PaginaSecretaria({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ano?: string }> }) {
  const [{ id }, { ano }] = await Promise.all([params, searchParams]);
  const { exercicio } = await resolverExercicio(ano);
  if (!exercicio) notFound();
  const [todas, catalogo] = await Promise.all([listarEmendasEmCache(exercicio.ano), obterCatalogoEtapas()]);

  const dela = todas.filter((e) => e.secretaria_id === id).sort((a, b) => a.numero - b.numero);
  if (dela.length === 0) notFound();
  const nome = dela[0].secretaria_nome;
  const validas = dela.filter((e) => e.situacao !== "cancelada");
  const total = validas.reduce((t, e) => t + e.valor, 0);
  const b = baseDeExecucao(validas);
  const saude = validas.filter((e) => e.saude).reduce((t, e) => t + e.valor, 0);

  const porVereador = new Map<string, { nome: string; total: number }>();
  for (const e of validas) {
    const atual = porVereador.get(e.vereador_id) ?? { nome: e.vereador_nome, total: 0 };
    atual.total += e.valor;
    porVereador.set(e.vereador_id, atual);
  }
  const distrib = Array.from(porVereador.entries()).map(([vid, v]) => ({ id: vid, ...v })).sort((a, b) => b.total - a.total);

  const medidores = [
    { rotulo: "A executar", valor: brl(b.valor), de: "", w: total ? b.valor / total : 0, cor: COR_DINHEIRO.indicado, apoio: `${b.impedidas ? `indicado ${brl(total)} menos ${b.impedidas} impedida${b.impedidas > 1 ? "s" : ""}` : `${validas.length} emendas`}${saude > 0 ? ` · ${brl(saude)} em Saúde` : ""}` },
    { rotulo: "Empenhado", valor: pct(b.pctEmpenhado), de: brl(b.empenhado), w: b.pctEmpenhado, cor: COR_DINHEIRO.empenhado, apoio: "do valor a executar" },
    { rotulo: "Pago", valor: pct(b.pctPago), de: brl(b.pago), w: b.pctPago, cor: COR_DINHEIRO.pago, apoio: `${validas.filter((e) => e.pago > 0).length} de ${validas.length} emendas com pagamento` },
    { rotulo: "Falta empenhar", valor: pct(b.valor ? b.faltaEmpenhar / b.valor : 0), de: brl(b.faltaEmpenhar), w: b.valor ? b.faltaEmpenhar / b.valor : 0, cor: COR_DINHEIRO.semEmpenhar, apoio: "sem contar as impedidas" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <LinkVoltar href={`/emendas/secretarias?ano=${exercicio.ano}`}>Todas as secretarias</LinkVoltar>

      <p className="hidden text-xs text-slate-600 print:block">
        Central Cataguases · Emendas Impositivas · Relatório emitido em {dataBr(dataNoFuso(new Date()))}
      </p>
      <section className="relative flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#0C1D33,#132C4C_55%,#0E2440)] px-6 py-6 text-white print:bg-none print:px-0 print:text-cataguases-marinho">
        <div>
          <span className="mb-3 block h-[3px] w-9 rounded-full bg-cataguases-dourado" aria-hidden />
          <p className="text-[0.8125rem] text-slate-300 print:text-slate-600">Secretaria · Exercício {exercicio.ano}</p>
          <h1 className="mt-1 text-2xl font-semibold">{nome}</h1>
          <p className="mt-1 text-sm text-slate-300 print:text-slate-600">
            {dela.length} emendas · {brl(total)} indicados
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link
            href={`/emendas/lista?ano=${exercicio.ano}&s=${id}`}
            className="inline-flex min-h-9 py-1 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 text-sm text-white hover:bg-white/15"
          >
            <ListFilter className="h-4 w-4" aria-hidden /> Abrir na lista
          </Link>
          <BotaoImprimir className="inline-flex min-h-9 py-1 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 text-sm text-white hover:bg-white/15" />
          <BotaoExportarPrevia
            url={`/emendas/exportar?ano=${exercicio.ano}&s=${id}`}
            titulo="Emendas (Excel)"
            className="inline-flex min-h-9 py-1 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 text-sm text-white hover:bg-white/15"
          >
            <Download className="h-4 w-4" aria-hidden /> Exportar Excel
          </BotaoExportarPrevia>
        </div>
      </section>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3">
        {medidores.map((m) => (
          <div key={m.rotulo} className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 [break-inside:avoid]">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{m.rotulo}</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-cataguases-marinho">{m.valor}</span>
              <span className="text-[0.8125rem] text-slate-600">{m.de}</span>
            </div>
            <div className="relative h-2.5 rounded-full bg-slate-100">
              <div className="emd-preenche h-2.5 rounded-full" style={{ width: `${Math.min(1, m.w) * 100}%`, backgroundColor: m.cor }} />
            </div>
            <span className="text-xs text-slate-500">{m.apoio}</span>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 [break-inside:avoid]">
        <h2 className="mb-3 text-[0.9375rem] font-semibold text-cataguases-marinho">Quem indicou</h2>
        <div className="flex h-6 overflow-hidden rounded-md" aria-hidden>
          {distrib.map((d, i) => (
            <span key={d.id} title={d.nome} style={{ width: `${(d.total / (total || 1)) * 100}%`, backgroundColor: CORES[i % CORES.length] }} className="emd-preenche border-r-2 border-white last:border-0" />
          ))}
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {distrib.map((d, i) => (
            <li key={d.id} className="flex items-center gap-2 text-[0.8125rem]">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CORES[i % CORES.length] }} aria-hidden />
              <span className="flex-1">{d.nome}</span>
              <strong className="tabular-nums">
                {brl(d.total)} · {pct(d.total / (total || 1), 0)}
              </strong>
            </li>
          ))}
        </ul>
      </section>

      <TabelaAdaptavel ate="larga" className="rounded-xl border border-slate-200 bg-white">
        <h2 className="px-5 pb-2 pt-4 text-[0.9375rem] font-semibold text-cataguases-marinho">Emendas da secretaria</h2>
        <table className="w-full border-collapse text-[0.8125rem]">
          <thead>
            <tr className="bg-slate-50 text-left text-slate-600">
              <th scope="col" className="px-4 py-2 font-medium">Nº</th>
              <th scope="col" className="px-4 py-2 font-medium">Objeto</th>
              <th scope="col" className="px-4 py-2 font-medium">Vereador</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Valor</th>
              <th scope="col" className="w-52 px-4 py-2 font-medium">Andamento</th>
            </tr>
          </thead>
          <tbody>
            {dela.map((e) => (
              <LinhaLink key={e.id} href={`/emendas/${e.id}`} className="border-t border-slate-100 align-top [break-inside:avoid]">
                <td className="px-4 py-2.5 font-mono text-slate-500">{e.numero}</td>
                <td className="px-4 py-2.5">
                  <Link href={`/emendas/${e.id}`} className="font-medium text-cataguases-marinho hover:underline">
                    {e.objeto}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-slate-600">
                    {e.beneficiario_nome}
                    {e.saude && <Chip tom="saude">Saúde</Chip>}
                  </div>
                </td>
                <td className="px-4 py-2.5">{e.vereador_nome}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">{brl(e.valor)}</td>
                <td className="px-4 py-2.5">
                  <BarraEtapas modalidade={e.modalidade} etapa={e.etapa} situacao={e.situacao} catalogo={catalogo} />
                  <div className="mt-1.5">
                    <SeloEtapa etapa={e.etapa} situacao={e.situacao} catalogo={catalogo} />
                  </div>
                </td>
              </LinhaLink>
            ))}
          </tbody>
        </table>
      </TabelaAdaptavel>
    </div>
  );
}
