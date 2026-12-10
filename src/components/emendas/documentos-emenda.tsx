"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Check, ChevronDown, CircleDashed, Clock3, FilePlus2, FileUp, Globe, History, Lock, Plus, Trash2, Undo2 } from "lucide-react";

import { JanelaFicha } from "@/components/modulo/janela-ficha";
import { useDialogos } from "@/components/ui/dialogos";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import { confirmarDataDoDocumento } from "@/lib/documentos/pedir-data-documento";
import { removerDocumentoDrive } from "@/lib/emendas/actions-drive";
import { listarNotasDaEmenda, marcarAtestoGerado, type EstadoNotas } from "@/lib/emendas/actions-notas";
import { concluirEnvioDocumento, iniciarEnvioDocumento } from "@/lib/emendas/actions-envio";
import { ROTULO_DRIVE, TIPOS_DRIVE, TIPOS_DRIVE_MULTIPLOS, TIPOS_DRIVE_PUBLICOS, avisosDoDocumento, montarFicha, urlDocumento, type ContextoFicha, type DocumentoDrive, type TipoDrive } from "@/lib/emendas/documentos-drive";
import { brl, dataBr } from "@/lib/emendas/regras";
import type { Resultado } from "@/lib/emendas/actions";
import { saneamentoManual, type Saneamento } from "@/lib/emendas/saneamento";
import type { DocumentoEnviadoRow } from "@/types/emendas";

/** Uma linha da lista: o documento que a emenda precisa ter (por lei ou para comprovar o cumprimento). */
export type LinhaDocumento = { tipo: TipoDrive; /** Habilitação: item do checklist. */ itemChave?: string; rotulo: string; base?: string; detalhe?: string; /** Motivo pelo qual ainda não dá para enviar este documento. */ bloqueio?: string; /** Subitem de outra linha (ex.: despacho saneador sob o extrato). */ sub?: boolean; /** Não é exigido: só quando se aplica. */ opcional?: boolean; /** Link discreto que gera o documento do passo (PDF no papel timbrado), só para o gestor. */ gerar?: { href: string; rotulo: string; dica?: string } };

type Executar = (acao: () => Promise<Resultado>) => Promise<Resultado>;

const BOTAO_ENVIAR = "inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-medium text-[#5B3FA8] hover:bg-slate-50 focus-within:ring-2 focus-within:ring-[#6B4FBB]";
const BOTAO_GERAR = "inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[color:var(--modulo-texto)] px-2.5 py-0.5 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45";
const NOME = "emd-doc-nome min-w-0 max-w-[9rem] truncate text-[0.6875rem] text-slate-400";
const LINHA_ACOES = "flex max-w-full flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5";

/**
 * Lista de documentos da emenda: cada linha é um documento necessário, com o estado (falta, enviado aguardando, pronto)
 * e o botão "+ Enviar" que já manda o arquivo PARA AQUELE TIPO (sem escolher o tipo numa lista). O estado nunca é marcado à mão:
 * vem dos arquivos ligados e dos envios.
 */
