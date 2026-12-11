"use client";

import * as React from "react";
import { FileUp, Trash2 } from "lucide-react";

import { Erro, Secao, useSalvar, BOTAO, CAMPO } from "@/components/emendas/config/editores";
import { useDialogos } from "@/components/ui/dialogos";
import { AvisoOk } from "@/components/ui/toaster";
import { avisarDificuldadeLeitura } from "@/lib/documentos/dificuldade-leitura";
import { lerDataDoArquivo } from "@/lib/documentos/data-documento-cliente";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import { concluirEnvioParecerJuridico, iniciarEnvioParecerJuridico, removerParecerJuridico, salvarDadosParecerJuridico } from "@/lib/emendas/actions-parecer-juridico";
import { dataBr } from "@/lib/emendas/regras";
import type { Exercicio } from "@/types/emendas";

/** Parecer jurídico ÚNICO do exercício: o documento e a data dele fecham a fase "Pareceres" de todas as emendas de repasse do ano. */
export function EditorParecerJuridico({ exercicio, podeExcluir }: { exercicio: Exercicio; podeExcluir: boolean }) {
  const { confirmar, avisar } = useDialogos();
  const [pendente, setPendente] = React.useState<File | null>(null);
  const [lendo, setLendo] = React.useState(false);
  const [data, setData] = React.useState(exercicio.parecer_juridico_data ?? "");
  const [protocolo, setProtocolo] = React.useState(exercicio.parecer_juridico_protocolo ?? "");
  const [pct, setPct] = React.useState<number | null>(null);
  const [falha, setFalha] = React.useState<string | null>(null);
  const [aviso, setAviso] = React.useState<string | null>(null);
  const { erro, salvando, salvar } = useSalvar();
  const tem = !!exercicio.parecer_juridico_drive_id;
  const prazo = exercicio.prazo_exequibilidade;

  /** Escolher o PDF lê a data sozinha (texto ou OCR); a pessoa confere/corrige e só então envia. */
  async function escolher(arquivo: File) {
    setFalha(null);
    setAviso(null);
    if (arquivo.type !== "application/pdf") return setFalha("Envie o parecer em PDF.");
    setPendente(arquivo);
    setLendo(true);
    try {
      const lida = await lerDataDoArquivo(arquivo);
      if (lida.data) setData(lida.data);
      else await avisarDificuldadeLeitura(avisar, lida.dificuldade ?? "nao_achou", "a data do parecer", arquivo.name);
    } finally {
      setLendo(false);
    }
  }

  async function enviar(arquivo: File) {
    setFalha(null);
    setAviso(null);
    if (!data) return setFalha("Informe a data do parecer.");
    if (prazo && data <= prazo) return setFalha(`A data do parecer precisa ser posterior ao fim do prazo de exequibilidade (${dataBr(prazo)}).`);
    try {
      setPct(0);
      const ini = await iniciarEnvioParecerJuridico({ ano: exercicio.ano, tamanho: arquivo.size, mime: "application/pdf" });
      if (!ini.sucesso) throw new Error(ini.erro);
      const driveFileId = await enviarParaGoogle(ini.urlEnvio, arquivo, setPct);
      const r = await concluirEnvioParecerJuridico({ ano: exercicio.ano, data, protocolo, driveFileId, nome: ini.nome });
      if (!r.sucesso) throw new Error(r.erro);
      setPendente(null);
      setAviso(r.aviso ?? "Parecer registrado.");
      window.location.reload();
    } catch (e) {
      setFalha(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setPct(null);
    }
  }

  return (
    <Secao
      titulo={`Parecer jurídico do exercício ${exercicio.ano}`}
      apoio="Um parecer único, emitido depois do fim do prazo de análise técnica e exequibilidade e depois da volta das emendas da Câmara. A data dele é a base da fase “Pareceres” de todas as emendas do ano."
    >
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Data do parecer (lida do documento; confira)
          <input type="date" className={CAMPO} value={data} min={prazo ?? undefined} onChange={(e) => setData(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Número ou protocolo (opcional)
          <input className={CAMPO} maxLength={80} value={protocolo} onChange={(e) => setProtocolo(e.target.value)} />
        </label>
      </div>
      {prazo && <p className="mt-2 text-xs text-slate-500">O prazo de exequibilidade termina em {dataBr(prazo)}; a data do parecer precisa ser posterior.</p>}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className={`${BOTAO} cursor-pointer ${pct !== null ? "pointer-events-none opacity-60" : ""}`}>
          <input type="file" accept="application/pdf" className="sr-only" disabled={pct !== null || lendo} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void escolher(f); }} />
          <FileUp className="h-4 w-4" aria-hidden />
          {pct !== null ? `Enviando… ${pct}%` : lendo ? "Lendo o documento…" : tem ? "Escolher outro documento" : "Escolher o parecer (PDF)"}
        </label>
        {pendente && (
          <>
            <span className="max-w-[16rem] truncate text-xs text-slate-600" title={pendente.name}>{pendente.name}</span>
            <button type="button" className={BOTAO} disabled={pct !== null || lendo || !data} onClick={() => void enviar(pendente)}>
              Enviar com a data {data ? dataBr(data) : "…"}
            </button>
          </>
        )}
        {tem && (
          <>
            <a className="text-sm font-medium text-[#6B4FBB] underline" href={`/api/documentos/parecer-juridico/${exercicio.ano}`} target="_blank" rel="noreferrer">
              Abrir o parecer
            </a>
            <span className="max-w-[18rem] truncate text-[0.6875rem] text-slate-400" title={exercicio.parecer_juridico_nome ?? undefined}>{exercicio.parecer_juridico_nome}</span>
            <button
              type="button"
              className={`${BOTAO} !bg-white !text-cataguases-marinho border border-slate-300 hover:!bg-slate-50`}
              disabled={salvando || !data || (data === exercicio.parecer_juridico_data && protocolo === (exercicio.parecer_juridico_protocolo ?? ""))}
              onClick={() => void salvar(() => salvarDadosParecerJuridico({ ano: exercicio.ano, data, protocolo }))}
            >
              Salvar data e protocolo
            </button>
            {podeExcluir && (
              <button
                type="button"
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 py-1 text-sm text-red-700 hover:bg-red-50"
                onClick={async () => {
                  if (await confirmar({ titulo: "Retirar o parecer do exercício?", mensagem: "A fase Pareceres das emendas deixa de usar esta data. O arquivo continua no Drive.", rotuloConfirmar: "Retirar", tom: "perigo" })) void salvar(() => removerParecerJuridico(exercicio.ano));
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden /> Retirar
              </button>
            )}
          </>
        )}
      </div>
      {tem && exercicio.parecer_juridico_data && <p className="mt-2 text-xs text-green-700">Em vigor desde {dataBr(exercicio.parecer_juridico_data)}.</p>}
      {aviso && <AvisoOk>{aviso}</AvisoOk>}
      <Erro texto={falha ?? erro} />
    </Secao>
  );
}
