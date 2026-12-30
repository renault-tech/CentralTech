import Link from "next/link";
import { Download, ListFilter } from "lucide-react";

import { BotaoImprimir } from "@/components/emendas/botao-imprimir";
import { LinhaLink } from "@/components/emendas/linha-link";
import { BarraEtapas, Chip, LinkVoltar, SeloEtapa, Vazio } from "@/components/emendas/ui";
import { BotaoExportarPrevia } from "@/components/modulo/previa-exportacao";
import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import { CLASSE_BOTAO_SECUNDARIO } from "@/components/modulo/ui";
import { brl, dataBr, pct, type CatalogoEtapas } from "@/lib/emendas/regras";
import { dataNoFuso } from "@/lib/fuso";
import type { EmendaResumo } from "@/types/emendas";

const CORES = ["#0C1D33", "#6B4FBB", "#2563A8", "#16A34A", "#E9A63B", "#C63B22", "#0D9488", "#94A3B8", "#9479DD", "#475569", "#B45309", "#7C3AED", "#0369A1", "#65A30D"];

export type Medidor = { rotulo: string; valor: string; de?: string; /** 0 a 1 */ w: number; cor: string; apoio: string; /** Marca de limite na barra (0 a 1). */ marca?: number };

/**
 * Página de um grupo de emendas (vereador ou secretaria): números, divisão do valor e a lista. Uma só, para as duas telas mostrarem
 * as mesmas contas do mesmo jeito. Também é o relatório impresso (o título em texto só aparece na impressão).
 */