export function DocumentosEmenda({
  linhas,
  docsDrive,
  enviados,
  contexto,
  execucao,
  emendaId,
  gestor,
  pode,
  prontoParaEnviar,
  contaAtual,
  outrosTipos,
  modo = "documentos",
  historico = [],
  saneamentos = [],
  executar,
}: {
  linhas: LinhaDocumento[];
  docsDrive: DocumentoDrive[];
  enviados: DocumentoEnviadoRow[];
  contexto: ContextoFicha;
  execucao: { numero_termo?: string | null; data_publicacao_extrato?: string | null } | null;
  emendaId: string;
  gestor: boolean;
  /** A pessoa pode enviar documentos desta emenda. */
  pode: boolean;
  /** O Drive está conectado e com as pastas prontas. */
  prontoParaEnviar: boolean;
  contaAtual: string | null;
  /** Tipos que a emenda não exige mas aceita (ex.: anuência do SUS fora da saúde, convênio). */
  outrosTipos: TipoDrive[];
  /** "habilitacao": só os documentos do checklist da OSC/ente (sub-aba Habilitação). */
  modo?: "documentos" | "habilitacao" | "processo";
  /** Versões antigas (substituídas): aparecem riscadas no histórico de cada linha; nada é apagado. */
  historico?: DocumentoDrive[];
  /** Irregularidades que se corrigem com documento: o quadro "Para sanear" aparece dentro da própria linha. */
  saneamentos?: Saneamento[];
  executar: Executar;
}) {
  const { confirmar, pedirTexto, avisar } = useDialogos();
  const [saneamentoManualAberto, definirSaneamentoManualAberto] = React.useState<string[]>([]);
  const [enviando, definirEnviando] = React.useState<{ tipo: TipoDrive; itemChave?: string; pct: number; texto?: string } | null>(null);
  const [aviso, definirAviso] = React.useState<{ tipo: TipoDrive; itemChave?: string; mensagem: string } | null>(null);
  const [erro, definirErro] = React.useState<{ tipo: TipoDrive; itemChave?: string; mensagem: string } | null>(null);
  const [outroAberto, definirOutroAberto] = React.useState<"publico" | "interno" | null>(null);
  const [outroTipo, definirOutroTipo] = React.useState<TipoDrive | "">("");
  const [outroNome, definirOutroNome] = React.useState("");
  // Correção de irregularidade (só existe quando há "Para sanear"): estado próprio, separado do botão "+".
  const [corrAberto, definirCorrAberto] = React.useState(false);
  const [corrArea, definirCorrArea] = React.useState<"publico" | "interno">("publico");
  const [corrTipo, definirCorrTipo] = React.useState<TipoDrive | "">("");
  const [corrNome, definirCorrNome] = React.useState("");
  const podeEnviar = pode && prontoParaEnviar;

  async function enviar(tipo: TipoDrive, arquivo: File, itemChave?: string, nomePersonalizado?: string) {
    definirErro(null);
    definirAviso(null);
    if (arquivo.type !== "application/pdf") {
      definirErro({ tipo, itemChave, mensagem: "Envie o documento em PDF." });
      return;
    }
    definirEnviando({ tipo, itemChave, pct: 0, texto: "Lendo a data…" });
    let dataDocumento: string | null;
    try {
      // A data que vale é a do documento (quando foi feito), lida do próprio arquivo e confirmada por quem envia.
      dataDocumento = await confirmarDataDoDocumento(arquivo, pedirTexto);
    } catch {
      dataDocumento = null;
    }
    if (!dataDocumento) {
      definirEnviando(null);
      return;
    }
    definirEnviando({ tipo, itemChave, pct: 0 });
    try {
      // Habilitação: acima de 5 MB o PDF é comprimido aqui, antes de subir, para gastar pouco espaço do Drive.
      let paraEnviar = arquivo;
      if (tipo === "habilitacao") {
        const { comprimirParaHabilitacao } = await import("@/lib/documentos/compressao-cliente");
        const c = await comprimirParaHabilitacao(arquivo, () => definirEnviando({ tipo, itemChave, pct: 0, texto: "Comprimindo…" }));
        paraEnviar = c.arquivo;
        if (c.mensagem) definirAviso({ tipo, itemChave, mensagem: c.mensagem });
      }
      definirEnviando({ tipo, itemChave, pct: 0 });
      const ini = await iniciarEnvioDocumento({ emendaId, tipo, itemChave, mime: "application/pdf", tamanho: paraEnviar.size, nomePersonalizado });
      if (!ini.sucesso) throw new Error(ini.erro);
      const driveFileId = await enviarParaGoogle(ini.urlEnvio, paraEnviar, (pct) => definirEnviando({ tipo, itemChave, pct }));
      const r = await executar(() => concluirEnvioDocumento({ emendaId, tipo, itemChave, driveFileId, nome: ini.nome, dataDocumento: dataDocumento ?? undefined }));
      if (!r.sucesso) throw new Error(r.erro);
      definirOutroAberto(null);
      definirOutroTipo("");
      definirOutroNome("");
      definirCorrAberto(false);
      definirCorrTipo("");
      definirCorrNome("");
    } catch (e) {
      definirErro({ tipo, itemChave, mensagem: e instanceof Error ? e.message : "Não foi possível enviar." });
    } finally {
      definirEnviando(null);
    }
  }

  /** Vários PDFs de uma vez (tipos que aceitam mais de um, como a nota fiscal): um depois do outro, mostrando "2/5". */
  async function enviarVarios(tipo: TipoDrive, arquivos: File[], itemChave?: string, nomePersonalizado?: string) {
    if (arquivos.length === 1) return enviar(tipo, arquivos[0], itemChave, nomePersonalizado);
    const falhas: string[] = [];
    for (let i = 0; i < arquivos.length; i++) {
      const rotuloLote = `${i + 1}/${arquivos.length}`;
      definirEnviando({ tipo, itemChave, pct: 0, texto: rotuloLote });
      const arq = arquivos[i];
      if (arq.type !== "application/pdf") {
        falhas.push(`${arq.name}: envie em PDF`);
        continue;
      }
      try {
        const ini = await iniciarEnvioDocumento({ emendaId, tipo, itemChave, mime: "application/pdf", tamanho: arq.size });
        if (!ini.sucesso) throw new Error(ini.erro);
        const driveFileId = await enviarParaGoogle(ini.urlEnvio, arq, (pct) => definirEnviando({ tipo, itemChave, pct, texto: `${rotuloLote} · ${pct}%` }));
        const r = await executar(() => concluirEnvioDocumento({ emendaId, tipo, itemChave, driveFileId, nome: ini.nome }));
        if (!r.sucesso) throw new Error(r.erro);
      } catch (e) {
        falhas.push(`${arq.name}: ${e instanceof Error ? e.message : "não foi possível enviar"}`);
      }
    }
    definirEnviando(null);
    if (falhas.length > 0) definirErro({ tipo, itemChave, mensagem: `${arquivos.length - falhas.length} de ${arquivos.length} enviados. Não enviou: ${falhas.join("; ")}` });
    else definirAviso({ tipo, itemChave, mensagem: `${arquivos.length} arquivos enviados. Cada um passa pela conferência da gestão em Aprovações.` });
  }

  const botaoEnviar = (tipo: TipoDrive, itemChave?: string, rotulo?: string, texto?: string, nomePersonalizado?: string) => (
    <label className={BOTAO_ENVIAR} title={`Enviar ${(rotulo ?? ROTULO_DRIVE[tipo]).toLowerCase()} (PDF até 25 MB${(TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(tipo) ? "; pode escolher vários de uma vez" : ""})`}>
      <input
        type="file"
        accept="application/pdf"
        multiple={(TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(tipo)}
        className="sr-only"
        aria-label={`Enviar ${(rotulo ?? ROTULO_DRIVE[tipo]).toLowerCase()}${(TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(tipo) ? " (pode escolher vários PDFs)" : ""}`}
        disabled={enviando !== null}
        onChange={(e) => {
          const fs = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (fs.length > 0) void enviarVarios(tipo, fs, itemChave, nomePersonalizado);
        }}
      />
      <FileUp className="h-4 w-4" aria-hidden />
      {texto && <span className="px-0.5">{texto}</span>}
      {enviando?.tipo === tipo && enviando.itemChave === itemChave && <span className="tabular-nums">{enviando.texto ?? `${enviando.pct}%`}</span>}
    </label>
  );

  const remover = (d: DocumentoDrive) =>
    gestor && (
      <button
        type="button"
        className="inline-flex min-h-7 min-w-7 cursor-pointer items-center justify-center gap-1 rounded-md text-xs text-slate-500 hover:bg-red-50 hover:text-red-700"
        title="Remover o vínculo (o arquivo continua no Drive)"
        aria-label={`Remover ${d.titulo}`}
        onClick={async () => {
          if (await confirmar({ titulo: "Remover o vínculo com este documento?", mensagem: `“${d.titulo}”. O arquivo continua no Drive.`, rotuloConfirmar: "Remover", tom: "perigo" })) void executar(() => removerDocumentoDrive(d.id, emendaId));
        }}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden />
        <span className="emd-doc-txt">Remover</span>
      </button>
    );

  const habilitacaoModo = modo === "habilitacao";
  const linhasTodas: LinhaDocumento[] = linhas;
  // Termo aditivo e despacho saneador não são linhas fixas: aparecem no quadro "Para sanear" e, depois, no histórico do termo/extrato.
  const tiposDasLinhas = new Set<TipoDrive>(linhasTodas.map((l) => l.tipo));
  // Número da nota fiscal (dado conferido na aprovação) ao lado do nome do arquivo, para achar uma nota entre várias.
  const [numerosNotas, setNumerosNotas] = React.useState<Record<string, string | null>>({});
  const temNota = docsDrive.some((d) => d.tipo === "nota_fiscal");
  const idsNotas = docsDrive.filter((d) => d.tipo === "nota_fiscal").map((d) => d.id).join(",");
  React.useEffect(() => {
    if (!temNota) return;
    let vivo = true;
    void listarNotasDaEmenda(emendaId).then((r) => {
      if (!vivo || !r) return;
      setNumerosNotas(Object.fromEntries(r.notas.map((n) => [n.documentoId, n.conferida?.numero ?? null])));
    });
    return () => {
      vivo = false;
    };
  }, [emendaId, temNota, idsNotas]);
  // Atesto (execução direta): o botão "Gerar atesto" fica no lugar do de anexar; depois de gerado vira o de anexar, com "Desfazer" para gerar de novo.
  const temLinhaAtesto = !habilitacaoModo && linhasTodas.some((l) => l.tipo === "atesto");
  const [estadoAtesto, definirEstadoAtesto] = React.useState<EstadoNotas | null | undefined>(undefined);
  const chaveAtesto = `${docsDrive.map((d) => d.id).join(",")}|${enviados.map((e) => `${e.id}${e.status}`).join(",")}`;
  React.useEffect(() => {
    if (!temLinhaAtesto) return;
    let vivo = true;
    void listarNotasDaEmenda(emendaId).then((r) => vivo && definirEstadoAtesto(r));
    return () => {
      vivo = false;
    };
  }, [emendaId, temLinhaAtesto, chaveAtesto]);
  async function gerarAtesto() {
    window.open(`/emendas/${emendaId}/atesto`, "_blank", "noopener,noreferrer"); // dentro do clique, para o navegador não bloquear
    const r = await executar(() => marcarAtestoGerado(emendaId, true));
    definirEstadoAtesto(await listarNotasDaEmenda(emendaId));
    const e = estadoAtesto;
    if (r.sucesso && e) {
      const semEmpenho = Math.max(0, Math.round((e.valorEmenda - e.empenhado) * 100) / 100);
      const aPagar = Math.max(0, Math.round((e.empenhado - e.pago) * 100) / 100);
      const linhasAviso = [
        semEmpenho > 0 ? `• Valor sem empenhar: ${brl(semEmpenho)} — registre como saldo não executado (economia) na aba Financeiro, com a justificativa.` : null,
        aPagar > 0 ? `• Empenhado e não pago: ${brl(aPagar)} — pague, anule o empenho no IPM ou registre como restos a pagar.` : null,
      ].filter(Boolean);
      void avisar({
        titulo: "Atesto gerado",
        mensagem: `${linhasAviso.length ? linhasAviso.join("\n") + "\n\n" : ""}Imprima, colha a assinatura e anexe o atesto assinado nesta mesma linha (o botão de anexar já está liberado). Se algo mudar antes da assinatura, use “Desfazer” e gere de novo.`,
        tom: "info",
      });
    }
  }
  async function desfazerAtesto() {
    if (!(await confirmar({ titulo: "Desfazer o atesto gerado?", mensagem: "O botão de anexar volta a ficar bloqueado e será preciso gerar o atesto de novo (com os dados de hoje). O PDF já baixado não é apagado, mas não deve ser usado.", rotuloConfirmar: "Desfazer", tom: "perigo" }))) return;
    await executar(() => marcarAtestoGerado(emendaId, false));
    definirEstadoAtesto(await listarNotasDaEmenda(emendaId));
  }
  void outrosTipos;
  // "Adicionar outro documento (correção)": só existe quando há irregularidade em documento já anexado; anexa a correção sem apagar o errado.
  const permiteCorrecao = !habilitacaoModo && saneamentos.length > 0;
  const tiposDaArea = TIPOS_DRIVE.filter((t) => t !== "habilitacao" && t !== "impedimento" && ((TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(t) === (corrArea === "publico")) && !enviados.some((e) => e.tipo === t && e.status === "aguardando"));
  // Documentos de nome livre ("outro"): aparecem dentro do próprio grupo, nunca na lista fixa.
  const ehOutro = (t: string) => t === "outro_publico" || t === "outro_interno";
  const TIPOS_PRONTOS: Record<"publico" | "interno", TipoDrive[]> = {
    publico: ["termo_aditivo", "termo", "plano_trabalho", "extrato", "extrato_saneador", "anuencia_sus", "relatorio_gestao", "convenio", "outro_publico"],
    interno: ["nota_fiscal", "atesto", "prestacao_contas", "outro_interno"],
  };
  const outrosLigados = habilitacaoModo ? [] : docsDrive.filter((d) => !tiposDasLinhas.has(d.tipo) && d.tipo !== "habilitacao" && d.tipo !== "impedimento" && !ehOutro(d.tipo));

  const ehPublico = (t: TipoDrive) => (TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(t);
  const linha = (l: LinhaDocumento) => {
    const docs = docsDrive.filter((d) => d.tipo === l.tipo && (d.item_chave ?? undefined) === l.itemChave);
    // Envios que ainda não viraram documento ligado: aguardando análise ou devolvidos (só o último devolvido).
    const pendentes = enviados.filter((e) => e.tipo === l.tipo && (e.item_chave ?? undefined) === l.itemChave && e.status === "aguardando");
    const devolvido = enviados.filter((e) => e.tipo === l.tipo && (e.item_chave ?? undefined) === l.itemChave && e.status === "devolvido").at(-1);
    const publicoTipo = (TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(l.tipo);
    const pronto = docs.length > 0;
    const saneamentosDaLinha = saneamentos.filter((q) => q.tipoLinha === l.tipo);
    const eInstrumento = l.tipo === "termo" || l.tipo === "convenio";
    const manualAberto = eInstrumento && saneamentoManualAberto.includes(l.tipo);
    const sanear = saneamentosDaLinha.length > 0 || !manualAberto || !eInstrumento ? saneamentosDaLinha : [saneamentoManual(emendaId, l.tipo === "convenio" ? "convenio" : "termo", docsDrive)];
    const antigos = historico.filter((h) => h.tipo === l.tipo && (h.item_chave ?? undefined) === l.itemChave);
    // Um documento por linha: o botão de enviar só volta depois de remover o anterior (ou se o envio foi devolvido).
    const mostrarEnviar = podeEnviar && !l.bloqueio && docs.length === 0 && pendentes.length === 0;
    const irregular = sanear.length > 0;
    return (
      <li key={`${l.tipo}:${l.itemChave ?? ""}`} className={`relative grid grid-cols-[1.375rem_minmax(0,1fr)] gap-x-2.5 pb-3.5 before:absolute before:bottom-0 before:left-[0.6875rem] before:top-6 before:w-0.5 before:bg-slate-200 last:pb-0 last:before:hidden ${l.sub ? "ml-6" : ""}`}>
        <span
          className={`z-[1] grid h-[1.375rem] w-[1.375rem] place-items-center rounded-full text-xs font-bold ${irregular ? "bg-amber-600 text-white" : pronto ? "bg-emerald-600 text-white" : pendentes.length > 0 ? "bg-amber-100 text-amber-700" : l.bloqueio ? "border border-dashed border-slate-300 bg-slate-50 text-slate-400" : "bg-slate-200 text-slate-600"}`}
          title={irregular ? "Irregular: veja “Para sanear”" : pronto ? "Documento pronto" : pendentes.length > 0 ? "Enviado, aguardando análise" : l.bloqueio ? "Bloqueado" : "Falta enviar"}
        >
          {irregular ? "!" : pronto ? <Check className="h-3.5 w-3.5" aria-hidden /> : pendentes.length > 0 ? <Clock3 className="h-3.5 w-3.5" aria-hidden /> : l.bloqueio ? <Lock className="h-3 w-3" aria-hidden /> : <CircleDashed className="h-3.5 w-3.5" aria-hidden />}
        </span>
        <div className="emd-doc flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-40">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-cataguases-marinho">{l.sub ? "↳ " : ""}<b className="font-semibold">{l.rotulo}</b>
            {pronto && antigos.length > 0 && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-[#5B3FA8]">v{antigos.length + 1} · vigente</span>}
            {irregular && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-900">{sanear[0].titulo}</span>}
            {l.opcional && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-600">se necessário</span>}</p>
          {l.base ? <p className="text-xs text-slate-500">Base legal: {l.base}</p> : l.detalhe ? <p className="text-xs text-slate-500">{l.detalhe}</p> : null}
          {docs.length === 0 && pendentes.length === 0 && ((l.tipo === "extrato" && execucao?.data_publicacao_extrato) || ((l.tipo === "termo" || l.tipo === "convenio") && execucao?.numero_termo)) && (
            <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900" role="note">
              {l.tipo === "extrato" ? `Publicação registrada em ${dataBr(execucao?.data_publicacao_extrato)} (aba Parceria), mas o PDF ainda não foi anexado.` : `Instrumento nº ${execucao?.numero_termo} registrado no cadastro, mas o PDF ainda não foi anexado.`}
            </p>
          )}
          {l.bloqueio && !pronto && (
            <p className="mt-1 flex items-start gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700" role="note">
              <Lock className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> {l.bloqueio}
            </p>
          )}
          {aviso?.tipo === l.tipo && aviso.itemChave === l.itemChave && (
            <p role="status" className="mt-1 rounded-md bg-sky-50 px-2 py-1 text-xs text-sky-900">
              {aviso.mensagem}
            </p>
          )}
          {erro?.tipo === l.tipo && erro.itemChave === l.itemChave && (
            <p role="alert" className="mt-1 rounded-md bg-red-50 px-2 py-1 text-xs text-red-800">
              {erro.mensagem}
            </p>
          )}
        </div>
        <div className="flex min-w-0 max-w-full flex-col items-end gap-1">
          {docs.map((d, idx) => (
            <div key={d.id} className="flex min-w-0 max-w-full flex-col items-end gap-1">
              <div className={LINHA_ACOES}>
                {publicoTipo && <JanelaFicha rotuloTipo={l.rotulo} ficha={montarFicha(d, contexto)} driveFileId={d.drive_file_id} urlArquivo={urlDocumento(d)} versao={d.drive_versao} />}
                <a href={urlDocumento(d)} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-[#5B3FA8] hover:underline">
                  Ver original
                </a>
                {d.tipo === "nota_fiscal" && (
                  <span
                    className={`flex-none rounded-full px-2 py-0.5 text-xs font-semibold ${numerosNotas[d.id] ? "bg-slate-100 text-slate-800" : "bg-amber-50 text-amber-900"}`}
                    title={numerosNotas[d.id] ? `Nota fiscal nº ${numerosNotas[d.id]}` : "O número será preenchido quando a gestão conferir a nota."}
                  >
                    {numerosNotas[d.id] ? `NF nº ${numerosNotas[d.id]}` : "NF sem nº conferido"}
                  </span>
                )}
                <span className={NOME} title={d.data_documento ? `${d.titulo} · documento de ${dataBr(d.data_documento)}` : d.titulo}>
                  {d.titulo}
                </span>
                {d.data_documento && <span className="flex-none text-xs tabular-nums text-slate-600" title="Data em que o documento foi feito">{dataBr(d.data_documento)}</span>}
                {remover(d)}
                {idx === docs.length - 1 && docs.length > 0 && pendentes.length === 0 && podeEnviar && !l.bloqueio && !(TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(l.tipo) && l.tipo !== "atesto" && (
                  <span title="Enviar uma nova versão: o documento atual vai para o histórico (nada é apagado). Use só se o documento mudou." className="flex-none">
                    {botaoEnviar(l.tipo, l.itemChave, `nova versão de ${l.rotulo}`)}
                  </span>
                )}
              </div>
              {avisosDoDocumento(d, docs.length, execucao).map((txt) => (
                <span key={txt} className="flex max-w-[22rem] items-start gap-1 rounded-md bg-amber-50 px-2 py-1 text-left text-xs text-amber-900" role="note">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> {txt}
                </span>
              ))}
            </div>
          ))}
          {pendentes.map((e) => (
            <div key={e.id} className={`${LINHA_ACOES} text-xs`}>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-900" title="Aguardando análise do gestor">Aguardando</span>
              {e.conta_email && contaAtual && e.conta_email !== contaAtual ? (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700" title={`Guardado na conta ${e.conta_email}.`}>
                  Conta anterior
                </span>
              ) : (
                <a href={`/api/documentos/arquivo/${e.id}`} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">
                  Abrir
                </a>
              )}
              <span className={NOME} title={`${e.nome} · ${e.data_documento ? `documento de ${dataBr(e.data_documento)} · ` : ""}enviado em ${dataBr(e.enviado_em.slice(0, 10))}`}>
                {e.nome}
              </span>
              {e.data_documento && <span className="flex-none tabular-nums text-slate-600" title="Data em que o documento foi feito">{dataBr(e.data_documento)}</span>}
              {gestor && publicoTipo && (
                <Link href={`/emendas/aprovacoes/analisar/${e.id}`} className="font-medium text-[#5B3FA8] hover:underline">
                  Tratar e publicar
                </Link>
              )}
            </div>
          ))}
          {devolvido && !pronto && (
            <p className="flex max-w-[22rem] items-start gap-1 rounded-md bg-red-50 px-2 py-1 text-left text-xs text-red-800">
              <Undo2 className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> Devolvido: {devolvido.motivo ?? "sem motivo informado"}
            </p>
          )}
          {l.gerar && gestor && !l.bloqueio && docs.length === 0 && pendentes.length === 0 && (
            <a href={l.gerar.href} target="_blank" rel="noopener noreferrer" title={l.gerar.dica} className="inline-flex items-center gap-1 text-xs font-medium text-[#5B3FA8] hover:underline">
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden /> {l.gerar.rotulo}
            </a>
          )}
          {docs.length === 0 && pendentes.length === 0 && (l.tipo === "atesto" && !l.bloqueio && estadoAtesto?.direta && estadoAtesto.podeGerarAtesto ? (
            estadoAtesto.atestoGeradoEm ? (
              <div className="flex max-w-full flex-col items-end gap-1">
                {mostrarEnviar && botaoEnviar(l.tipo, l.itemChave, l.rotulo)}
                <p className="flex flex-wrap items-center justify-end gap-x-2 text-xs text-slate-600">
                  <span>Gerado em {dataBr(estadoAtesto.atestoGeradoEm.slice(0, 10))}</span>
                  <a href={`/emendas/${emendaId}/atesto`} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">Abrir de novo</a>
                  <button type="button" onClick={() => void desfazerAtesto()} className="inline-flex items-center gap-1 text-slate-500 hover:text-red-700 hover:underline"><Undo2 className="h-3 w-3" aria-hidden />Desfazer</button>
                </p>
              </div>
            ) : (
              <div className="flex max-w-[22rem] flex-col items-end gap-1">
                <button type="button" className={BOTAO_GERAR} disabled={!estadoAtesto.podeGerar} title={estadoAtesto.podeGerar ? "Gera o atesto em PDF, no papel timbrado, para assinatura" : (estadoAtesto.motivo ?? undefined)} onClick={() => void gerarAtesto()}>
                  <FilePlus2 className="h-4 w-4" aria-hidden /> Gerar atesto
                </button>
                {!estadoAtesto.podeGerar && estadoAtesto.motivo && <p className="text-right text-xs text-amber-800">{estadoAtesto.motivo}</p>}
              </div>
            )
          ) : mostrarEnviar && !(l.tipo === "atesto" && estadoAtesto?.direta) ? botaoEnviar(l.tipo, l.itemChave, l.rotulo) : <span className="text-xs text-slate-600">{l.bloqueio ? "Bloqueado" : l.opcional ? "Opcional" : "Pendente"}</span>)}
          {(TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(l.tipo) && docs.length > 0 && pendentes.length === 0 && podeEnviar && !l.bloqueio && (
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              Mais notas fiscais (pode escolher várias) {botaoEnviar(l.tipo)}
            </div>
          )}
        </div>
        </div>
        <div className="col-start-2 flex min-w-0 flex-col gap-1.5">
          {sanear.map((q) => (
            <QuadroSanear key={q.id} q={q} emendaId={emendaId} docs={docsDrive} gestor={gestor} podeEnviar={podeEnviar} botaoEnviar={botaoEnviar} enviando={enviando} />
          ))}
          {gestor && eInstrumento && docs.length > 0 && saneamentosDaLinha.length === 0 && !manualAberto && (
            <button type="button" className="w-fit text-xs font-medium text-[#5B3FA8] hover:underline" onClick={() => definirSaneamentoManualAberto((x) => [...x, l.tipo])}>
              {l.tipo === "convenio" ? "Convênio errado ou desatualizado? Anexar aditivo ou convênio novo" : "Termo errado ou desatualizado? Anexar aditivo ou termo novo"}
            </button>
          )}
          <HistoricoLinha vigentes={docs} antigos={antigos} />
        </div>
      </li>
    );
  };

  const formularioNovo = (area: "publico" | "interno") => {
    const nomeObrigatorio = outroTipo !== "" && ehOutro(outroTipo);
    const nomeOk = outroNome.trim().length >= 3;
    return (
      <div className="mx-3.5 mb-1 flex flex-col gap-2 rounded-xl border border-violet-200 bg-violet-50/60 p-3 text-xs">
        <p className="font-semibold text-slate-800">
          Adicionar documento · {area === "publico" ? "área pública (portal, com tarja)" : "área interna (só a gestão vê)"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Qual documento" value={outroTipo} onChange={(e) => definirOutroTipo(e.target.value as TipoDrive | "")} className="h-8 max-w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800">
            <option value="">Escolha o documento…</option>
            {TIPOS_PRONTOS[area].map((t) => (
              <option key={t} value={t}>
                {ehOutro(t) ? "Outro (escolher o nome)…" : ROTULO_DRIVE[t]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={outroNome}
            onChange={(e) => definirOutroNome(e.target.value)}
            maxLength={120}
            placeholder={nomeObrigatorio ? "Nome do documento (obrigatório)" : "Nome do arquivo (opcional)"}
            aria-label="Nome do documento"
            className="h-8 min-w-0 flex-1 basis-56 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800"
          />
          {outroTipo && (!nomeObrigatorio || nomeOk) && botaoEnviar(outroTipo, undefined, undefined, "Anexar PDF", nomeOk ? outroNome.trim() : undefined)}
          <button type="button" className="text-slate-600 hover:underline" onClick={() => { definirOutroAberto(null); definirOutroTipo(""); definirOutroNome(""); }}>
            Cancelar
          </button>
        </div>
        {nomeObrigatorio && !nomeOk && <p className="text-slate-600">Dê um nome ao documento (mín. 3 letras) para liberar o envio.</p>}
        {outroTipo && !nomeObrigatorio && <p className="text-slate-600">Se já existe um documento deste tipo, o novo assume a linha e o anterior vai para o histórico (nada é apagado).</p>}
        {area === "publico" && outroTipo && <p className="text-slate-600">Depois de enviado, a gestão faz a tarja e a publicação em Aprovações.</p>}
        {erro && outroTipo === erro.tipo && (
          <span role="alert" className="text-red-800">
            {erro.mensagem}
          </span>
        )}
        {aviso && outroTipo === aviso.tipo && <span role="status" className="text-sky-900">{aviso.mensagem}</span>}
      </div>
    );
  };

  /** Documentos de nome livre já anexados (ou aguardando análise) no grupo. */
  const extrasDoGrupo = (area: "publico" | "interno") => {
    const tipo: TipoDrive = area === "publico" ? "outro_publico" : "outro_interno";
    const ligados = docsDrive.filter((d) => d.tipo === tipo);
    const esperando = enviados.filter((e) => e.tipo === tipo && e.status === "aguardando");
    if (ligados.length === 0 && esperando.length === 0) return null;
    return (
      <ul className="mx-3.5 mb-3.5 flex flex-col gap-1 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
        <li className="font-semibold text-slate-700">Outros documentos</li>
        {ligados.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Check className="h-4 w-4 text-emerald-600" aria-hidden />
            <span className="min-w-0 truncate text-slate-800" title={d.titulo}>{d.titulo}</span>
            {d.data_documento && <span className="tabular-nums text-slate-500">{dataBr(d.data_documento)}</span>}
            <a href={urlDocumento(d)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">Ver</a>
            {remover(d)}
          </li>
        ))}
        {esperando.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Clock3 className="h-4 w-4 text-amber-600" aria-hidden />
            <span className="min-w-0 truncate text-slate-800" title={e.nome}>{e.nome}</span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-900">Aguardando</span>
            <a href={`/api/documentos/arquivo/${e.id}`} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">Abrir</a>
            {gestor && area === "publico" && (
              <Link href={`/emendas/aprovacoes/analisar/${e.id}`} className="font-medium text-[#5B3FA8] hover:underline">Tratar e publicar</Link>
            )}
          </li>
        ))}
      </ul>
    );
  };

  const grupo = (g: { area: "publico" | "interno"; linhas: LinhaDocumento[]; titulo: string; legenda: string; icone: React.ReactNode; classe: string; divisor: string; cabecalho: string }) => {
    if (g.linhas.length === 0 && outroAberto !== g.area) return null;
    const estado = g.linhas.map((l) => {
      const tem = docsDrive.some((d) => d.tipo === l.tipo && (d.item_chave ?? undefined) === l.itemChave);
      const irregular = saneamentos.some((q) => q.tipoLinha === l.tipo);
      return irregular ? "alerta" : tem ? "ok" : "falta";
    });
    const prontas = estado.filter((e) => e !== "falta").length;
    const alertas = estado.filter((e) => e === "alerta").length;
    return (
      <details open className="group overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-label={g.titulo}>
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3.5 py-3">
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-[:not([open])]:-rotate-90" aria-hidden />
            <div className="min-w-0 flex-1 basis-56">
              <h3 className={`flex items-center gap-1.5 text-sm font-semibold ${g.cabecalho}`}>{g.icone}{g.titulo}</h3>
              <p className="text-xs text-slate-600">{g.legenda}</p>
            </div>
            {podeEnviar && !habilitacaoModo && (
              <button
                type="button"
                aria-label={`Adicionar documento (${g.area === "publico" ? "área pública" : "área interna"})`}
                title="Adicionar documento"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:border-[#6B4FBB] hover:text-[#5B3FA8]"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  definirOutroTipo("");
                  definirOutroNome("");
                  definirOutroAberto(outroAberto === g.area ? null : g.area);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            )}
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${alertas > 0 ? "bg-amber-100 text-amber-900" : prontas === g.linhas.length ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
              {prontas} de {g.linhas.length}{alertas > 0 ? ` · ${alertas} ${alertas === 1 ? "alerta" : "alertas"}` : ""}
            </span>
          </div>
          <div className="flex gap-1 px-3.5 pb-3 pl-10" aria-hidden>
            {estado.map((e, i) => (
              <i key={i} className={`h-[5px] flex-1 rounded-[3px] ${e === "ok" ? "bg-emerald-600" : e === "alerta" ? "bg-amber-600" : "bg-slate-200"}`} />
            ))}
          </div>
        </summary>
        {outroAberto === g.area && podeEnviar && formularioNovo(g.area)}
        <ol className="flex flex-col border-t border-slate-100 px-3.5 py-3.5">{g.linhas.map(linha)}</ol>
        {extrasDoGrupo(g.area)}
      </details>
    );
  };

  if (modo === "processo") return <ol className="flex flex-col rounded-2xl border border-slate-200 bg-white px-3.5 py-3.5">{linhas.map(linha)}</ol>;

  return (
    <div className="flex flex-col gap-2">
      {grupo({
        area: "publico",
        linhas: linhasTodas.filter((l) => ehPublico(l.tipo)),
        titulo: "Para o portal da transparência",
        legenda: "Ficam públicos. O gestor trata o documento (tarja de dados pessoais) antes de publicar.",
        icone: <Globe className="h-4 w-4" aria-hidden />,
        classe: "border-sky-200 bg-sky-50/60",
        divisor: "divide-sky-100",
        cabecalho: "text-sky-900",
      })}
      {grupo({
        area: "interno",
        linhas: linhasTodas.filter((l) => !ehPublico(l.tipo)),
        titulo: habilitacaoModo ? "Documentos de habilitação" : "Documentos internos",
        legenda: habilitacaoModo ? "Só a gestão vê. Cada documento só fica ligado depois da conferência da gestão, em Aprovações." : "Só a gestão vê. Não vão ao portal e não passam por tarja.",
        icone: <Lock className="h-4 w-4" aria-hidden />,
        classe: "border-slate-200 bg-slate-50",
        divisor: "divide-slate-200",
        cabecalho: "text-slate-800",
      })}

      {outrosLigados.length > 0 && (
        <div className="rounded-lg border border-slate-200 p-3">
          <p className="text-sm font-medium text-cataguases-marinho">Outros documentos ligados</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {outrosLigados.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-700">{ROTULO_DRIVE[d.tipo]}</span>
                <a href={urlDocumento(d)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">
                  Ver original
                </a>
                <span className={NOME} title={d.titulo}>
                  {d.titulo}
                </span>
                {remover(d)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {podeEnviar && permiteCorrecao && (
        <div className="text-xs">
          {!corrAberto ? (
            <button type="button" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dashed border-amber-500 bg-white px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-50" onClick={() => definirCorrAberto(true)}>
              <FileUp className="h-4 w-4" aria-hidden /> Adicionar outro documento (correção)
            </button>
          ) : (
            <div className="flex flex-col gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3">
              <p className="text-amber-950"><strong>Adicionar documento de correção.</strong> O documento atual não é apagado: se for do mesmo tipo, o novo assume a linha e o anterior vai para o histórico.</p>
              <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
                <legend className="mb-1 font-medium text-slate-800">Onde ele fica</legend>
                {([["publico", "Área pública (portal da transparência, com tarja)"], ["interno", "Área interna (só a gestão vê)"]] as const).map(([v, rot]) => (
                  <label key={v} className="inline-flex cursor-pointer items-center gap-1.5">
                    <input type="radio" name="area-correcao" checked={corrArea === v} onChange={() => { definirCorrArea(v); definirCorrTipo(""); }} />
                    {rot}
                  </label>
                ))}
              </fieldset>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Tipo do documento" value={corrTipo} onChange={(e) => definirCorrTipo(e.target.value as TipoDrive | "")} className="h-8 max-w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800">
                  <option value="">Escolha o tipo…</option>
                  {tiposDaArea.map((t) => (
                    <option key={t} value={t}>
                      {ehOutro(t) ? "Outro (escolher o nome)…" : ROTULO_DRIVE[t]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={corrNome}
                  onChange={(e) => definirCorrNome(e.target.value)}
                  maxLength={120}
                  placeholder={corrTipo && ehOutro(corrTipo) ? "Nome do documento (obrigatório)" : "Nome do arquivo (opcional; sem ele vale o nome padrão)"}
                  aria-label="Nome do novo documento"
                  className="h-8 min-w-0 flex-1 basis-60 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800"
                />
                {corrTipo && (!ehOutro(corrTipo) || corrNome.trim().length >= 3) && botaoEnviar(corrTipo, undefined, undefined, "Anexar", corrNome.trim().length >= 3 ? corrNome.trim() : undefined)}
                <button type="button" className="text-slate-600 hover:underline" onClick={() => { definirCorrAberto(false); definirCorrTipo(""); definirCorrNome(""); }}>
                  Cancelar
                </button>
              </div>
              {corrTipo && corrArea === "publico" && <p className="text-slate-700">Documento público: depois de enviado, a gestão faz a tarja e a publicação em Aprovações.</p>}
              {erro && corrTipo === erro.tipo && (
                <span role="alert" className="text-red-800">
                  {erro.mensagem}
                </span>
              )}
            </div>
          )}
        </div>
      )}
      {pode && !prontoParaEnviar && <p className="text-xs text-slate-500">O envio de documentos ainda não está configurado: peça ao administrador para conectar o Drive em Configurações → Documentos.</p>}
    </div>
  );
}


// "Já gerei este documento" fica guardado no navegador (o botão Gerar passa a Anexar assinado).
const EVENTO_GERADO = "documento-gerado";
const assinarGerados = (aviso: () => void) => {
  window.addEventListener(EVENTO_GERADO, aviso);
  return () => window.removeEventListener(EVENTO_GERADO, aviso);
};
const lerGerado = (chave: string) => {
  try { return localStorage.getItem(chave) === "1"; } catch { return false; }
};
const gravarGerado = (chave: string) => {
  try { localStorage.setItem(chave, "1"); } catch { /* sem armazenamento: segue sem lembrar */ }
  window.dispatchEvent(new Event(EVENTO_GERADO));
};

const dataCurta = (iso: string | null | undefined) => (iso ? dataBr(iso.slice(0, 10)) : "");

/** Histórico da linha: linha do tempo das versões (a vigente no alto), antigas riscadas e o registro da regularização. Nada é apagado. Recolhido por padrão. */
function HistoricoLinha({ vigentes, antigos }: { vigentes: DocumentoDrive[]; antigos: DocumentoDrive[] }) {
  const total = antigos.length;
  if (total === 0) return null;
  const ordenados = [...antigos].sort((a, b) => (b.substituido_em ?? "").localeCompare(a.substituido_em ?? ""));
  const nVersoes = total + vigentes.length;
  return (
    <details className="group rounded-lg text-xs open:border open:border-slate-200 open:bg-slate-50 open:px-2.5 open:py-1.5">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 py-0.5 text-slate-600 hover:text-cataguases-marinho [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-[:not([open])]:-rotate-90" aria-hidden />
        <History className="h-3.5 w-3.5" aria-hidden /> Histórico · {total + vigentes.length} {total + vigentes.length === 1 ? "registro" : "registros"}
      </summary>
      <ol className="mt-1.5 flex flex-col pl-1">
        {vigentes.map((d, i) => {
          const regularizacao = ordenados[0]?.motivo_substituicao;
          return (
            <li key={d.id} className="relative grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2 pb-2.5 before:absolute before:bottom-0 before:left-[0.4375rem] before:top-4 before:w-0.5 before:bg-slate-200 last:pb-0 last:before:hidden">
              <span className="z-[1] grid h-4 w-4 place-items-center rounded-full bg-emerald-600 text-[0.5625rem] font-bold text-white">{nVersoes - i}</span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-2">
                  <b className="font-semibold text-slate-800">v{nVersoes - i} · vigente</b>
                  <span className="text-slate-500">{dataCurta(d.data_documento ?? d.criado_em)}</span>
                  <span className="min-w-0 truncate text-slate-600" title={d.titulo}>{d.titulo}</span>
                </span>
                {regularizacao && <span className="border-l-[3px] border-emerald-500 pl-2 text-slate-600"><b>Regularização:</b> {regularizacao}</span>}
              </div>
            </li>
          );
        })}
        {ordenados.map((a, i) => (
          <li key={a.id} className="relative grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2 pb-2.5 before:absolute before:bottom-0 before:left-[0.4375rem] before:top-4 before:w-0.5 before:bg-slate-200 last:pb-0 last:before:hidden">
            <span className="z-[1] grid h-4 w-4 place-items-center rounded-full bg-slate-200 text-[0.5625rem] font-bold text-slate-600">{total - i}</span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="min-w-0 truncate text-slate-400 line-through" title={a.titulo}>{a.titulo}</span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">Substituído em {dataCurta(a.substituido_em)}</span>
                <a href={urlDocumento(a)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">Ver</a>
              </span>
              <span className="text-slate-500">{i === ordenados.length - 1 ? "Original · " : ""}{dataCurta(a.data_documento ?? a.criado_em)}</span>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** "Para sanear": a irregularidade aparece dentro da própria etapa, com os passos para corrigi-la. Some quando a pendência baixa; o registro fica no histórico. */
function QuadroSanear({ q, emendaId, docs, gestor, podeEnviar, botaoEnviar, enviando }: { q: Saneamento; emendaId: string; docs: DocumentoDrive[]; gestor: boolean; podeEnviar: boolean; botaoEnviar: (tipo: TipoDrive, itemChave?: string, rotulo?: string, texto?: string) => React.ReactNode; enviando: { tipo: TipoDrive } | null }) {
  const chaveLocal = (chave: string) => `gerado:${emendaId}:${q.id}:${chave}`;
  const marcas = React.useSyncExternalStore(assinarGerados, () => q.passos.map((p) => (lerGerado(chaveLocal(p.chave)) ? "1" : "0")).join(""), () => "");
  const gerados = Object.fromEntries(q.passos.map((p, i) => [p.chave, marcas[i] === "1"]));
  const proximo = q.passos.findIndex((p) => !p.feito && !p.bloqueio);
  return (
    <div role="group" aria-label={`Para sanear: ${q.titulo}`}>
      <div className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-amber-950">
          <AlertTriangle className="h-4 w-4 flex-none text-amber-700" aria-hidden />
          <strong>Para sanear</strong>
          <span className="text-amber-900">{q.titulo.replace(/^Irregular · /, "")}</span>
        </p>
        <p className="text-xs text-amber-900">{q.detalhe}</p>
        <ol className="flex flex-col gap-1.5">
          {q.passos.map((p, i) => {
            const vez = i === proximo;
            const doc = p.tipoDoc && !p.novaVersao ? docs.find((d) => d.tipo === p.tipoDoc || (p.tipoDoc === "termo_aditivo" && d.aditivo_corretivo)) : undefined;
            return (
              <li key={p.chave} className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border bg-white px-2.5 py-1.5 text-xs ${p.bloqueio && !p.feito ? "border-slate-200 text-slate-400" : "border-amber-200 text-slate-800"}`}>
                <span className={`grid h-5 w-5 flex-none place-items-center rounded-full text-[0.625rem] font-bold ${p.feito ? "bg-emerald-600 text-white" : vez ? "bg-amber-700 text-white" : "bg-slate-200 text-slate-600"}`}>
                  {p.feito ? <Check className="h-3 w-3" aria-hidden /> : p.bloqueio ? <Lock className="h-3 w-3" aria-hidden /> : i + 1}
                </span>
                <strong className="font-medium">{p.rotulo}</strong>
                {p.feito && doc && (
                  <a href={urlDocumento(doc)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">Ver</a>
                )}
                {!p.feito && !p.bloqueio && p.tipoDoc && (
                  <span className="flex flex-wrap items-center gap-2">
                    {p.gerar && gestor && !p.novaVersao && !gerados[p.chave] && (
                      <a
                        href={p.gerar.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={BOTAO_GERAR}
                        onClick={() => {
                          gravarGerado(chaveLocal(p.chave));
                        }}
                      >
                        <FilePlus2 className="h-4 w-4" aria-hidden /> {p.gerar.rotulo}
                      </a>
                    )}
                    {(gerados[p.chave] || !p.gerar || p.novaVersao || !gestor) && podeEnviar && (
                      <>
                        {gerados[p.chave] && p.gerar && <a href={p.gerar.href} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">abrir de novo</a>}
                        {botaoEnviar(p.tipoDoc, p.itemChave, p.rotulo, p.novaVersao ? "Anexar novo" : "Anexar assinado")}
                      </>
                    )}
                    {enviando?.tipo === p.tipoDoc && <span className="text-slate-500">enviando…</span>}
                  </span>
                )}
                {p.bloqueio && !p.feito && <span>{p.bloqueio}</span>}
                {p.dica && !p.feito && !p.bloqueio && <span className="text-slate-600">{p.dica}</span>}
                {p.novaVersao && !p.feito && !p.bloqueio && <span className="text-slate-500">o termo novo assume a linha; o atual vai para o histórico</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
