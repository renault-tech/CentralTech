"use client";

import * as React from "react";
import { AlertTriangle, FileText } from "lucide-react";

import { DicaImpedimentos } from "@/components/emendas/dica-impedimentos";
import { useDialogos } from "@/components/ui/dialogos";
import { emitirOficioImpedimento, marcarNaoRegularizado, registrarDiligencia } from "@/lib/emendas/actions-impedimentos";
import { urlDocumento, type DocumentoDrive } from "@/lib/emendas/documentos-drive";
import { ROTULO_ESTADO, ROTULO_IMPEDIMENTO, estadoDoImpedimento, type EstadoImpedimento } from "@/lib/emendas/impedimentos";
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
  encerrado: "bg-slate-200 text-slate-800",
};

type Modo = null | "diligencia" | "regularizar" | "nao";

/**
 * Impedimentos em aberto da emenda: tipo, situação (em regularização → regularizado ou não regularizado → ofício ao vereador),
 * documento que o comprova (com a data do documento), diligências e as ações de cada fase.
 */
export function PainelImpedimentos({
  emendaId,
  impedimentos,
  diligencias,
  docsDrive,
  podeEditar,
  gestor,
  hoje,
  aoResolver,
  executar,
}: {
  emendaId: string;
  impedimentos: Impedimento[];
  diligencias: DiligenciaImpedimento[];
  docsDrive: DocumentoDrive[];
  podeEditar: boolean;
  gestor: boolean;
  hoje: string;
  aoResolver: (id: string, resolucao: string) => Promise<Resultado>;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
}) {
  if (!impedimentos.length) return null;
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <AlertTriangle className="h-4 w-4" aria-hidden /> Emenda impedida <DicaImpedimentos />
      </p>
      <div className="mt-2 flex flex-col gap-3">
        {impedimentos.map((i) => (
          <Item key={i.id} i={i} emendaId={emendaId} diligencias={diligencias.filter((d) => d.impedimento_id === i.id)} doc={docsDrive.find((d) => d.tipo === "impedimento" && d.item_chave === `imp_${i.id.replace(/-/g, "")}`)} podeEditar={podeEditar} gestor={gestor} hoje={hoje} aoResolver={aoResolver} executar={executar} />
        ))}
      </div>
      {gestor && <p className="mt-2 text-xs text-amber-900">Para destravar: regularize, ou, não sendo possível, emita o ofício ao vereador e remaneje a emenda.</p>}
    </div>
  );
}

function Item({
  i,
  emendaId,
  diligencias,
  doc,
  podeEditar,
  gestor,
  hoje,
  aoResolver,
  executar,
}: {
  i: Impedimento;
  emendaId: string;
  diligencias: DiligenciaImpedimento[];
  doc: DocumentoDrive | undefined;
  podeEditar: boolean;
  gestor: boolean;
  hoje: string;
  aoResolver: (id: string, resolucao: string) => Promise<Resultado>;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
}) {
  const { confirmar } = useDialogos();
  const [modo, setModo] = React.useState<Modo>(null);
  const [texto, setTexto] = React.useState("");
  const [dataDil, setDataDil] = React.useState(hoje);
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

  const abrirOficio = () => window.open(`/emendas/${emendaId}/oficio?i=${i.id}`, "_blank", "noopener");

  return (
    <div className="rounded-lg border border-amber-200 bg-white/70 p-3 text-[0.8125rem] text-amber-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-sm">{ROTULO_IMPEDIMENTO[i.tipo]}</strong>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", COR_ESTADO[estado])}>{ROTULO_ESTADO[estado]}</span>
      </div>
      <p className="mt-1.5">{i.justificativa}</p>

      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-700">
        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {doc ? (
          <>
            <a href={urlDocumento(doc)} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">Documento do impedimento</a>
            <span>{doc.data_documento ? `· feito em ${dataBr(doc.data_documento)}` : "· data do documento não informada"}</span>
          </>
        ) : (
          <span>Documento enviado, aguardando a aprovação do gestor.</span>
        )}
        <span>· fato de {dataBr(i.data)}</span>
      </p>

      {emRegularizacao && i.prazo_regularizacao && (
        <p className="mt-1 text-xs text-slate-700">
          Prazo para regularizar: <strong>{dataBr(i.prazo_regularizacao)}</strong>
        </p>
      )}
      {i.situacao === "nao_regularizado" && i.nao_regularizado_motivo && <p className="mt-1 text-xs text-slate-700">Não regularizado em {dataBr(i.nao_regularizado_em)}: {i.nao_regularizado_motivo}</p>}
      {i.oficio_numero != null && (
        <p className="mt-1 text-xs text-slate-700">
          Ofício nº {i.oficio_numero}/{i.oficio_ano} emitido em {dataBr(i.oficio_emitido_em)}; o vereador tem até <strong>{dataBr(i.oficio_prazo_resposta)}</strong> para se manifestar.
        </p>
      )}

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
            if (modo === "diligencia") void rodar(() => registrarDiligencia({ impedimentoId: i.id, emendaId, data: dataDil, descricao: texto }));
            else if (modo === "regularizar") void rodar(() => aoResolver(i.id, texto));
            else void rodar(() => marcarNaoRegularizado({ id: i.id, emendaId, motivo: texto }));
          }}
        >
          {modo === "diligencia" && <input type="date" required className={cn(CAMPO, "max-w-44")} value={dataDil} onChange={(e) => setDataDil(e.target.value)} aria-label="Data da diligência" />}
          <textarea
            rows={2}
            required
            className={CAMPO}
            placeholder={modo === "diligencia" ? "O que foi pedido, a quem e como (ex.: ofício à entidade pedindo a certidão X)" : modo === "regularizar" ? "Como foi regularizado?" : "Por que não foi possível regularizar?"}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="submit" className={BOTAO_FORTE} disabled={ocupado}>{modo === "diligencia" ? "Registrar diligência" : modo === "regularizar" ? "Marcar como regularizado" : "Marcar como não regularizado"}</button>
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
          {i.situacao === "nao_regularizado" && !i.resolvido_em && gestor && i.oficio_numero == null && (
            <button
              type="button"
              className={BOTAO_FORTE}
              disabled={ocupado}
              onClick={async () => {
                if (!(await confirmar({ titulo: "Emitir o ofício ao vereador?", mensagem: "O ofício recebe um número e a data de hoje, e o prazo do vereador começa a contar. O PDF pode ser baixado de novo depois.", rotuloConfirmar: "Emitir ofício" }))) return;
                setOcupado(true);
                setErro(null);
                const r = await emitirOficioImpedimento({ id: i.id, emendaId });
                setOcupado(false);
                if (!r.sucesso) setErro(r.erro);
                else {
                  abrirOficio();
                  await executar(async () => ({ sucesso: true }));
                }
              }}
            >
              Emitir ofício ao vereador
            </button>
          )}
          {i.oficio_numero != null && gestor && <button type="button" className={BOTAO} onClick={abrirOficio}>Baixar ofício (PDF)</button>}
        </div>
      )}
    </div>
  );
}
