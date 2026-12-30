"use client";

import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import { TopoDaArea } from "@/components/emendas/topo-da-area";
import { CLASSE_CAMPO } from "@/components/modulo/controles";
import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import { manterAlturaAteOPe } from "@/lib/modulo/altura-ate-o-pe";
import { MenuExportar } from "@/components/emendas/menu-exportar";
import { brl } from "@/lib/emendas/regras";
import type { Tabela } from "@/lib/emendas/relatorios";
import { cn } from "@/lib/utils";

const NOMES: Record<string, string> = {
  vereador: "Por vereador",
  secretaria: "Por secretaria",
  beneficiario: "Por beneficiário",
  parcerias: "Parcerias e prestação",
  impedimentos: "Impedimentos",
};

const semAcento = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Um relatório por vez, em abas (a aba vai na URL: `?r=`), com busca, ordem por coluna, cabeçalho fixo e linha de total. */
export function PainelRelatorios({
  ano,
  chaves,
  tabelas,
  inicial,
}: {
  ano: number;
  chaves: string[];
  tabelas: Tabela[];
  inicial: string;
}) {
  const [atual, setAtual] = useState(
    inicial === "resumo" || chaves.includes(inicial) ? inicial : chaves[0],
  );
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<{ col: number; desc: boolean } | null>(
    null,
  );
  const resumo = atual === "resumo";
  const idx = Math.max(0, chaves.indexOf(resumo ? chaves[0] : atual));
  const t = tabelas[idx];

  function trocar(chave: string) {
    setAtual(chave);
    setBusca("");
    setOrdem(null);
    const u = new URL(window.location.href);
    u.searchParams.set("r", chave);
    window.history.replaceState(null, "", u);
  }

  const linhas = useMemo(() => {
    const q = semAcento(busca.trim());
    let l = q
      ? t.linhas.filter((x) => semAcento(x.join(" ")).includes(q))
      : t.linhas.slice();
    if (ordem) {
      const { col, desc } = ordem;
      l = l.sort((a, b) => {
        const x = a[col];
        const y = b[col];
        const c =
          typeof x === "number" && typeof y === "number"
            ? x - y
            : String(x).localeCompare(String(y), "pt-BR", { numeric: true });
        return desc ? -c : c;
      });
    }
    return l;
  }, [t, busca, ordem]);

  const areaRef = useRef<HTMLDivElement>(null);
  // As tabelas vão até o pé da janela: rola só o miolo da tabela, nunca a página nem para o lado.
  useLayoutEffect(() => (areaRef.current ? manterAlturaAteOPe(areaRef.current, { travarPagina: true }) : undefined), []);

  const celula = (tb: Tabela, v: string | number, j: number) => (typeof v === "number" && tb.monetarias.includes(j) ? brl(v) : v);
  const TD = "px-2 py-1.5 align-top [overflow-wrap:anywhere] max-sm:flex max-sm:justify-between max-sm:gap-3 max-sm:px-3 max-sm:py-0.5 max-sm:before:flex-none max-sm:before:font-medium max-sm:before:text-slate-600 max-sm:before:content-[attr(data-rotulo)]";
  const LINHA = "border-t border-slate-100 max-sm:block max-sm:py-1.5";
  const DINHEIRO = "text-right tabular-nums sm:whitespace-nowrap";

  const compacta = (tb: Tabela) => (
    <section key={tb.titulo} className="flex min-h-0 min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-3">
      <h2 className="mb-1.5 text-[0.9375rem] font-semibold text-cataguases-marinho">{tb.titulo}</h2>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-slate-100">
        <table className="w-full border-collapse text-xs max-sm:block">
          <thead className="sticky top-0 bg-slate-50 text-left text-slate-600 max-sm:hidden">
            <tr>
              {tb.colunas.map((c, j) => (
                <th key={c} scope="col" className={cn("px-2 py-1.5 font-medium", tb.monetarias.includes(j) && "text-right")}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {tb.linhas.map((l, k) => (
              <tr key={k} className={LINHA}>
                {l.map((v, j) => (
                  <td key={j} data-rotulo={tb.colunas[j]} className={cn(TD, tb.monetarias.includes(j) && DINHEIRO)}>
                    {celula(tb, v, j)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  const totais = t.monetarias.map((j) =>
    linhas.reduce(
      (s, l) => s + (typeof l[j] === "number" ? (l[j] as number) : 0),
      0,
    ),
  );

  const abas = [{ chave: "resumo", nome: "Resumo", n: null as number | null }, ...chaves.map((c, i) => ({ chave: c, nome: NOMES[c] ?? tabelas[i].titulo, n: tabelas[i].linhas.length }))];

  return (
    <div className="flex flex-col gap-1.5">
      <TituloNoCabecalho titulo={`Relatórios de ${ano}`} />
      <TopoDaArea>
        <div role="tablist" aria-label="Relatórios" className="emd-segmento flex min-w-0 items-center gap-0.5 rounded-[0.625rem] bg-slate-200/60 p-0.5 max-sm:w-full max-sm:flex-wrap">
          {abas.map((a) => (
            <button
              key={a.chave}
              role="tab"
              type="button"
              aria-selected={a.chave === atual}
              onClick={() => trocar(a.chave)}
              className={cn(
                "inline-flex min-h-9 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs transition-colors sm:min-h-6",
                a.chave === atual ? "bg-white font-semibold text-cataguases-marinho shadow-sm" : "font-medium text-slate-700 hover:text-cataguases-marinho"
              )}
            >
              {a.nome.replace(/^Por (.)/, (_, l: string) => l.toUpperCase())}
              {a.n !== null && <span className="tabular-nums text-slate-600 max-2xl:hidden">{a.n}</span>}
            </button>
          ))}
        </div>
      </TopoDaArea>

      <div ref={areaRef} className="flex flex-col gap-2 print:!h-auto">
        <div className="flex flex-none flex-wrap items-center gap-1.5 print:hidden">
          <h2 className="mr-auto text-[0.9375rem] font-semibold text-cataguases-marinho">{resumo ? "Resumo por vereador e secretaria" : t.titulo}</h2>
          {!resumo && (
            <label className="relative w-72 max-w-full max-sm:w-full">
              <span className="sr-only">Buscar nesta tabela</span>
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden />
              <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nesta tabela" className={cn(CLASSE_CAMPO, "w-full pl-8")} />
            </label>
          )}
          <MenuExportar
          opcoes={[
            {
              rotulo: "Este relatório · Excel",
              href: `/emendas/relatorios/xlsx?r=${resumo ? "vereador" : atual}&ano=${ano}`,
            },
            {
              rotulo: "Este relatório · PDF",
              href: resumo
                ? `/emendas/relatorios/pdf?r=vereador&ano=${ano}`
                : `/emendas/relatorios/pdf?r=${atual}&ano=${ano}`,
            },
            {
              rotulo: "Este relatório · CSV (planilha)",
              href: `/emendas/relatorios/csv?r=${resumo ? "vereador" : atual}&ano=${ano}`,
            },
            {
              rotulo: "Todos os relatórios · Excel",
              detalhe: "Uma aba por relatório",
              href: `/emendas/relatorios/xlsx?ano=${ano}`,
            },
            {
              rotulo: "Todos os relatórios · PDF",
              detalhe: "Um arquivo com todas as tabelas",
              href: `/emendas/relatorios/pdf?ano=${ano}`,
            },
            {
              rotulo: "Imprimir / salvar esta tela",
              detalhe: "Usa a impressão do navegador",
              imprimir: true,
            },
          ]}
          />
        </div>

        {resumo ? (
          <div className="grid min-h-0 flex-1 gap-2 lg:auto-rows-fr lg:grid-cols-2">
            {compacta(tabelas[0])}
            {compacta(tabelas[1])}
          </div>
        ) : (
          <section aria-label={t.titulo} className={cn("min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-white print:overflow-visible print:border-0", t.colunas.length > 6 && "rel-larga")}>
            <table className={cn("w-full border-collapse text-[0.8125rem] max-sm:block print:h-auto", linhas.length >= 8 && "sm:h-full")}>
              <thead className="sticky top-0 z-10 bg-slate-50 max-sm:hidden">
                <tr className="text-left text-slate-600">
                  {t.colunas.map((c, j) => {
                    const ativa = ordem?.col === j;
                    return (
                      <th
                        key={c}
                        scope="col"
                        aria-sort={
                          ativa
                            ? ordem!.desc
                              ? "descending"
                              : "ascending"
                            : "none"
                        }
                        className={cn(
                          "font-medium",
                          t.monetarias.includes(j) && "text-right",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOrdem(
                              ativa && !ordem!.desc
                                ? { col: j, desc: true }
                                : { col: j, desc: false },
                            )
                          }
                          className={cn(
                            "inline-flex min-h-8 w-full items-center gap-1 px-2 py-1 text-left hover:text-cataguases-marinho",
                            t.monetarias.includes(j) && "justify-end",
                          )}
                        >
                          {c}
                          {ativa &&
                            (ordem!.desc ? (
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                            ) : (
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                            ))}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="max-sm:block">
                {linhas.map((l, k) => (
                  <tr key={k} className={LINHA}>
                    {l.map((v, j) => (
                      <td key={j} data-rotulo={t.colunas[j]} className={cn(TD, t.monetarias.includes(j) && DINHEIRO)}>
                        {celula(t, v, j)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {linhas.length > 0 && t.monetarias.length > 0 && (
                <tfoot className="sticky bottom-0 bg-slate-50 max-sm:block font-semibold text-cataguases-marinho">
                  <tr className="border-t border-slate-300 max-sm:block">
                    {t.colunas.map((c, j) => (
                      <td
                        key={c}
                        data-rotulo={c}
                        className={cn(
                          "px-2 py-1.5 max-sm:flex max-sm:justify-between max-sm:px-3 max-sm:py-0.5",
                          j !== 0 && !t.monetarias.includes(j) && "max-sm:hidden",
                          t.monetarias.includes(j) && DINHEIRO,
                        )}
                      >
                        {j === 0
                          ? `Total (${linhas.length})`
                          : t.monetarias.includes(j)
                            ? brl(totais[t.monetarias.indexOf(j)])
                            : ""}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
            {linhas.length === 0 && (
              <p className="p-4 text-sm text-slate-500">
                {busca ? "Nada encontrado para essa busca." : "Nada a relatar."}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
