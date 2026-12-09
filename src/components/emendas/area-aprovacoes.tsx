"use client";

import * as React from "react";
import { Search, X } from "lucide-react";

import { HistoricoEnvios } from "@/components/emendas/historico-envios";
import { ListaAprovacoes, rotuloProposta } from "@/components/emendas/lista-aprovacoes";
import { ListaEnvios } from "@/components/emendas/lista-envios";
import { FILTRO_VAZIO, casaBusca, mostraSituacao, mostraTipo, temFiltro, type FiltroAprovacoes } from "@/lib/emendas/aprovacoes-filtro";
import type { EnvioListado } from "@/lib/emendas/dados-envios";
import type { PropostaListada } from "@/lib/emendas/dados";
import { ROTULO_DRIVE } from "@/lib/emendas/documentos-drive";
import { cn } from "@/lib/utils";

const CAMPO =
  "h-8 min-w-0 rounded-[0.75rem] border border-slate-300 bg-white px-2.5 text-[0.8125rem] text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25";

const textosEnvio = (e: EnvioListado) => [ROTULO_DRIVE[e.tipo as keyof typeof ROTULO_DRIVE] ?? e.tipo, e.nome, e.item_nome, e.motivo, e.decisor_nome];
const textosProposta = (p: PropostaListada) => [rotuloProposta(p), JSON.stringify(p.valor_proposto ?? ""), JSON.stringify(p.valor_atual ?? ""), p.decisor_nome];

/** Tela de Aprovações com busca e filtros (tipo, situação, quem enviou) sobre documentos e propostas. Filtra no navegador. */
export function AreaAprovacoes({
  envios,
  decididos,
  pendentes,
  decididas,
  gestor,
  admin,
}: {
  envios: EnvioListado[];
  decididos: EnvioListado[];
  pendentes: PropostaListada[];
  decididas: PropostaListada[];
  gestor: boolean;
  admin: boolean;
}) {
  const [f, setF] = React.useState<FiltroAprovacoes>(FILTRO_VAZIO);
  const definir = (parte: Partial<FiltroAprovacoes>) => setF((v) => ({ ...v, ...parte }));

  const autores = Array.from(new Set([...envios, ...decididos, ...pendentes, ...decididas].map((x) => x.autor_nome).filter((n): n is string => !!n))).sort((a, b) => a.localeCompare(b, "pt-BR"));

  const docsAguardando = mostraTipo(f, "documentos") && mostraSituacao(f, "aguardando") ? envios.filter((e) => casaBusca({ ...e, textos: textosEnvio(e) }, f)) : [];
  const docsDecididos = mostraTipo(f, "documentos") && mostraSituacao(f, "decididos") ? decididos.filter((e) => casaBusca({ ...e, textos: textosEnvio(e) }, f)) : [];
  const propsPendentes = mostraTipo(f, "propostas") && mostraSituacao(f, "aguardando") ? pendentes.filter((p) => casaBusca({ ...p, textos: textosProposta(p) }, f)) : [];
  const propsDecididas = mostraTipo(f, "propostas") && mostraSituacao(f, "decididos") ? decididas.filter((p) => casaBusca({ ...p, textos: textosProposta(p) }, f)) : [];
  const aguardando = docsAguardando.length + propsPendentes.length;
  const nada = aguardando + docsDecididos.length + propsDecididas.length === 0;

  const chip = (ativo: boolean, rotulo: string, aoClicar: () => void, n?: number) => (
    <button
      type="button"
      onClick={aoClicar}
      aria-pressed={ativo}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors",
        ativo ? "border-[color:var(--modulo-tinta)]/40 bg-[color-mix(in_srgb,var(--modulo)_12%,transparent)] text-[color:var(--modulo-tinta)]" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      )}
    >
      {rotulo}
      {n !== undefined && <span className="tabular-nums opacity-80">{n}</span>}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[12rem] flex-1">
            <span className="sr-only">Buscar nas aprovações</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden />
            <input type="search" value={f.q} onChange={(e) => definir({ q: e.target.value })} placeholder="Buscar nº da emenda, objeto, documento ou quem enviou" className={`${CAMPO} w-full pl-8`} />
          </label>
          {autores.length > 1 && (
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              Enviado por
              <select className={`${CAMPO} w-auto`} value={f.autor} onChange={(e) => definir({ autor: e.target.value })}>
                <option value="">Todos</option>
                {autores.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtros">
          {chip(!f.situacao, "Tudo", () => definir({ situacao: "" }))}
          {chip(f.situacao === "aguardando", "Aguardando decisão", () => definir({ situacao: "aguardando" }), envios.length + pendentes.length)}
          {chip(f.situacao === "decididos", "Decididos", () => definir({ situacao: "decididos" }))}
          <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden />
          {chip(!f.tipo, "Documentos e propostas", () => definir({ tipo: "" }))}
          {chip(f.tipo === "documentos", "Documentos", () => definir({ tipo: "documentos" }))}
          {chip(f.tipo === "propostas", "Propostas de alteração", () => definir({ tipo: "propostas" }))}
          {temFiltro(f) && (
            <button type="button" onClick={() => setF(FILTRO_VAZIO)} className="ml-auto inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-slate-600 hover:bg-slate-100">
              <X className="h-3 w-3" aria-hidden /> Limpar
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500" aria-live="polite">
          {aguardando === 0 ? "Nada aguardando decisão neste recorte." : `${aguardando} aguardando decisão neste recorte.`}
        </p>
      </div>

      {nada && temFiltro(f) ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Nada encontrado com esses filtros.</p>
      ) : (
        <>
          {mostraTipo(f, "documentos") && mostraSituacao(f, "aguardando") && <ListaEnvios envios={docsAguardando} gestor={gestor} />}
          {docsDecididos.length > 0 && <HistoricoEnvios envios={docsDecididos} gestor={gestor} />}
          {mostraTipo(f, "propostas") && <ListaAprovacoes pendentes={propsPendentes} decididas={propsDecididas} gestor={gestor} admin={admin} />}
        </>
      )}
    </div>
  );
}