export function FichaGrupo({
  titulo,
  selo,
  voltar,
  resumo,
  ano,
  filtro,
  medidores,
  divisao,
  emendas,
  outraColuna,
  catalogo,
  vazio,
}: {
  titulo: string;
  selo?: string;
  voltar: { href: string; rotulo: string };
  resumo: string;
  ano: number;
  /** Recorte na lista e na exportação: `v=<id>` ou `s=<id>`. */
  filtro: string;
  medidores: Medidor[];
  divisao: { titulo: string; itens: { chave: string; nome: string; total: number }[] };
  emendas: EmendaResumo[];
  outraColuna: { rotulo: string; valor: (e: EmendaResumo) => string };
  catalogo: CatalogoEtapas;
  vazio: string;
}) {
  const total = divisao.itens.reduce((t, d) => t + d.total, 0) || 1;
  return (
    <div className="flex flex-col gap-3">
      <TituloNoCabecalho titulo={titulo} selo={selo} />
      <div className="hidden print:block">
        <p className="text-xs text-slate-600">Central Cataguases · Emendas Impositivas · Relatório emitido em {dataBr(dataNoFuso(new Date()))}</p>
        <p className="mt-1 text-2xl font-semibold text-cataguases-marinho">{titulo}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <LinkVoltar href={voltar.href}>{voltar.rotulo}</LinkVoltar>
          <p className="text-sm text-slate-700">
            <strong className="font-semibold text-cataguases-marinho sm:hidden">{titulo} · </strong>
            {resumo}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link href={`/emendas/lista?ano=${ano}&${filtro}`} className={CLASSE_BOTAO_SECUNDARIO}>
            <ListFilter className="h-4 w-4" aria-hidden /> Abrir na lista
          </Link>
          <BotaoImprimir className={CLASSE_BOTAO_SECUNDARIO} />
          <BotaoExportarPrevia url={`/emendas/exportar?ano=${ano}&${filtro}`} titulo="Emendas (Excel)" className={CLASSE_BOTAO_SECUNDARIO}>
            <Download className="h-4 w-4" aria-hidden /> Exportar Excel
          </BotaoExportarPrevia>
        </div>
      </div>

      {emendas.length === 0 ? (
        <Vazio>{vazio}</Vazio>
      ) : (
        <>
          <section aria-label="Números" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
            {medidores.map((m) => (
              <div key={m.rotulo} className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 [break-inside:avoid]">
                <span className="text-xs font-medium text-slate-600">{m.rotulo}</span>
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-lg font-semibold leading-tight tabular-nums text-cataguases-marinho">{m.valor}</span>
                  <span className="text-[0.8125rem] tabular-nums text-slate-600">{m.de}</span>
                </div>
                <div className="relative h-1.5 rounded-full bg-slate-100">
                  <div className="emd-preenche h-1.5 rounded-full" style={{ width: `${Math.min(1, m.w) * 100}%`, backgroundColor: m.cor }} />
                  {m.marca !== undefined && <span className="absolute -top-1 h-3.5 w-0.5 bg-cataguases-marinho" style={{ left: `${m.marca * 100}%` }} aria-hidden />}
                </div>
                <span className="text-xs leading-snug text-slate-600">{m.apoio}</span>
              </div>
            ))}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 [break-inside:avoid]">
            <h2 className="mb-2 text-[0.9375rem] font-semibold text-cataguases-marinho">{divisao.titulo}</h2>
            <div className="flex h-4 overflow-hidden rounded-md" aria-hidden>
              {divisao.itens.map((d, i) => (
                <span key={d.chave} title={d.nome} style={{ width: `${(d.total / total) * 100}%`, backgroundColor: CORES[i % CORES.length] }} className="emd-preenche border-r-2 border-white last:border-0" />
              ))}
            </div>
            <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
              {divisao.itens.map((d, i) => (
                <li key={d.chave} className="flex items-center gap-2 text-[0.8125rem]">
                  <span className="h-2.5 w-2.5 flex-none rounded-sm" style={{ backgroundColor: CORES[i % CORES.length] }} aria-hidden />
                  <span className="min-w-0 flex-1">{d.nome}</span>
                  <strong className="tabular-nums">
                    {brl(d.total)} · {pct(d.total / total, 0)}
                  </strong>
                </li>
              ))}
            </ul>
          </section>

          <TabelaAdaptavel ate="larga" className="rounded-xl border border-slate-200 bg-white">
            <h2 className="px-4 pb-1.5 pt-3 text-[0.9375rem] font-semibold text-cataguases-marinho">Emendas</h2>
            <table className="w-full border-collapse text-[0.8125rem]">
              <thead>
                <tr className="bg-slate-50 text-left text-slate-600">
                  <th scope="col" className="px-4 py-2 font-medium">Emenda</th>
                  <th scope="col" className="px-4 py-2 font-medium">{outraColuna.rotulo}</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Valor</th>
                  <th scope="col" className="w-52 px-4 py-2 font-medium">Andamento</th>
                </tr>
              </thead>
              <tbody>
                {emendas.map((e) => (
                  <LinhaLink key={e.id} href={`/emendas/${e.id}`} className="border-t border-slate-100 align-top [break-inside:avoid]">
                    <td className="px-4 py-2">
                      <span className="mr-2 text-xs tabular-nums text-slate-600">nº {e.numero}</span>
                      <Link href={`/emendas/${e.id}`} className="font-medium text-cataguases-marinho hover:underline">
                        {e.objeto}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-slate-600">
                        {e.beneficiario_nome}
                        {e.saude && <Chip tom="saude">Saúde</Chip>}
                      </div>
                    </td>
                    <td className="px-4 py-2">{outraColuna.valor(e)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{brl(e.valor)}</td>
                    <td className="px-4 py-2">
                      <BarraEtapas modalidade={e.modalidade} etapa={e.etapa} situacao={e.situacao} catalogo={catalogo} />
                      <div className="mt-1">
                        <SeloEtapa etapa={e.etapa} situacao={e.situacao} catalogo={catalogo} />
                      </div>
                    </td>
                  </LinhaLink>
                ))}
              </tbody>
            </table>
          </TabelaAdaptavel>
        </>
      )}
    </div>
  );
}
