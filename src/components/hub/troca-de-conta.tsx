"use client";

import * as React from "react";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { Archive, CheckCircle2, Upload } from "lucide-react";

import { useDialogos } from "@/components/ui/dialogos";
import { caminhoNoZip, lerManifesto, montarManifesto, NOME_MANIFESTO, planoDeImportacao, type PlanoImportacao } from "@/lib/documentos/backup";
import { concluirImportacaoArquivo, consultarImportacao, definirTroca, iniciarImportacaoArquivo, listarParaBackup, registrarBackupConcluido } from "@/lib/documentos/actions-troca";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import type { StatusArmazenamento } from "@/lib/documentos/config";
import { AvisoOk } from "@/components/ui/toaster";

const BOTAO = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-cataguases-marinho px-3.5 py-1 text-sm font-medium text-white hover:brightness-125 disabled:opacity-50";
const BOTAO_2 = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1 text-sm text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

function baixar(nome: string, dados: Uint8Array) {
  const url = URL.createObjectURL(new Blob([dados as BlobPart], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Antes de conectar OUTRA conta com envios feitos: manter os dados (com backup em ZIP) ou recomeçar na conta nova. */
export function TrocaDeConta({ status }: { status: StatusArmazenamento }) {
  const { confirmar } = useDialogos();
  const [pendente, iniciar] = React.useTransition();
  const [modo, setModo] = React.useState<"manter" | "nova">(status.trocaModo ?? "manter");
  const [aviso, setAviso] = React.useState<Aviso>(null);
  const [progresso, setProgresso] = React.useState<string | null>(null);
  const liberada = status.trocaModo === "nova" || (status.trocaModo === "manter" && !!status.backupEm);

  const fazerBackup = () =>
    iniciar(async () => {
      setAviso(null);
      const lista = await listarParaBackup();
      if (!lista.sucesso) return setAviso({ tipo: "erro", texto: lista.erro });
      const { arquivos } = lista.manifesto;
      const zip: Record<string, Uint8Array> = {};
      const falhas: string[] = [];
      for (let i = 0; i < arquivos.length; i++) {
        const a = arquivos[i];
        setProgresso(`Baixando ${i + 1} de ${arquivos.length}…`);
        try {
          const r = await fetch(`/api/documentos/arquivo/${a.id}`, { cache: "no-store" });
          if (!r.ok) throw new Error(String(r.status));
          zip[caminhoNoZip(a.id)] = new Uint8Array(await r.arrayBuffer());
        } catch {
          falhas.push(a.nome);
        }
      }
      setProgresso(null);
      if (falhas.length > 0) return setAviso({ tipo: "erro", texto: `Backup incompleto: não foi possível baixar ${falhas.length} arquivo(s) (${falhas.slice(0, 3).join("; ")}${falhas.length > 3 ? "…" : ""}). Nada foi liberado; tente de novo.` });
      const manifesto = montarManifesto({ geradoEm: lista.manifesto.geradoEm, contaOrigem: lista.manifesto.contaOrigem, arquivos, linksExternos: lista.manifesto.linksExternos });
      zip[NOME_MANIFESTO] = strToU8(JSON.stringify(manifesto, null, 2));
      baixar(`backup-documentos-${new Date().toISOString().slice(0, 10)}.zip`, zipSync(zip, { level: 0 }));
      const r = await registrarBackupConcluido(arquivos.length);
      setAviso(r.sucesso ? { tipo: "ok", texto: `Backup baixado (${arquivos.length} arquivo(s)). Guarde o ZIP: ele é o que será importado na conta nova.` } : { tipo: "erro", texto: r.erro });
    });

  const recomecar = () =>
    iniciar(async () => {
      if (!(await confirmar({ titulo: "Recomeçar na conta nova?", mensagem: "Os envios antigos continuam no histórico com o selo “Conta anterior”, mas deixam de abrir pela plataforma. Nada é apagado.", rotuloConfirmar: "Recomeçar" }))) return;
      const r = await definirTroca("nova");
      setAviso(r.sucesso ? null : { tipo: "erro", texto: r.erro });
    });

  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm text-slate-800">
      <p className="font-medium text-cataguases-marinho">Trocar de conta do Google</p>
      <p className="mt-0.5 text-xs text-slate-600">Há {status.totalEnvios} documento(s) enviado(s) pela plataforma. Escolha o que fazer com eles antes de conectar a outra conta.</p>
      <fieldset className="mt-2 flex flex-col gap-1.5">
        <label className="flex items-start gap-2">
          <input type="radio" name="troca" checked={modo === "manter"} onChange={() => setModo("manter")} className="mt-1" />
          <span><b>Manter os dados</b> — baixa um backup (ZIP) agora e importa na conta nova depois.</span>
        </label>
        <label className="flex items-start gap-2">
          <input type="radio" name="troca" checked={modo === "nova"} onChange={() => setModo("nova")} className="mt-1" />
          <span><b>Conta nova</b> — recomeça do zero. Os envios antigos ficam no histórico como “Conta anterior”.</span>
        </label>
      </fieldset>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {modo === "manter" ? (
          <button type="button" className={BOTAO_2} disabled={pendente || !status.conectado} onClick={fazerBackup}>
            <Archive className="h-4 w-4" aria-hidden /> {status.backupEm ? "Refazer backup (ZIP)" : "Fazer backup (ZIP)"}
          </button>
        ) : (
          <button type="button" className={BOTAO_2} disabled={pendente} onClick={recomecar}>Escolher “conta nova”</button>
        )}
        {liberada && (status.trocaModo === modo) && (
          <>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-800"><CheckCircle2 className="h-4 w-4" aria-hidden /> {modo === "manter" ? "Backup feito." : "Escolha registrada."}</span>
            <a href="/api/documentos/google/conectar" className={BOTAO}>Conectar a nova conta</a>
          </>
        )}
        {status.trocaModo && (
          <button type="button" className="text-xs text-slate-500 hover:underline" disabled={pendente} onClick={() => iniciar(async () => { await definirTroca(null); })}>Cancelar troca</button>
        )}
      </div>
      {progresso && <p role="status" className="mt-2 text-xs text-slate-600">{progresso}</p>}
      {aviso && (aviso.tipo === "ok" ? <AvisoOk>{aviso.texto}</AvisoOk> : <p role="alert" className="mt-2 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-800">{aviso.texto}</p>)}
    </div>
  );
}

type Resultado = { feitos: number; falhas: { nome: string; erro: string }[] };

/** Depois de conectar a conta nova: sobe os PDFs do backup para a estrutura de pastas e refaz os vínculos. Pode ser repetido sem duplicar. */
export function ImportarBackup({ status }: { status: StatusArmazenamento }) {
  const [pendente, iniciar] = React.useTransition();
  const [aviso, setAviso] = React.useState<Aviso>(null);
  const [plano, setPlano] = React.useState<PlanoImportacao | null>(null);
  const [zip, setZip] = React.useState<Record<string, Uint8Array> | null>(null);
  const [externos, setExternos] = React.useState(0);
  const [andamento, setAndamento] = React.useState<string | null>(null);
  const [resultado, setResultado] = React.useState<Resultado | null>(null);

  const escolher = (arquivo: File | null) =>
    iniciar(async () => {
      setAviso(null);
      setPlano(null);
      setResultado(null);
      if (!arquivo) return;
      try {
        const lido = unzipSync(new Uint8Array(await arquivo.arrayBuffer()));
        const bruto = lido[NOME_MANIFESTO];
        if (!bruto) return setAviso({ tipo: "erro", texto: "Este ZIP não tem o manifesto do backup." });
        const m = lerManifesto(strFromU8(bruto));
        if (!m.ok) return setAviso({ tipo: "erro", texto: m.erro });
        const c = await consultarImportacao(m.manifesto.arquivos.map((a) => a.id));
        if (!c.sucesso) return setAviso({ tipo: "erro", texto: c.erro });
        setZip(lido);
        setExternos(m.manifesto.linksExternos.length);
        setPlano(planoDeImportacao(m.manifesto, new Set(Object.keys(lido)), new Set(c.pendentes), new Set(c.existentes)));
      } catch {
        setAviso({ tipo: "erro", texto: "Não foi possível ler o ZIP. Ele está íntegro?" });
      }
    });

  const importar = () =>
    iniciar(async () => {
      if (!plano || !zip) return;
      const res: Resultado = { feitos: 0, falhas: [] };
      for (let i = 0; i < plano.importar.length; i++) {
        const item = plano.importar[i];
        setAndamento(`Importando ${i + 1} de ${plano.importar.length}: ${item.nome}`);
        try {
          const bytes = zip[item.arquivo];
          if (!bytes || bytes.length < 5 || strFromU8(bytes.slice(0, 5)) !== "%PDF-") throw new Error("o arquivo do ZIP não é um PDF");
          const ini = await iniciarImportacaoArquivo({ id: item.id, tamanho: bytes.length });
          if (!ini.sucesso) throw new Error(ini.erro);
          const driveFileId = await enviarParaGoogle(ini.urlEnvio, new Blob([bytes as BlobPart], { type: "application/pdf" }));
          const fim = await concluirImportacaoArquivo({ id: item.id, driveFileId });
          if (!fim.sucesso) throw new Error(fim.erro);
          res.feitos++;
        } catch (e) {
          res.falhas.push({ nome: item.nome, erro: e instanceof Error ? e.message : "falhou" });
        }
      }
      setAndamento(null);
      setResultado(res);
      setPlano(null);
      setZip(null);
      setAviso(res.falhas.length === 0 ? { tipo: "ok", texto: `Importação concluída: ${res.feitos} arquivo(s) na conta nova.` } : { tipo: "erro", texto: `${res.feitos} importado(s), ${res.falhas.length} com falha. Repita a importação com o mesmo ZIP: só o que faltou sobe de novo.` });
    });

  if (!status.conectado || !status.pastasProntas || status.foraDaContaAtual === 0) return null;
  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-sm text-slate-800">
      <p className="font-medium text-cataguases-marinho">Importar backup</p>
      <p className="mt-0.5 text-xs text-slate-600">{status.foraDaContaAtual} documento(s) ainda estão na conta anterior. Escolha o ZIP do backup para trazê-los para esta conta, nas pastas certas.</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input type="file" accept=".zip,application/zip" disabled={pendente} onChange={(e) => escolher(e.target.files?.[0] ?? null)} className="text-sm text-slate-700 file:mr-2 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-2 file:py-1 file:text-sm" />
        {plano && plano.importar.length > 0 && (
          <button type="button" className={BOTAO} disabled={pendente} onClick={importar}>
            <Upload className="h-4 w-4" aria-hidden /> Importar {plano.importar.length} arquivo(s)
          </button>
        )}
      </div>
      {plano && (
        <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
          <li>{plano.importar.length} para importar</li>
          {plano.jaNaConta.length > 0 && <li>{plano.jaNaConta.length} já estão na conta atual (serão pulados)</li>}
          {plano.semArquivo.length > 0 && <li>{plano.semArquivo.length} constam no manifesto mas o PDF não veio no ZIP</li>}
          {plano.desconhecidos.length > 0 && <li>{plano.desconhecidos.length} não existem mais na plataforma (ignorados)</li>}
          {externos > 0 && <li>{externos} documento(s) ligados por link externo não são arquivos da plataforma e não são copiados (copie-os à mão no Drive)</li>}
        </ul>
      )}
      {andamento && <p role="status" className="mt-2 text-xs text-slate-600">{andamento}</p>}
      {resultado && resultado.falhas.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-xs text-red-800">
          {resultado.falhas.slice(0, 10).map((f) => (
            <li key={f.nome}>{f.nome}: {f.erro}</li>
          ))}
        </ul>
      )}
      {aviso && (aviso.tipo === "ok" ? <AvisoOk>{aviso.texto}</AvisoOk> : <p role="alert" className="mt-2 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-800">{aviso.texto}</p>)}
    </div>
  );
}
