"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Check, ChevronDown, CircleDashed, Clock3, FilePlus2, FileUp, Globe, History, Lock, Undo2 } from "lucide-react";

import { JanelaFicha } from "@/components/modulo/janela-ficha";
import { MarcaEstado } from "@/components/emendas/ui";
import { useDialogos } from "@/components/ui/dialogos";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import { confirmarDataDoDocumento } from "@/lib/documentos/pedir-data-documento";
import { removerDocumentoDrive } from "@/lib/emendas/actions-drive";
import { listarNotasDaEmenda, marcarAtestoGerado, type EstadoNotas } from "@/lib/emendas/actions-notas";
import { concluirEnvioDocumento, iniciarEnvioDocumento } from "@/lib/emendas/actions-envio";
import { ROTULO_DRIVE, TIPOS_DRIVE_MULTIPLOS, TIPOS_DRIVE_PUBLICOS, avisosDoDocumento, montarFicha, urlDocumento, type ContextoFicha, type DocumentoDrive, type TipoDrive } from "@/lib/emendas/documentos-drive";
import { brl, dataBr } from "@/lib/emendas/regras";
import type { Resultado } from "@/lib/emendas/actions";
import type { Saneamento } from "@/lib/emendas/saneamento";
import type { DocumentoEnviadoRow } from "@/types/emendas";

/** Uma linha da lista: o documento que a emenda precisa ter (por lei ou para comprovar o cumprimento). */
export type LinhaDocumento = { tipo: TipoDrive; /** Habilitação: item do checklist. */ itemChave?: string; rotulo: string; base?: string; detalhe?: string; /** Motivo pelo qual ainda não dá para enviar este documento. */ bloqueio?: string; /** Subitem de outra linha (ex.: despacho saneador sob o extrato). */ sub?: boolean; /** Não é exigido: só quando se aplica. */ opcional?: boolean; /** Link discreto que gera o documento do passo (PDF no papel timbrado), só para o gestor. */ gerar?: { href: string; rotulo: string; dica?: string } };

type Executar = (acao: () => Promise<Resultado>) => Promise<Resultado>;

