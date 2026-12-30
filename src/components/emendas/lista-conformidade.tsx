"use client";

import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import * as React from "react";

import { pesoDoGrafico } from "@/lib/modulo/area-trabalho";
import { X } from "lucide-react";

import { BaseLegalLinha } from "@/components/emendas/base-legal";
import { CLASSE_SELECT_GRAFICO } from "@/components/modulo/controles";
import { CaixaInfo, CaixaLinhas, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import { CabecalhoLista } from "@/components/modulo/cabecalho-lista";
import { AbasDeTipo, TopoDaArea } from "@/components/emendas/topo-da-area";
import { DoisGraficos } from "@/components/modulo/dois-graficos";
import { FaixaNumeros } from "@/components/modulo/faixa-numeros";
import { EspacoTrabalho } from "@/components/modulo/espaco-trabalho";
import { MenuExportar } from "@/components/emendas/menu-exportar";
import { DialogoColunas } from "@/components/modulo/dialogo-colunas";
import { useColunasLocais } from "@/components/modulo/use-colunas-locais";
import { CHAVE_COLUNAS_CONFORMIDADE, COLUNAS_CONFORMIDADE } from "@/lib/emendas/colunas-listas";
import { PainelDetalheEmenda } from "@/components/emendas/painel-detalhe-emenda";
import { CINZA, PALETA, Pizza } from "@/components/modulo/pizza";
import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { TipoSelo } from "@/components/emendas/tipo-selo";
import { useFiltrosUrl } from "@/components/modulo/use-filtros-url";
import { ORDEM_TIPOS, TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { filtrarConformidade, rotuloCodigo, type FiltrosConformidade, type LinhaConformidade, type ResumoItem } from "@/lib/emendas/conformidade-lista";
import { pct } from "@/lib/emendas/regras";
import { palavra } from "@/lib/plural";
import { cn } from "@/lib/utils";
import type { TipoExecucao } from "@/types/emendas";

export type { LinhaConformidade, ResumoItem };

const POR_PAGINA = 40;

type Dim = "item" | "secretaria" | "tipo" | "situacao";
const DIMENSOES: { chave: Dim; rotulo: string; param: "i" | "s" | "t" | "x" }[] = [
  { chave: "item", rotulo: "Item exigido", param: "i" },
  { chave: "secretaria", rotulo: "Secretaria", param: "s" },
  { chave: "tipo", rotulo: "Tipo de execução", param: "t" },
  { chave: "situacao", rotulo: "Execução", param: "x" },
];
type Filtros = FiltrosConformidade;
type ItemGrafico = { chave: string; rotulo: string; n: number; cor: string; dica?: string };

function GraficoConformidade({ linhas, resumo, filtros: f, definir, visaoInicial, className }: { linhas: LinhaConformidade[]; resumo: ResumoItem[]; filtros: Filtros; definir: (m: Record<string, string>) => void; visaoInicial: Dim; className?: string }) {
  const [dim, setDim] = React.useState<Dim>(visaoInicial);
  const [sobre, setSobre] = React.useState<string | null>(null);
  const id = React.useId();
  const def = DIMENSOES.find((d) => d.chave === dim)!;
  const base = filtrarConformidade(linhas, f, new Map(resumo.map((r) => [r.codigo, r.nome])), def.param);
  const selecionada = f[def.param];

  const itens: ItemGrafico[] = (() => {
    if (dim === "item")
      return resumo
        .map((r, i) => ({ chave: r.codigo, rotulo: `${rotuloCodigo(r.codigo)} · ${r.nome}`, n: base.filter((l) => l.faltas.includes(r.codigo)).length, cor: PALETA[i % PALETA.length], dica: `${r.atendem} de ${r.aplicaveis} atendem${r.aplicaveis ? ` (${pct(r.atendem / r.aplicaveis, 0)})` : ""}. ${r.exigencia}` }))
        .filter((i) => i.n > 0 || i.chave === selecionada)
        .sort((a, b) => b.n - a.n);
    if (dim === "secretaria") {
      const m = new Map<string, number>();
      for (const l of base) m.set(l.secretaria, (m.get(l.secretaria) ?? 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([nome, n], i) => ({ chave: nome, rotulo: nome, n, cor: i < PALETA.length ? PALETA[i] : CINZA }));
    }
    if (dim === "tipo") return ORDEM_TIPOS.map((t) => ({ chave: t, rotulo: TIPOS_EXECUCAO[t].nome, n: base.filter((l) => l.tipo === t).length, cor: TIPOS_EXECUCAO[t].cor }));
    return [
      { chave: "1", rotulo: "Já empenhadas ou pagas", n: base.filter((l) => l.executada).length, cor: "#B91C1C", dica: "Prioridade: a execução já começou e faltam itens a divulgar." },
      { chave: "0", rotulo: "Ainda não executadas", n: base.filter((l) => !l.executada).length, cor: "#94A3B8" },
    ];
  })();

  const total = itens.reduce((s, i) => s + i.n, 0);
  const maximo = Math.max(1, ...itens.map((i) => i.n));
  const fatias = itens.filter((i) => i.n > 0).slice(0, 8).map((i) => ({ chave: i.chave, rotulo: i.rotulo, v: i.n, cor: i.cor, clicavel: true }));
  const resto = itens.filter((i) => i.n > 0).slice(8).reduce((s, i) => s + i.n, 0);
  if (resto > 0) fatias.push({ chave: "__demais", rotulo: "Demais", v: resto, cor: CINZA, clicavel: false });
  const escolher = (chave: string) => definir({ [def.param]: chave });

  return (
    <section aria-label={`Gráfico por ${def.rotulo.toLowerCase()}`} style={{ flex: `${pesoDoGrafico(itens.length)} 1 0%` }} className={cn("emd-grafico flex min-h-0 flex-col overflow-hidden", className)}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 px-2.5 pb-1 pt-1.5">
        <label className="relative">
          <span className="sr-only">Dimensão do gráfico</span>
          <select value={dim} onChange={(e) => setDim(e.target.value as Dim)} className={CLASSE_SELECT_GRAFICO}>
            {DIMENSOES.map((d) => (
              <option key={d.chave} value={d.chave}>{d.rotulo}</option>
            ))}
          </select>
          <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[0.75rem] text-slate-500">▾</span>
        </label>
        {selecionada && (
          <button type="button" onClick={() => escolher("")} title="Tirar o filtro deste gráfico" className="inline-flex h-6 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--modulo)_14%,transparent)] pl-2.5 pr-1.5 text-xs font-semibold text-[color:var(--modulo-tinta)] hover:bg-[color-mix(in_srgb,var(--modulo)_22%,transparent)]">
            filtrando
            <X className="h-3 w-3" aria-hidden />
            <span className="sr-only">Tirar o filtro deste gráfico</span>
          </button>
        )}
        <span className="ml-auto text-xs text-slate-600">emendas com item faltando</span>
      </header>
      <div className="emd-grafico-corpo grid min-h-0 flex-1 grid-cols-[minmax(9.5rem,34%)_minmax(0,1fr)]">
        <div className="flex min-h-0 items-center justify-center py-1 pl-2 pr-1">
          <Pizza fatias={fatias} destaque={sobre} selecionada={selecionada} aoEscolher={escolher} dinheiro={false} className="aspect-square h-full max-h-[14.5rem] min-h-0 w-auto max-w-full" rotuloTotal={dim === "item" ? "itens faltando" : "emendas"} />
        </div>
        <ul id={id} className="emd-foco flex min-h-0 flex-col overflow-y-auto overscroll-contain pb-2 pt-0.5 pr-1 [&>li:first-child]:mt-auto [&>li:last-child]:mb-auto" aria-label={`Por ${def.rotulo.toLowerCase()}`}>
          {itens.length === 0 && <li className="p-6 text-center text-sm text-slate-600">Nada a mostrar com esses filtros.</li>}
          {itens.map((i) => {
            const ativo = selecionada === i.chave;
            return (
              <CaixaInfo
                key={i.chave}
                as="li"
                style={{ flex: "1 0 1.875rem", maxHeight: "2.75rem" }}
                className="flex"
                conteudo={
                  <>
                    <CaixaTitulo rotulo={def.rotulo} valor={i.rotulo} lado={String(i.n)} ladoApoio={total ? `${pct(i.n / total, 0)} do gráfico` : undefined} />
                    {i.dica && <CaixaNota>{i.dica}</CaixaNota>}
                    <CaixaNota>Emendas com algum item faltando neste recorte. Clique para filtrar a lista.</CaixaNota>
                  </>
                }
              >
                <button
                  type="button"
                  aria-pressed={ativo}
                  aria-label={`${i.rotulo}: ${i.n}`}
                  onClick={() => escolher(ativo ? "" : i.chave)}
                  onMouseEnter={() => setSobre(i.chave)}
                  onMouseLeave={() => setSobre(null)}
                  onFocus={() => setSobre(i.chave)}
                  onBlur={() => setSobre(null)}
                  className={cn("grid h-full min-h-[1.875rem] w-full grid-cols-[0.625rem_minmax(4.5rem,1fr)_minmax(1.5rem,3.5rem)_auto_2.25rem] items-center gap-x-2 rounded-lg px-2.5 py-0.5 text-left transition-colors", ativo ? "bg-[color-mix(in_srgb,var(--modulo)_12%,transparent)]" : "hover:bg-slate-50")}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: i.cor }} aria-hidden />
                  <span className="line-clamp-2 text-[0.8125rem] leading-tight text-cataguases-marinho">{i.rotulo}</span>
                  <span className="flex h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                    <span className="emd-preenche" style={{ width: `${(i.n / maximo) * 100}%`, backgroundColor: i.cor }} />
                  </span>
                  <span className="whitespace-nowrap text-right text-[0.8125rem] font-semibold tabular-nums text-cataguases-marinho">{i.n}</span>
                  <span className="text-right text-xs tabular-nums text-slate-600">{total ? pct(i.n / total, 0) : "0%"}</span>
                </button>
              </CaixaInfo>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/**
 * Conformidade no padrão da área de trabalho: indicadores e dois gráficos de filtro à esquerda (item exigido, secretaria, tipo ou
 * execução), a lista de emendas com itens a completar ao lado e, ao escolher uma emenda, os detalhes à direita na aba Parceria
 * (onde se preenche a publicidade do art. 7º).
 */
export function ListaConformidade({ ano, resumo, linhas, relatoriosPendentes, contasIrregulares }: { ano: number; resumo: ResumoItem[]; linhas: LinhaConformidade[]; relatoriosPendentes: number; contasIrregulares: number }) {
  const { params, definir: definirUrl } = useFiltrosUrl("emendas-conformidade", String(ano));
  const [limite, setLimite] = React.useState(POR_PAGINA);
  const [expandidaId, setExpandidaId] = React.useState("");
  const listaRef = React.useRef<HTMLUListElement>(null);
  // Identidade estável enquanto os filtros não mudam: escolher uma emenda (`e`) não refaz gráficos nem a lista.
  const fTexto = JSON.stringify({ i: params.get("i") ?? "", s: params.get("s") ?? "", t: params.get("t") ?? "", x: params.get("x") ?? "", q: params.get("q") ?? "" });
  const f = JSON.parse(fTexto) as Filtros;
  const escolhidaId = params.get("e") ?? "";
  const aberto = !!escolhidaId;
  const expandido = aberto && expandidaId === escolhidaId;
  const definir = (m: Record<string, string>) => {
    setLimite(POR_PAGINA);
    definirUrl(m);
  };

  const completas = linhas.filter((l) => l.faltas.length === 0).length;
  const execIncompletas = linhas.filter((l) => l.executada && l.faltas.length > 0).length;
  const filtradas = filtrarConformidade(linhas, f, new Map(resumo.map((r) => [r.codigo, r.nome])));
  const semTipo = filtrarConformidade(linhas, f, new Map(resumo.map((r) => [r.codigo, r.nome])), "t");
  const { ocultas: ocultasCol, guardar: guardarCol, sem: semCol } = useColunasLocais(CHAVE_COLUNAS_CONFORMIDADE, COLUNAS_CONFORMIDADE);
  const [escolhendo, setEscolhendo] = React.useState(false);
  const consultaExportar = (formato: string) => {
    const q = new URLSearchParams({ formato, ano: String(ano) });
    for (const k of ["i", "s", "t", "x", "q"] as const) if (f[k].trim()) q.set(k, f[k].trim());
    return q.toString();
  };
  const nomeItem = (c: string) => resumo.find((r) => r.codigo === c)?.nome ?? c;
  const chips = [
    f.i && { chave: "i", rotulo: `${rotuloCodigo(f.i)} · ${nomeItem(f.i)}` },
    f.s && { chave: "s", rotulo: `Secretaria: ${f.s}` },
    f.t && { chave: "t", rotulo: `Tipo: ${TIPOS_EXECUCAO[f.t as TipoExecucao]?.nome ?? f.t}` },
    f.x && { chave: "x", rotulo: f.x === "1" ? "Já executadas" : "Ainda não executadas" },
  ].filter(Boolean) as { chave: string; rotulo: string }[];
  const limparTudo = () => definir({ i: "", s: "", t: "", x: "", q: "" });
  const linhasInfo = [
    { rotulo: "Emendas no exercício", valor: String(linhas.length) },
    { rotulo: "Com item faltando", valor: String(linhas.length - completas), forte: true },
    { rotulo: "Já executadas e incompletas", valor: String(execIncompletas), cor: "#B91C1C" },
  ];
  const numero = (rotulo: string, valor: string, apoio: string, nota: string, cor: string | undefined, comLinhas = false) => ({
    rotulo,
    valor,
    apoio,
    cor,
    info: (
      <>
        <CaixaTitulo rotulo={rotulo} valor={`${valor} ${apoio}`.trim()} />
        {comLinhas && <CaixaLinhas linhas={linhasInfo} />}
        <CaixaNota>{nota}</CaixaNota>
      </>
    ),
  });
  const verde = "#166534";
  const kpis = [
    numero("Completas", String(completas), `de ${linhas.length}`, "Emendas com todas as informações exigidas já preenchidas.", completas === linhas.length ? verde : undefined, true),
    numero("Executadas incompletas", String(execIncompletas), "", "Já empenhadas ou pagas e com item faltando: são a prioridade.", execIncompletas ? "#B91C1C" : verde, true),
    numero("Relatórios de gestão", String(relatoriosPendentes), "", "Pendentes depois do pagamento.", relatoriosPendentes ? "#B45309" : verde),
    numero("Contas irregulares", String(contasIrregulares), "", "Art. 6º: conta repetida ou fora de banco oficial.", contasIrregulares ? "#B45309" : verde),
  ];

  return (
    <div className="flex flex-col gap-1.5">
      <TituloNoCabecalho
        titulo={`Conformidade · ${ano}`}
        info={
          <div className="flex flex-col gap-2">
            <BaseLegalLinha chave="publicidade" />
            <p>
              Mostra o que o art. 7º manda divulgar <strong>antes da execução</strong> (e o identificador contábil do art. 5º). O sistema <strong>alerta</strong>; não impede o empenho. Os gráficos contam as emendas que ainda não têm cada informação: clique numa fatia ou linha para filtrar, escolha uma emenda na lista e preencha o que falta na aba “Parceria” (também listado em “Documentos”).
            </p>
          </div>
        }
      />
      <TopoDaArea>
        <AbasDeTipo valor={f.t} aoMudar={(t) => definir({ t })} contagens={{ "": semTipo.length, ...Object.fromEntries(ORDEM_TIPOS.map((t) => [t, semTipo.filter((l) => l.tipo === t).length])) }} />
      </TopoDaArea>

      <EspacoTrabalho
        aberto={aberto}
        expandido={expandido}
        aoFechar={() => definirUrl({ e: "" })}
        aoRecolher={() => setExpandidaId("")}
        aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)}
        filtrosAtivos={chips.length}
        rotuloLista="Emendas com itens a completar"
        rotuloDetalhe="Emenda escolhida"
        graficos={
          <>
            <FaixaNumeros itens={kpis} />
            <DoisGraficos
              filtros={chips.length}
              aoLimpar={limparTudo}
              cima={<GraficoConformidade linhas={linhas} resumo={resumo} filtros={f} definir={definir} visaoInicial="item" />}
              baixo={<GraficoConformidade linhas={linhas} resumo={resumo} filtros={f} definir={definir} visaoInicial="secretaria" />}
            />
          </>
        }
        lista={
          <>
            <CabecalhoLista
              busca={f.q}
              aoBuscar={(t) => definirUrl({ q: t }, true)}
              placeholder="Buscar nº, objeto, vereador ou secretaria"
              acoes={
                <>
                <MenuExportar
                  opcoes={[
                    { rotulo: "Excel (.xlsx)", detalhe: `A lista filtrada (${filtradas.length}) e o resumo por item`, href: `/emendas/conformidade/exportar?${consultaExportar("xlsx")}${semCol}` },
                    { rotulo: "PDF", detalhe: `A lista filtrada (${filtradas.length}), pronta para imprimir`, href: `/emendas/conformidade/exportar?${consultaExportar("pdf")}${semCol}` },
                    { rotulo: "Escolher colunas…", detalhe: "Colunas da lista no Excel e no PDF", aoClicar: () => setEscolhendo(true) },
                  ]}
                />
                {escolhendo && (
                  <DialogoColunas
                    relatorios={[{ id: "conformidade", rotulo: "Lista de emendas com itens a completar", colunas: COLUNAS_CONFORMIDADE }]}
                    ocultas={{ conformidade: ocultasCol }}
                    alterar={(_, l) => guardarCol(l)}
                    limparTudo={() => guardarCol([])}
                    fechar={() => setEscolhendo(false)}
                    guardadoEm="neste navegador"
                  />
                )}
                </>
              }
              contagem={
                <>
                  <strong className="font-semibold text-cataguases-marinho">{filtradas.length}</strong> {palavra(filtradas.length, "emenda")} com itens a completar
                </>
              }
              chips={chips}
              aoTirar={(c) => definir({ [c]: "" })}
              aoLimpar={limparTudo}
            />
            <div className="relative flex min-h-0 flex-1 flex-col">
            <ul ref={listaRef} className="emd-lista min-h-0 flex-1 overflow-y-auto overscroll-contain print:hidden" aria-label="Emendas com itens a completar">
              {filtradas.slice(0, limite).map((l) => {
                const sel = l.id === escolhidaId;
                const cor = l.executada ? "#B91C1C" : "#94A3B8";
                return (
                  <li key={l.id} className="border-b border-slate-100">
                    <button type="button" aria-pressed={sel} onClick={() => definirUrl({ e: sel ? "" : l.id })} className={cn("emd-item relative block w-full py-3 pl-5 pr-4 text-left outline-none", sel && "emd-item-sel")} style={{ ["--tipo" as string]: cor }}>
                      <span aria-hidden className="emd-item-faixa absolute inset-y-2 left-0 w-1.5 rounded-r-full" style={{ backgroundColor: cor }} />
                      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span className="font-mono text-xs text-slate-600">nº {l.numero}</span>
                        <strong className="min-w-0 flex-1 text-[0.875rem] text-cataguases-marinho">{l.objeto}</strong>
                        {l.executada && <span className="text-xs font-medium text-red-700">já executada</span>}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                        <TipoSelo tipo={l.tipo} />
                        <span>{l.secretaria}</span>
                        {l.vereador && <span>· {l.vereador}</span>}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-slate-600">Falta preencher:</span>
                        {l.faltas.map((c) => (
                          <span key={c} className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700" title={rotuloCodigo(c)}>{nomeItem(c)}</span>
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
              {filtradas.length === 0 && <li className="p-8 text-center text-sm text-slate-600">Nenhuma emenda com itens faltando nesse filtro.</li>}
              {filtradas.length > limite && (
                <li className="p-3 text-center">
                  <button type="button" onClick={() => setLimite((x) => x + POR_PAGINA)} className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-sm text-cataguases-marinho hover:bg-slate-50">
                    Mostrar mais {POR_PAGINA}
                  </button>
                </li>
              )}
            </ul>
            <VoltarAoTopo alvoRef={listaRef} />
            </div>
          </>
        }
        detalhe={aberto && <PainelDetalheEmenda emendaId={escolhidaId} abaInicial="parceria" aoFechar={() => definirUrl({ e: "" })} expandido={expandido} aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)} />}
      />
    </div>
  );
}
