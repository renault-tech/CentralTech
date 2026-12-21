"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, ChevronDown } from "lucide-react";

import { DicaImpedimentos } from "@/components/emendas/dica-impedimentos";
import { editarImpedimento, marcarNaoRegularizado, registrarDiligencia } from "@/lib/emendas/actions-impedimentos";
import type { DocumentoDrive } from "@/lib/emendas/documentos-drive";
import { PASSOS_IMPEDIMENTO, ROTULO_ESTADO, ROTULO_IMPEDIMENTO, anexadosDoImpedimento, cienciaDoVereadorAnexada, estadoDoImpedimento, passosDoImpedimento, type EstadoImpedimento } from "@/lib/emendas/impedimentos";
import { dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import type { DiligenciaImpedimento, Impedimento } from "@/types/emendas";

type Resultado = { sucesso: true; aviso?: string } | { sucesso: false; erro: string };

const CAMPO = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-cataguases-marinho outline-none focus:border-[#6B4FBB] focus:ring-1 focus:ring-[#6B4FBB]";
const BOTAO = "inline-flex min-h-8 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1 text-center text-[0.8125rem] leading-snug text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";
const BOTAO_FORTE = "inline-flex min-h-8 items-center justify-center rounded-lg bg-[#6B4FBB] px-3 py-1 text-center text-[0.8125rem] leading-snug font-medium text-white hover:bg-[#5B3FA8] disabled:opacity-50";

const COR_ESTADO: Record<EstadoImpedimento, string> = {
  regularizacao_no_prazo: "bg-sky-100 text-sky-900",
  regularizacao_vencida: "bg-red-100 text-red-900",
  regularizado: "bg-emerald-100 text-emerald-900",
  aguardando_oficio: "bg-amber-200 text-amber-950",
  oficio_no_prazo: "bg-violet-100 text-violet-900",
  oficio_vencido: "bg-red-100 text-red-900",
  ciencia_registrada: "bg-emerald-100 text-emerald-900",
  encerrado: "bg-slate-200 text-slate-800",
};

type Modo = null | "diligencia" | "regularizar" | "nao" | "editar";

/**
 * Resumo dos impedimentos em aberto: tipo e passo atual do processo (o trabalho de verdade — documentos de cada passo, ofício e
 * regularização — fica na aba Documentação, na seção do impedimento).
 */
export function PainelImpedimentos({
  impedimentos,
  docsDrive,
  enviados,
  irParaDocumentos,
}: {
  impedimentos: Impedimento[];
  docsDrive: DocumentoDrive[];
  enviados: { tipo: string; item_chave?: string | null; status: string }[];
  irParaDocumentos: () => void;
}) {
  if (!impedimentos.length) return null;
  const linhas = impedimentos.map((i) => {
    const passos = passosDoImpedimento(i, anexadosDoImpedimento(i.id, docsDrive, enviados));
    const ciente = cienciaDoVereadorAnexada(i.id, docsDrive);
    const feitos = passos.filter((p) => p.situacao === "feito").length;
    const atual = passos.find((p) => p.situacao === "atual");
    const regularizando = i.situacao === "em_regularizacao" && !i.resolvido_em;
    return { i, ciente, feitos, texto: ciente ? "processo cumprido até a ciência do vereador" : regularizando ? "aguardando documentação (prazo de regularização)" : atual ? `passo ${atual.n}: ${atual.titulo}` : "aguardando a aprovação do último documento" };
  });
  const tudoCiente = linhas.every((l) => l.ciente);
  // Vereador ciente: uma faixa verde só, no alto, no lugar de todos os outros avisos.
  if (tudoCiente)
    return (
      <div role="status" className="flex items-center gap-2 rounded-lg bg-emerald-800 px-3 py-1.5 text-[0.8125rem] text-white">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1">
          <strong>Vereador ciente</strong>
          <span className="ml-2 text-xs opacity-90">O ofício com a ciência do vereador foi anexado: processo concluído.</span>
        </p>
        <button type="button" className="shrink-0 text-xs font-medium underline underline-offset-2" onClick={irParaDocumentos}>
          Ver documentos
        </button>
      </div>
    );
  // Faixa de uma linha só: o detalhe abre sob demanda (nada de bloco grande repetido em todas as abas).
  return (
    <details className={cn("group rounded-lg border border-amber-300 bg-amber-50 text-[0.8125rem] text-amber-950")}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-1.5 [&::-webkit-details-marker]:hidden">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium">Emenda impedida · processo em andamento</span>
        <span className="text-xs text-current/70 group-open:hidden">detalhes</span>
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-current/10 px-3 py-2">
        <ul className="flex flex-col gap-1.5">
          {linhas.map(({ i, ciente, feitos, texto }) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <strong>{ROTULO_IMPEDIMENTO[i.tipo]}</strong>
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium tabular-nums", ciente ? "bg-emerald-100 text-emerald-900" : "bg-white/80")}>{feitos} de {PASSOS_IMPEDIMENTO.length} passos</span>
              <span className="text-xs">{texto}</span>
            </li>
          ))}
        </ul>
        <div className="mt-1.5 flex items-center gap-3 text-xs">
          <DicaImpedimentos />
          <button type="button" className="font-medium underline underline-offset-2" onClick={irParaDocumentos}>
            Abrir o processo em Documentos
          </button>
        </div>
      </div>
    </details>
  );
}

export function BlocoRegularizacao({
  i,
  emendaId,
  diligencias,
  podeEditar,
  gestor,
  hoje,
  aoResolver,
  executar,
}: {
  i: Impedimento;
  emendaId: string;
  diligencias: DiligenciaImpedimento[];
  podeEditar: boolean;
  gestor: boolean;
  hoje: string;
  aoResolver: (id: string, resolucao: string) => Promise<Resultado>;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
}) {
  const [modo, setModo] = React.useState<Modo>(null);
  const [texto, setTexto] = React.useState("");
  const [dataDil, setDataDil] = React.useState(hoje);
  const [tipoEd, setTipoEd] = React.useState<Impedimento["tipo"]>(i.tipo);
  const [prazoEd, setPrazoEd] = React.useState(i.prazo_regularizacao ?? "");
  const [ocupado, setOcupado] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  const estado = estadoDoImpedimento(i, hoje);
  const emRegularizacao = i.situacao === "em_regularizacao" && !i.resolvido_em;

  async function rodar(acao: () => Promise<Resultado>, depois?: () => void) {
    setOcupado(true);
    setErro(null);
    const r = await executar(acao);
    setOcupado(false);
    if (r.sucesso) {
      setModo(null);
      setTexto("");
      depois?.();
    } else setErro(r.erro);
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-white/70 p-3 text-[0.8125rem] text-amber-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-sm">{ROTULO_IMPEDIMENTO[i.tipo]}</strong>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", COR_ESTADO[estado])}>{ROTULO_ESTADO[estado]}</span>
      </div>
      <p className="mt-1.5">{i.justificativa}</p>

      <p className="mt-1 text-xs text-slate-700">Fato de {dataBr(i.data)}</p>

      {emRegularizacao && i.prazo_regularizacao && (
        <p className="mt-1 text-xs text-slate-700">
          Prazo para regularizar: <strong>{dataBr(i.prazo_regularizacao)}</strong>
        </p>
      )}
      {i.situacao === "nao_regularizado" && i.nao_regularizado_motivo && <p className="mt-1 text-xs text-slate-700">Não regularizado em {dataBr(i.nao_regularizado_em)}: {i.nao_regularizado_motivo}</p>}
      {diligencias.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 border-t border-amber-200 pt-2 text-xs text-slate-800">
          {diligencias.map((d) => (
            <li key={d.id}>
              <strong>{dataBr(d.data)}</strong> — {d.descricao}
            </li>
          ))}
        </ul>
      )}

      {modo && (
        <form
          className="mt-2 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (modo === "editar") void rodar(() => editarImpedimento({ id: i.id, emendaId, tipo: tipoEd, prazoRegularizacao: emRegularizacao ? prazoEd : "" }));
            else if (modo === "diligencia") void rodar(() => registrarDiligencia({ impedimentoId: i.id, emendaId, data: dataDil, descricao: texto }));
            else if (modo === "regularizar") void rodar(() => aoResolver(i.id, texto));
            else void rodar(() => marcarNaoRegularizado({ id: i.id, emendaId, motivo: texto }));
          }}
        >
          {modo === "diligencia" && <input type="date" required className={cn(CAMPO, "max-w-44")} value={dataDil} onChange={(e) => setDataDil(e.target.value)} aria-label="Data da diligência" />}
          {modo === "editar" && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
                Tipo do impedimento
                <select className={cn(CAMPO, "w-auto")} value={tipoEd} onChange={(e) => setTipoEd(e.target.value as Impedimento["tipo"])}>
                  {(Object.keys(ROTULO_IMPEDIMENTO) as Impedimento["tipo"][]).map((t) => (
                    <option key={t} value={t}>{ROTULO_IMPEDIMENTO[t]}</option>
                  ))}
                </select>
              </label>
              {emRegularizacao && (
                <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
                  Prazo para regularizar
                  <input type="date" className={cn(CAMPO, "w-auto")} value={prazoEd} onChange={(e) => setPrazoEd(e.target.value)} />
                </label>
              )}
            </div>
          )}
          {modo !== "editar" && <textarea
            rows={2}
            required
            className={CAMPO}
            placeholder={modo === "diligencia" ? "O que foi pedido, a quem e como (ex.: ofício à entidade pedindo a certidão X)" : modo === "regularizar" ? "Como foi regularizado?" : "Por que não foi possível regularizar? (ex.: desistência da entidade)"}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />}
          <div className="flex gap-2">
            <button type="submit" className={BOTAO_FORTE} disabled={ocupado}>{modo === "editar" ? "Salvar alterações" : modo === "diligencia" ? "Registrar diligência" : modo === "regularizar" ? "Marcar como regularizado" : "Marcar como não regularizado"}</button>
            <button type="button" className={BOTAO} onClick={() => setModo(null)}>Cancelar</button>
          </div>
        </form>
      )}
      {erro && <p className="mt-1 text-xs text-red-700" role="alert">{erro}</p>}

      {!modo && (
        <div className="mt-2 flex flex-wrap gap-2">
          {emRegularizacao && podeEditar && <button type="button" className={BOTAO} onClick={() => setModo("diligencia")}>Registrar diligência</button>}
          {emRegularizacao && podeEditar && <button type="button" className={BOTAO} onClick={() => setModo("regularizar")}>Regularizado</button>}
          {emRegularizacao && gestor && <button type="button" className={BOTAO} onClick={() => setModo("nao")}>Não foi possível regularizar</button>}
          {gestor && !i.resolvido_em && !i.oficio_emitido_em && <button type="button" className={BOTAO} onClick={() => setModo("editar")}>Editar tipo e prazo</button>}
        </div>
      )}
    </div>
  );
}
