"use client";

import * as React from "react";
import { FileText, FileUp, Loader2 } from "lucide-react";

import { CLASSE_BOTAO_COMPACTO } from "@/components/modulo/ui";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import { concluirAnexoDoCiclo, iniciarAnexoDoCiclo } from "@/lib/emendas/ciclo/actions";
import { cn } from "@/lib/utils";

/** Abre e envia o PDF da lei ou do parecer (vai do navegador direto para o Drive da instituição). */
export function AnexoDoCiclo({ alvo, id, arquivo }: { alvo: "norma" | "entendimento"; id: string; arquivo: string | null }) {
  const [pct, setPct] = React.useState<number | null>(null);
  const [erro, setErro] = React.useState<string | null>(null);

  async function enviar(f: File) {
    setErro(null);
    if (f.type !== "application/pdf") return setErro("Envie o documento em PDF.");
    try {
      setPct(0);
      const ini = await iniciarAnexoDoCiclo({ alvo, id, tamanho: f.size, mime: "application/pdf" });
      if (!ini.sucesso) throw new Error(ini.erro);
      const driveFileId = await enviarParaGoogle(ini.urlEnvio, f, setPct);
      const fim = await concluirAnexoDoCiclo({ alvo, id, driveFileId, nome: ini.nome });
      if (!fim.sucesso) throw new Error(fim.erro);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setPct(null);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {arquivo && (
        <a href={`/api/documentos/ciclo/${alvo}/${id}`} target="_blank" rel="noreferrer" className={CLASSE_BOTAO_COMPACTO} title={arquivo}>
          <FileText className="mr-1 h-3.5 w-3.5" aria-hidden /> Abrir PDF
        </a>
      )}
      <label className={cn(CLASSE_BOTAO_COMPACTO, "cursor-pointer focus-within:ring-2 focus-within:ring-[color:var(--modulo-tinta)]", pct !== null && "pointer-events-none opacity-60")}>
        <input type="file" accept="application/pdf" className="sr-only" disabled={pct !== null} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void enviar(f); }} />
        {pct !== null ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileUp className="mr-1 h-3.5 w-3.5" aria-hidden />}
        {pct !== null ? `Enviando ${pct}%` : arquivo ? "Trocar PDF" : "Anexar PDF"}
      </label>
      {erro && <span role="alert" className="basis-full text-xs text-red-700">{erro}</span>}
    </span>
  );
}
