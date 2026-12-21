"use client";

import * as React from "react";
import { ChevronDown, FileText } from "lucide-react";

import { BlocoRegularizacao } from "@/components/emendas/impedimentos-emenda";
import { DocumentosEmenda, type LinhaDocumento } from "@/components/emendas/documentos-emenda";
import { lerDocumentosDoImpedimento } from "@/lib/documentos/ler-documentos-impedimento";
import { emitirOficioImpedimento, registrarProtocoloCamara, sugerirNumeroOficio } from "@/lib/emendas/actions-impedimentos";
import type { ContextoFicha, DocumentoDrive } from "@/lib/emendas/documentos-drive";
import { PASSOS_IMPEDIMENTO, ROTULO_ESTADO, ROTULO_IMPEDIMENTO, anexadosDoImpedimento, cienciaDoVereadorAnexada, chaveDoPasso, estadoDoImpedimento, passosDoImpedimento, type PassoImpedimento } from "@/lib/emendas/impedimentos";
import { dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import type { DiligenciaImpedimento, DocumentoEnviadoRow, Impedimento } from "@/types/emendas";

type Resultado = { sucesso: true; aviso?: string } | { sucesso: false; erro: string };

const BOTAO_FORTE = "inline-flex min-h-8 items-center justify-center rounded-md bg-[#6B4FBB] px-3 py-1 text-center text-xs font-medium text-white hover:bg-[#5B3FA8] disabled:opacity-50";
const BOTAO = "inline-flex min-h-8 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1 text-center text-xs text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";

export type PropsProcessoImpedimento = {
  i: Impedimento;
  numero: number;
  emendaId: string;
  diligencias: DiligenciaImpedimento[];
  docsDrive: DocumentoDrive[];
  /** Versões antigas dos documentos (substituídas): aparecem no histórico de cada passo. */
  historico?: DocumentoDrive[];
  enviados: DocumentoEnviadoRow[];
  contexto: ContextoFicha;
  execucao: { numero_termo?: string | null; data_publicacao_extrato?: string | null; data_extrato_saneador?: string | null } | null;
  gestor: boolean;
  podeEditar: boolean;
  pode: boolean;
  podeExcluir?: boolean;
  prontoParaEnviar: boolean;
  contaAtual: string | null;
  hoje: string;
  aoResolver: (id: string, resolucao: string) => Promise<Resultado>;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
};

/**
 * Um impedimento como processo de 5 passos (diagrama do Setor de Convênios): barra de progresso, cada passo com quem faz,
 * o documento anexado (Ver/Remover) ou o botão de enviar, e o ofício à Câmara gerado pela plataforma no passo 4.
 * Concluído quando o ofício assinado é anexado.
 */
export function ProcessoImpedimento(p: PropsProcessoImpedimento) {
  const { i, executar, gestor } = p;
  const [ocupado, setOcupado] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  const anexados = anexadosDoImpedimento(i.id, p.docsDrive, p.enviados);
  const passos = passosDoImpedimento(i, anexados);
  const concluido = cienciaDoVereadorAnexada(i.id, p.docsDrive);
  const feitos = passos.filter((x) => x.situacao === "feito").length;
  const atual = passos.find((x) => x.situacao === "atual");
  const regularizando = i.situacao === "em_regularizacao" && !i.resolvido_em;
  const estado = estadoDoImpedimento({ ...i, ciencia_anexada: concluido }, p.hoje);
  const prontoBloqueio = (n: PassoImpedimento) => passos.find((x) => x.n === n);

  const linhaDoPasso = (n: PassoImpedimento): LinhaDocumento => {
    const def = PASSOS_IMPEDIMENTO.find((x) => x.n === n)!;
    const st = prontoBloqueio(n);
    const gerar = n === 2 ? { gerar: { href: `/emendas/${p.emendaId}/parecer?i=${i.id}`, rotulo: "Gerar pedido (PDF)", dica: "Gera o pedido de parecer à Procuradoria, com os dados do impedimento, no papel timbrado, para assinatura. Depois de assinado, anexe aqui." } } : {};
    return { tipo: "impedimento", itemChave: chaveDoPasso(i.id, n), rotulo: `${n} · ${def.titulo}`, detalhe: `Passo ${n} · ${def.quem}`, ...gerar, ...(st?.situacao === "bloqueado" ? { bloqueio: st.motivo ?? undefined } : {}) };
  };
  const comuns = { docsDrive: p.docsDrive, historico: p.historico ?? [], enviados: p.enviados, contexto: p.contexto, execucao: p.execucao, emendaId: p.emendaId, gestor, pode: p.pode, podeExcluir: p.podeExcluir, prontoParaEnviar: p.prontoParaEnviar, contaAtual: p.contaAtual, outrosTipos: [], modo: "processo" as const, executar };

  const abrirOficio = () => window.open(`/emendas/${p.emendaId}/oficio?i=${i.id}`, "_blank", "noopener");
  const st4 = prontoBloqueio(4)!;

  const emitido = i.oficio_numero != null;
  const [aberto, setAberto] = React.useState(false);
  const [progresso, setProgresso] = React.useState<string | null>(null);
  const [avisoLeitura, setAvisoLeitura] = React.useState<string | null>(null);
  const [numeroTxt, setNumeroTxt] = React.useState("");
  const [ajustando, setAjustando] = React.useState(false);
  const [tratamento, setTratamento] = React.useState<"vereador" | "vereadora">(i.oficio_vereadora ? "vereadora" : "vereador");
  const [fundamento, setFundamento] = React.useState(i.oficio_fundamento ?? "");
  const [enquadramento, setEnquadramento] = React.useState(i.oficio_enquadramento ?? "");
  const [protocolo, setProtocolo] = React.useState(i.protocolo_camara ?? "");
  const [protocoloEm, setProtocoloEm] = React.useState(i.protocolo_camara_em ?? "");

  async function abrirCaixa() {
    setErro(null);
    setAjustando(false);
    setTratamento(i.oficio_vereadora ? "vereadora" : "vereador");
    setFundamento(i.oficio_fundamento ?? "");
    setEnquadramento(i.oficio_enquadramento ?? "");
    setAberto(true);
    if (emitido) setNumeroTxt(String(i.oficio_numero));
    else {
      setNumeroTxt("");
      setNumeroTxt(String(await sugerirNumeroOficio()));
    }
  }

  /** `manual` só na correção com texto editado; sem ele, todo o conteúdo sai dos documentos e do cadastro. */
  async function gerar(manual: boolean) {
    setOcupado(true);
    setErro(null);
    setAvisoLeitura(null);
    // Lê os documentos do processo (com OCR, se digitalizados) para montar o ofício; correção manual não precisa.
    const leitura = manual ? undefined : await lerDocumentosDoImpedimento(p.emendaId, i.id, setProgresso).catch((e) => ({ textos: undefined, falhas: [`a leitura dos documentos falhou (${e instanceof Error ? e.message.slice(0, 100) : "erro desconhecido"})`] }));
    const textos = leitura?.textos;
    setProgresso("Montando o ofício…");
    const r = await emitirOficioImpedimento({
      id: i.id,
      emendaId: p.emendaId,
      numero: Number(numeroTxt),
      ...(textos ? { textos } : {}),
      ...(manual ? { ajuste: { vereadora: tratamento === "vereadora", fundamento, enquadramento } } : {}),
    });
    setOcupado(false);
    setProgresso(null);
    if (!r.sucesso) setErro(r.erro);
    else {
      setAberto(false);
      const problemas = [...(leitura?.falhas ?? []), ...(r.avisos ?? [])];
      if (problemas.length) setAvisoLeitura(`Ofício criado, mas ${problemas.join("; ")}. Confira o texto e use "Corrigir o ofício" se precisar.`);
      abrirOficio();
      await executar(async () => ({ sucesso: true }));
    }
  }

  async function gravarProtocolo(limpar = false) {
    setOcupado(true);
    setErro(null);
    const r = await registrarProtocoloCamara({ id: i.id, emendaId: p.emendaId, protocolo: limpar ? "" : protocolo, data: limpar ? "" : protocoloEm });
    setOcupado(false);
    if (!r.sucesso) setErro(r.erro);
    else {
      if (limpar) {
        setProtocolo("");
        setProtocoloEm("");
      }
      await executar(async () => ({ sucesso: true }));
    }
  }

  return (
    <details open={!i.resolvido_em} className="group overflow-hidden rounded-lg border border-pink-300 bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 bg-pink-50 px-3 py-2 text-pink-900 [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-[:not([open])]:-rotate-90" aria-hidden />
        <h3 className="text-sm font-semibold">Impedimento nº {p.numero}</h3>
        <span className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-medium">{ROTULO_IMPEDIMENTO[i.tipo]}</span>
        {concluido ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900">Concluído · vereador ciente</span> : i.resolvido_em ? <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">Encerrado (emenda remanejada)</span> : <span className="text-xs">{regularizando ? ROTULO_ESTADO[estado] : atual ? `passo ${atual.n} em andamento` : ""}</span>}
        <span className="ml-auto text-xs font-medium tabular-nums">{feitos} de {PASSOS_IMPEDIMENTO.length}</span>
      </summary>

      <div className="flex gap-1 px-3 pt-3" role="progressbar" aria-valuemin={0} aria-valuemax={PASSOS_IMPEDIMENTO.length} aria-valuenow={feitos} aria-label="Passos do impedimento">
        {passos.map((x) => (
          <i key={x.n} className={cn("h-1.5 flex-1 rounded", x.situacao === "feito" ? "bg-emerald-600" : x.situacao === "atual" ? "bg-pink-700" : "bg-slate-200")} />
        ))}
      </div>
      <p className="px-3 pt-1 text-xs text-slate-600">
        Aberto em {dataBr(i.data)} · Setor de Convênios → Procuradoria → Prefeito → Câmara e vereador
      </p>
      <p className="px-3 pt-1 text-[0.8125rem] text-slate-700">{i.justificativa}</p>

      {regularizando && (
        <div className="px-3 pt-2">
          <BlocoRegularizacao i={i} emendaId={p.emendaId} diligencias={p.diligencias} podeEditar={p.podeEditar} gestor={gestor} hoje={p.hoje} aoResolver={p.aoResolver} executar={executar} />
        </div>
      )}

      <div className="mx-3 my-3 flex flex-col gap-2 border-l-2 border-slate-200 pl-3">
        <DocumentosEmenda {...comuns} linhas={[linhaDoPasso(1), linhaDoPasso(2), linhaDoPasso(3)]} />

        <div className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg border px-3 py-3", st4.situacao === "feito" ? "border-emerald-200 bg-emerald-50/50" : st4.situacao === "atual" ? "border-pink-300 bg-white" : "border-slate-200 bg-slate-50")}>
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-sm text-cataguases-marinho">4 · {PASSOS_IMPEDIMENTO[3].titulo}</p>
            <p className="text-xs text-slate-500">Passo 4 · {PASSOS_IMPEDIMENTO[3].quem} · gerado pela plataforma a partir do parecer</p>
            {emitido && (
              <p className="mt-1 text-xs text-slate-700">
                Ofício nº {i.oficio_numero}/{i.oficio_ano} gerado em {dataBr(i.oficio_emitido_em)}. Imprima, colha a assinatura do Prefeito e a ciência do vereador e anexe abaixo (passo 5).
              </p>
            )}
            {st4.situacao === "bloqueado" && st4.motivo && <p className="mt-1 text-xs text-slate-600">{st4.motivo}</p>}
            {erro && !aberto && <p className="mt-1 text-xs text-red-700" role="alert">{erro}</p>}
            {avisoLeitura && <p className="mt-1 text-xs text-amber-800" role="status">{avisoLeitura}</p>}
          </div>
          <div className="flex items-center gap-2">
            {emitido && (
              <button type="button" className={BOTAO} onClick={abrirOficio}>
                <FileText className="mr-1 h-3.5 w-3.5" aria-hidden /> Ver ofício (PDF)
              </button>
            )}
            {gestor && (emitido ? !anexados.has(5) : st4.situacao === "atual") && (
              <button type="button" className={emitido ? BOTAO : BOTAO_FORTE} disabled={ocupado} onClick={() => void abrirCaixa()}>
                {emitido ? "Corrigir o ofício" : "Criar ofício"}
              </button>
            )}
          </div>
          {aberto && (
            <div className="basis-full space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <label className="flex flex-col gap-1">
                <span className="font-medium">Número do ofício (de {p.hoje.slice(0, 4)})</span>
                <input type="number" min={1} max={99999} autoFocus value={numeroTxt} onChange={(e) => setNumeroTxt(e.target.value)} className="w-28 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" />
              </label>
              {!emitido && <p className="text-slate-500">O resto do ofício é preenchido sozinho: a plataforma lê os documentos do impedimento (com OCR, se forem digitalizados) e o cadastro. Leva alguns segundos. Você pode corrigir depois.</p>}
              {emitido && (
                <>
                  <button type="button" className="text-xs text-cataguases-azul underline" onClick={() => setAjustando((v) => !v)}>
                    {ajustando ? "Esconder o texto do ofício" : "Ajustar o texto do ofício"}
                  </button>
                  {ajustando && (
                    <div className="space-y-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-medium">Tratamento do autor</span>
                        <select value={tratamento} onChange={(e) => setTratamento(e.target.value as "vereador" | "vereadora")} className="w-40 rounded-[0.75rem] border border-slate-300 bg-white px-2 py-1 text-sm">
                          <option value="vereador">Vereador</option>
                          <option value="vereadora">Vereadora</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-medium">Fundamento do impedimento</span>
                        <textarea value={fundamento} onChange={(e) => setFundamento(e.target.value)} rows={5} maxLength={3000} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-medium">Enquadramento legal</span>
                        <input value={enquadramento} onChange={(e) => setEnquadramento(e.target.value)} maxLength={600} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" />
                      </label>
                    </div>
                  )}
                </>
              )}
              {erro && <p className="text-red-700" role="alert">{erro}</p>}
              {ocupado && progresso && <p className="text-slate-600" role="status">{progresso}</p>}
              <div className="flex flex-wrap gap-2">
                {emitido && ajustando ? (
                  <button type="button" className={BOTAO_FORTE} disabled={ocupado || !numeroTxt} onClick={() => void gerar(true)}>
                    Salvar com este texto e abrir o PDF
                  </button>
                ) : null}
                <button type="button" className={emitido && ajustando ? BOTAO : BOTAO_FORTE} disabled={ocupado || !numeroTxt} onClick={() => void gerar(false)}>
                  {emitido ? "Refazer automático e abrir o PDF" : "Criar ofício"}
                </button>
                <button type="button" className={BOTAO} disabled={ocupado} onClick={() => setAberto(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>

        <DocumentosEmenda {...comuns} linhas={[linhaDoPasso(5)]} />

        {emitido && (
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700">
            <p className="font-medium text-cataguases-marinho">Protocolo na Câmara Municipal</p>
            {gestor ? (
              <div className="mt-1 flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1">
                  <span>Número do protocolo</span>
                  <input value={protocolo} onChange={(e) => setProtocolo(e.target.value)} maxLength={60} className="w-44 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" />
                </label>
                <label className="flex flex-col gap-1">
                  <span>Data (opcional)</span>
                  <input type="date" value={protocoloEm} onChange={(e) => setProtocoloEm(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" />
                </label>
                <button type="button" className={BOTAO_FORTE} disabled={ocupado || !protocolo.trim()} onClick={() => void gravarProtocolo()}>
                  Registrar protocolo
                </button>
                {i.protocolo_camara && (
                  <button type="button" className={BOTAO} disabled={ocupado} onClick={() => void gravarProtocolo(true)}>
                    Limpar
                  </button>
                )}
              </div>
            ) : i.protocolo_camara ? null : (
              <p className="mt-1 text-slate-500">Ainda não protocolado.</p>
            )}
            {i.protocolo_camara && (
              <p className="mt-1">
                Protocolado na Câmara sob o nº <strong>{i.protocolo_camara}</strong>
                {i.protocolo_camara_em ? ` em ${dataBr(i.protocolo_camara_em)}` : ""}.
              </p>
            )}
            {erro && !aberto && <p className="mt-1 text-red-700" role="alert">{erro}</p>}
          </div>
        )}
      </div>

      <div className={cn("mx-3 mb-3 rounded-lg px-3 py-2 text-sm", concluido ? "bg-emerald-800 text-white" : "bg-slate-200 text-slate-600")}>
        <strong>Vereador ciente</strong>
        <span className="ml-2 text-xs opacity-90">{concluido ? "O ofício com a ciência do vereador foi anexado: processo concluído." : "Conclui o processo quando o ofício, assinado e com a ciência do vereador, é anexado."}</span>
      </div>
    </details>
  );
}