const BOTAO_ENVIAR = "inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center gap-1 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-medium text-[#5B3FA8] hover:bg-slate-50 focus-within:ring-2 focus-within:ring-[#6B4FBB]";
const BOTAO_GERAR = "inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[color:var(--modulo-texto)] px-2.5 py-0.5 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45";
const NOME = "min-w-0 max-w-[9rem] truncate text-[0.6875rem] text-slate-400";
const LINHA_ACOES = "flex max-w-full flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap";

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
  const [enviando, definirEnviando] = React.useState<{ tipo: TipoDrive; itemChave?: string; pct: number; texto?: string } | null>(null);
  const [aviso, definirAviso] = React.useState<{ tipo: TipoDrive; itemChave?: string; mensagem: string } | null>(null);
  const [erro, definirErro] = React.useState<{ tipo: TipoDrive; itemChave?: string; mensagem: string } | null>(null);
  const [outroAberto, definirOutroAberto] = React.useState(false);
  const [outroTipo, definirOutroTipo] = React.useState<TipoDrive | "">("");
  const podeEnviar = pode && prontoParaEnviar;

  async function enviar(tipo: TipoDrive, arquivo: File, itemChave?: string) {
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
      const ini = await iniciarEnvioDocumento({ emendaId, tipo, itemChave, mime: "application/pdf", tamanho: paraEnviar.size });
      if (!ini.sucesso) throw new Error(ini.erro);
      const driveFileId = await enviarParaGoogle(ini.urlEnvio, paraEnviar, (pct) => definirEnviando({ tipo, itemChave, pct }));
      const r = await executar(() => concluirEnvioDocumento({ emendaId, tipo, itemChave, driveFileId, nome: ini.nome, dataDocumento: dataDocumento ?? undefined }));
      if (!r.sucesso) throw new Error(r.erro);
      definirOutroAberto(false);
      definirOutroTipo("");
    } catch (e) {
      definirErro({ tipo, itemChave, mensagem: e instanceof Error ? e.message : "Não foi possível enviar." });
    } finally {
      definirEnviando(null);
    }
  }

  /** Vários PDFs de uma vez (tipos que aceitam mais de um, como a nota fiscal): um depois do outro, mostrando "2/5". */
  async function enviarVarios(tipo: TipoDrive, arquivos: File[], itemChave?: string) {
    if (arquivos.length === 1) return enviar(tipo, arquivos[0], itemChave);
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

  const botaoEnviar = (tipo: TipoDrive, itemChave?: string, rotulo?: string, texto?: string) => (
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
          if (fs.length > 0) void enviarVarios(tipo, fs, itemChave);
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
        className="text-xs text-slate-500 hover:text-red-700 hover:underline"
        onClick={async () => {
          if (await confirmar({ titulo: "Remover o vínculo com este documento?", mensagem: `“${d.titulo}”. O arquivo continua no Drive.`, rotuloConfirmar: "Remover", tom: "perigo" })) void executar(() => removerDocumentoDrive(d.id, emendaId));
        }}
      >
        Remover
      </button>
    );

  const habilitacaoModo = modo === "habilitacao";
  const linhasTodas: LinhaDocumento[] = linhas;
  // Termo aditivo e despacho saneador não são linhas fixas: aparecem no quadro "Para sanear" e, depois, no histórico do termo/extrato.
  const tiposDasLinhas = new Set<TipoDrive>([...linhasTodas.map((l) => l.tipo), "termo_aditivo", "extrato_saneador"]);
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
  const outrosDisponiveis = habilitacaoModo ? [] : outrosTipos.filter((t) => !docsDrive.some((d) => d.tipo === t) && !enviados.some((e) => e.tipo === t && e.status === "aguardando"));
  const outrosLigados = habilitacaoModo ? [] : docsDrive.filter((d) => !tiposDasLinhas.has(d.tipo) && d.tipo !== "habilitacao" && d.tipo !== "impedimento");

  const ehPublico = (t: TipoDrive) => (TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(t);
  const linha = (l: LinhaDocumento) => {
    const docs = docsDrive.filter((d) => d.tipo === l.tipo && (d.item_chave ?? undefined) === l.itemChave);
    // Envios que ainda não viraram documento ligado: aguardando análise ou devolvidos (só o último devolvido).
    const pendentes = enviados.filter((e) => e.tipo === l.tipo && (e.item_chave ?? undefined) === l.itemChave && e.status === "aguardando");
    const devolvido = enviados.filter((e) => e.tipo === l.tipo && (e.item_chave ?? undefined) === l.itemChave && e.status === "devolvido").at(-1);
    const publicoTipo = (TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(l.tipo);
    const pronto = docs.length > 0;
    const sanear = saneamentos.filter((q) => q.tipoLinha === l.tipo);
    const antigos = historico.filter((h) => h.tipo === l.tipo && (h.item_chave ?? undefined) === l.itemChave);
    // Documentos que regularizam esta linha: o termo aditivo do termo, o despacho saneador do extrato (vigentes e antigos).
    const tipoExtra: TipoDrive | null = l.tipo === "termo" || l.tipo === "convenio" ? "termo_aditivo" : l.tipo === "extrato" ? "extrato_saneador" : null;
    const extras = tipoExtra ? [...docsDrive, ...historico].filter((x) => x.tipo === tipoExtra) : [];
    // Um documento por linha: o botão de enviar só volta depois de remover o anterior (ou se o envio foi devolvido).
    const mostrarEnviar = podeEnviar && !l.bloqueio && docs.length === 0 && pendentes.length === 0;
    return (
      <li key={`${l.tipo}:${l.itemChave ?? ""}`} className={`flex flex-wrap items-start gap-x-3 gap-y-2 py-3 ${l.sub ? "ml-6 border-l-2 border-sky-200 bg-white/50 pl-3 pr-3" : "px-3"}`}>
        <span className="grid h-6 w-6 shrink-0 place-items-center">
          {pronto ? <MarcaEstado estado="completo" /> : pendentes.length > 0 ? <Clock3 className="h-5 w-5 text-amber-600" aria-hidden /> : <CircleDashed className="h-5 w-5 text-slate-400" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-sm text-cataguases-marinho">{l.sub ? "↳ " : ""}{l.rotulo}{l.opcional && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-600">se necessário</span>}</p>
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
          {docs.map((d) => (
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
          {docs.length > 0 && pendentes.length === 0 && podeEnviar && !l.bloqueio && !(TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(l.tipo) && l.tipo !== "atesto" && (
            <span className="text-xs text-slate-500" title="O documento novo assume a linha; o atual passa para o histórico (nada é apagado)">
              {botaoEnviar(l.tipo, l.itemChave, `nova versão de ${l.rotulo}`, "Nova versão")}
            </span>
          )}
          {(TIPOS_DRIVE_MULTIPLOS as readonly string[]).includes(l.tipo) && docs.length > 0 && pendentes.length === 0 && podeEnviar && !l.bloqueio && (
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              Mais notas fiscais (pode escolher várias) {botaoEnviar(l.tipo)}
            </div>
          )}
        </div>
        {sanear.map((q) => (
          <QuadroSanear key={q.id} q={q} emendaId={emendaId} docs={docsDrive} gestor={gestor} podeEnviar={podeEnviar} botaoEnviar={botaoEnviar} enviando={enviando} />
        ))}
        <HistoricoLinha vigentes={docs} antigos={antigos} extras={extras} />
      </li>
    );
  };

  const grupo = (g: { linhas: LinhaDocumento[]; titulo: string; legenda: string; icone: React.ReactNode; classe: string; divisor: string; cabecalho: string }) => {
    if (g.linhas.length === 0) return null;
    const prontas = g.linhas.filter((l) => docsDrive.some((d) => d.tipo === l.tipo && (d.item_chave ?? undefined) === l.itemChave)).length;
    return (
      <details open className={`group overflow-hidden rounded-lg border ${g.classe}`} aria-label={g.titulo}>
        <summary className={`flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-2 [&::-webkit-details-marker]:hidden ${g.cabecalho}`}>
          <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-[:not([open])]:-rotate-90" aria-hidden />
          {g.icone}
          <h3 className="text-sm font-semibold">{g.titulo}</h3>
          <span className="text-xs opacity-80">{g.legenda}</span>
          <span className="ml-auto rounded-full bg-white/70 px-2 py-0.5 text-xs font-medium tabular-nums">
            {prontas} de {g.linhas.length}
          </span>
        </summary>
        <ul className={`divide-y border-t ${g.divisor} ${g.classe.split(" ")[0]}`}>{g.linhas.map(linha)}</ul>
      </details>
    );
  };

  if (modo === "processo") return <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">{linhas.map(linha)}</ul>;

  return (
    <div className="flex flex-col gap-2">
      {grupo({
        linhas: linhasTodas.filter((l) => ehPublico(l.tipo)),
        titulo: "Para o portal da transparência",
        legenda: "Ficam públicos. O gestor trata o documento (tarja de dados pessoais) antes de publicar.",
        icone: <Globe className="h-4 w-4" aria-hidden />,
        classe: "border-sky-200 bg-sky-50/60",
        divisor: "divide-sky-100",
        cabecalho: "text-sky-900",
      })}
      {grupo({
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

      {podeEnviar && outrosDisponiveis.length > 0 && (
        <div className="text-xs">
          {!outroAberto ? (
            <button type="button" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1 text-xs font-medium text-[#5B3FA8] hover:bg-slate-50" onClick={() => definirOutroAberto(true)}>
              <FileUp className="h-4 w-4" aria-hidden /> Adicionar outro documento
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-2">
              <select value={outroTipo} onChange={(e) => definirOutroTipo(e.target.value as TipoDrive | "")} className="h-8 max-w-full rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800">
                <option value="">Escolha o tipo…</option>
                {outrosDisponiveis.map((t) => (
                  <option key={t} value={t}>
                    {ROTULO_DRIVE[t]}
                  </option>
                ))}
              </select>
              {outroTipo && botaoEnviar(outroTipo)}
              {erro && outrosTipos.includes(erro.tipo) && (
                <span role="alert" className="text-red-800">
                  {erro.mensagem}
                </span>
              )}
              <button type="button" className="text-slate-500 hover:underline" onClick={() => definirOutroAberto(false)}>
                Cancelar
              </button>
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

/** Histórico da linha: versões antigas riscadas (nada é apagado) e os documentos que a regularizaram. Recolhido por padrão. */
function HistoricoLinha({ vigentes, antigos, extras }: { vigentes: DocumentoDrive[]; antigos: DocumentoDrive[]; extras: DocumentoDrive[] }) {
  const total = antigos.length + extras.length;
  if (total === 0) return null;
  const ordenados = [...antigos].sort((a, b) => (b.substituido_em ?? "").localeCompare(a.substituido_em ?? ""));
  return (
    <details className="group basis-full pl-9 text-xs">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 py-0.5 text-slate-600 hover:text-cataguases-marinho [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-[:not([open])]:-rotate-90" aria-hidden />
        <History className="h-3.5 w-3.5" aria-hidden /> Histórico · {total} {total === 1 ? "registro" : "registros"}
      </summary>
      <ol className="mt-1 flex flex-col gap-1.5 border-l-2 border-slate-200 pl-3">
        {vigentes.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="rounded-full bg-violet-50 px-1.5 py-0.5 font-medium text-[#5B3FA8]">vigente</span>
            <span className="min-w-0 truncate text-slate-700" title={d.titulo}>{d.titulo}</span>
            <span className="text-slate-500">{dataCurta(d.criado_em)}</span>
          </li>
        ))}
        {extras.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="rounded-full bg-sky-50 px-1.5 py-0.5 font-medium text-sky-900">{x.tipo === "termo_aditivo" ? "Aditivo" : "Despacho"}</span>
            <span className={`min-w-0 truncate ${x.substituido_em ? "text-slate-400 line-through" : "text-slate-700"}`} title={x.titulo}>{x.titulo}</span>
            <span className="text-slate-500">{dataCurta(x.data_documento ?? x.criado_em)}</span>
            <a href={urlDocumento(x)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">Ver</a>
          </li>
        ))}
        {ordenados.map((a) => (
          <li key={a.id} className="flex flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">Substituído {dataCurta(a.substituido_em)}</span>
              <span className="min-w-0 truncate text-slate-400 line-through" title={a.titulo}>{a.titulo}</span>
              <a href={urlDocumento(a)} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">Ver</a>
            </span>
            {a.motivo_substituicao && <span className="border-l-2 border-emerald-500 pl-2 text-slate-600">{a.motivo_substituicao}</span>}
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
    <div className="basis-full pl-9" role="group" aria-label={`Para sanear: ${q.titulo}`}>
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
            const doc = p.tipoDoc && !p.novaVersao ? docs.find((d) => d.tipo === p.tipoDoc) : undefined;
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
                        {botaoEnviar(p.tipoDoc, undefined, p.rotulo, p.novaVersao ? "Anexar novo" : "Anexar assinado")}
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
