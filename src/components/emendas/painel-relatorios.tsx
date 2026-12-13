"use client";

import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useMemo, useState } from "react";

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

  const compacta = (tb: Tabela) => (
    <section
      key={tb.titulo}
      className="min-w-0 rounded-xl border border-slate-200 bg-white p-4"
    >
      <h2 className="mb-2 text-[0.9375rem] font-semibold text-cataguases-marinho">
        {tb.titulo}
      </h2>
      <div className="max-h-[calc(100dvh-22rem)] min-h-[12rem] overflow-auto rounded-lg border border-slate-100">
        <table className="w-full border-collapse text-[0.8125rem]">
          <thead className="sticky top-0 bg-slate-50 text-left text-slate-600">
            <tr>
              {tb.colunas.map((c, j) => (
                <th
                  key={c}
                  scope="col"
                  className={cn(
                    "px-3 py-2 font-medium",
                    tb.monetarias.includes(j) && "text-right",
                  )}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tb.linhas.map((l, k) => (
              <tr key={k} className="border-t border-slate-100">
                {l.map((v, j) => (
                  <td
                    key={j}
                    className={cn(
                      "px-3 py-2",
                      tb.monetarias.includes(j) && "text-right tabular-nums",
                    )}
                  >
                    {typeof v === "number" && tb.monetarias.includes(j)
                      ? brl(v)
                      : v}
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

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-cataguases-marinho">
          Relatórios de {ano}
        </h1>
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

      <div
        role="tablist"
        aria-label="Relatórios"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&>button]:shrink-0 [&>button]:whitespace-nowrap"
      >
        <button
          role="tab"
          type="button"
          aria-selected={resumo}
          onClick={() => trocar("resumo")}
          className={cn(
            "inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-semibold transition-colors sm:min-h-9",
            resumo
              ? "border-[color:var(--modulo-texto)] bg-[color:var(--modulo-texto)] text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
          )}
        >
          Resumo
        </button>
        {chaves.map((c, i) => (
          <button
            key={c}
            role="tab"
            type="button"
            aria-selected={c === atual}
            onClick={() => trocar(c)}
            className={cn(
              "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors sm:min-h-9",
              c === atual
                ? "border-[color:var(--modulo-texto)] bg-[color:var(--modulo-texto)] text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            {NOMES[c] ?? tabelas[i].titulo}
            <span
              className={cn(
                "tabular-nums",
                c === atual ? "text-white/75" : "text-slate-500",
              )}
            >
              {tabelas[i].linhas.length}
            </span>
          </button>
        ))}
      </div>

      {resumo ? (
        <div className="grid items-start gap-3 lg:grid-cols-2">
          {compacta(tabelas[0])}
          {compacta(tabelas[1])}
        </div>
      ) : (
        <section className="flex min-h-0 flex-col rounded-xl border border-slate-200 bg-white p-4 print:border-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[0.9375rem] font-semibold text-cataguases-marinho">
              {t.titulo}
            </h2>
            <label className="relative block w-full sm:w-72">
              <span className="sr-only">Buscar nesta tabela</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden
              />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar nesta tabela"
                className="min-h-11 w-full rounded-[0.75rem] border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9"
              />
            </label>
          </div>
          <div className="max-h-[calc(100dvh-20rem)] min-h-[16rem] overflow-auto rounded-lg border border-slate-100">
            <table className="w-full min-w-[560px] border-collapse text-[0.8125rem]">
              <thead className="sticky top-0 z-10 bg-slate-50">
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
                            "inline-flex min-h-9 w-full items-center gap-1 px-3 py-2 hover:text-cataguases-marinho",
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
              <tbody>
                {linhas.map((l, k) => (
                  <tr key={k} className="border-t border-slate-100">
                    {l.map((v, j) => (
                      <td
                        key={j}
                        className={cn(
                          "px-3 py-2",
                          j === 0 && "max-sm:whitespace-nowrap",
                          t.monetarias.includes(j) && "text-right tabular-nums",
                        )}
                      >
                        {typeof v === "number" && t.monetarias.includes(j)
                          ? brl(v)
                          : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {linhas.length > 0 && t.monetarias.length > 0 && (
                <tfoot className="sticky bottom-0 bg-slate-50 font-semibold text-cataguases-marinho">
                  <tr className="border-t border-slate-300">
                    {t.colunas.map((c, j) => (
                      <td
                        key={c}
                        className={cn(
                          "px-3 py-2",
                          t.monetarias.includes(j) && "text-right tabular-nums",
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
          </div>
        </section>
      )}
    </div>
  );
}
