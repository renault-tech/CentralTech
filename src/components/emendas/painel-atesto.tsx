"use client";

import * as React from "react";

import { CampoDocumento } from "@/components/modulo/campo-documento";
import { CheckCircle2, FileText } from "lucide-react";

import { BOTAO_PRIMARIO, BOTAO_SECUNDARIO, CAMPO } from "@/components/emendas/detalhe-emenda";
import { useDialogos } from "@/components/ui/dialogos";
import { DicaAjuda } from "@/components/emendas/dica-ajuda";
import { confirmarNotaFiscal, lerNotaFiscal, listarNotasDaEmenda, type EstadoNotas, type NotaDaEmenda } from "@/lib/emendas/actions-notas";
import { compararNotasComEmenda, formatarCnpj } from "@/lib/emendas/nota-fiscal";
import { brl, dataBr } from "@/lib/emendas/regras";

/** Notas fiscais da execução direta e geração do atesto: o atesto só libera com as notas anexadas e conferidas. */
export function PainelAtesto({ emendaId, versao }: { emendaId: string; versao: number }) {
  const [estado, setEstado] = React.useState<EstadoNotas | null | undefined>(undefined);
  const [editando, setEditando] = React.useState<string | null>(null);
  const { avisar } = useDialogos();

  React.useEffect(() => {
    let vivo = true;
    listarNotasDaEmenda(emendaId).then((e) => vivo && setEstado(e));
    return () => {
      vivo = false;
    };
  }, [emendaId, versao]);

  // Sem nota anexada a lista de documentos já diz o que falta (e o atesto aparece bloqueado com o motivo): o bloco só entra quando há nota para conferir.
  if (!estado || !estado.direta || (estado.notas.length === 0 && estado.exigeNotas)) return null;

  const total = estado.notas.reduce((s, n) => s + (n.conferida?.valor ?? 0), 0);
  const comparacao = estado.notas.length === 0 ? { situacao: "sem_notas" as const, diferenca: 0, mensagem: null } : compararNotasComEmenda(total, estado.valorEmenda, estado.empenhado);
  const recarregar = async () => setEstado(await listarNotasDaEmenda(emendaId));

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-cataguases-marinho">
        Notas fiscais e atesto
        <DicaAjuda texto="A execução pode ter mais de uma nota fiscal: anexe todas em Documentos. Cada nota só fica anexada depois que a gestão confere os dados na tela de Aprovações; só então o atesto pode ser gerado, relacionando as notas, e o atesto assinado também passa pela aprovação." rotulo="Como funciona" alinhar="inicio" />
      </h2>
      {estado.notas.length === 0 && (
        <p className="mt-2 rounded-md bg-sky-50 px-2.5 py-1.5 text-xs text-sky-900">Neste exercício o atesto sai sem as notas fiscais: o termo traz os valores registrados (empenhado, pago e saldos). A nota fiscal volta a ser exigida a partir de 2027.</p>
      )}
      <ul className="mt-3 flex flex-col divide-y divide-slate-100 text-[0.8125rem]">
          {estado.notas.map((n) => (
            <li key={n.documentoId} className="py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-cataguases-marinho" title={n.titulo}>{n.titulo}</p>
                  {n.conferida ? (
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> nº {n.conferida.numero} · {dataBr(n.conferida.emissao)} · {n.conferida.fornecedor}
                      {n.conferida.cnpj ? ` · ${formatarCnpj(n.conferida.cnpj)}` : ""} · <strong className="tabular-nums">{brl(n.conferida.valor)}</strong>
                    </p>
                  ) : (
                    <p className="text-xs text-amber-800">Dados a conferir</p>
                  )}
                </div>
                {estado.podeConferir && editando !== n.documentoId && (
                  <button type="button" className={BOTAO_SECUNDARIO} onClick={() => setEditando(n.documentoId)}>
                    {n.conferida ? "Corrigir dados" : "Ler e conferir"}
                  </button>
                )}
              </div>
              {editando === n.documentoId && (
                <FormularioNota nota={n} aoFechar={() => setEditando(null)} aoSalvar={async () => { setEditando(null); await recarregar(); }} />
              )}
            </li>
          ))}
        </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-600">
          {estado.notas.length > 0 && <>Total das notas conferidas: <strong className="tabular-nums text-cataguases-marinho">{brl(total)}</strong></>}
          {!estado.podeGerar && estado.motivo && <span className="block text-amber-800">{estado.motivo}</span>}
        </p>
        {comparacao.situacao === "diferente" && estado.notas.every((n) => n.conferida) && (
          <p role="alert" className="basis-full rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
            <strong>Atenção:</strong> {comparacao.mensagem}
          </p>
        )}
        {estado.podeGerar ? (
          <a
            href={`/emendas/${emendaId}/atesto`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BOTAO_PRIMARIO} no-underline`}
            onClick={() => {
              const semEmpenho = Math.max(0, Math.round((estado.valorEmenda - estado.empenhado) * 100) / 100);
              const aPagar = Math.max(0, Math.round((estado.empenhado - estado.pago) * 100) / 100);
              const linhas = [
                semEmpenho > 0 ? `• Valor sem empenhar: ${brl(semEmpenho)} — registre como saldo não executado (economia) na aba Financeiro, com a justificativa.` : null,
                aPagar > 0 ? `• Empenhado e não pago: ${brl(aPagar)} — pague, anule o empenho no IPM ou registre como restos a pagar.` : null,
              ].filter(Boolean);
              void avisar({
                titulo: "Atesto gerado — ainda há o que fazer",
                mensagem: `${linhas.length ? linhas.join("\n") + "\n\n" : ""}A emenda segue cumprida, mas os saldos só deixam de aparecer como pendência quando a ação correspondente é registrada na aba Financeiro. Depois do atesto assinado, anexe-o em Documentação e encerre a emenda.`,
                tom: "info",
              });
            }}
          >
            <FileText className="h-4 w-4" aria-hidden /> Gerar atesto (PDF)
          </a>
        ) : (
          <button type="button" className={BOTAO_PRIMARIO} disabled title={estado.motivo ?? undefined}>
            <FileText className="h-4 w-4" aria-hidden /> Gerar atesto (PDF)
          </button>
        )}
      </div>
    </section>
  );
}

function FormularioNota({ nota, aoFechar, aoSalvar }: { nota: NotaDaEmenda; aoFechar: () => void; aoSalvar: () => void | Promise<void> }) {
  const c = nota.conferida;
  const [numero, setNumero] = React.useState(c?.numero ?? "");
  const [emissao, setEmissao] = React.useState(c?.emissao ?? "");
  const [valor, setValor] = React.useState(c ? String(c.valor).replace(".", ",") : "");
  const [fornecedor, setFornecedor] = React.useState(c?.fornecedor ?? "");
  const [cnpj, setCnpj] = React.useState(c?.cnpj ? formatarCnpj(c.cnpj) : "");
  const [aviso, setAviso] = React.useState<string | null>(c ? null : "Lendo a nota…");
  const [erro, setErro] = React.useState<string | null>(null);
  const [salvando, setSalvando] = React.useState(false);

  React.useEffect(() => {
    if (c) return;
    let vivo = true;
    lerNotaFiscal(nota.documentoId).then((r) => {
      if (!vivo) return;
      if (!r.sucesso) return setAviso(r.erro);
      if (r.semTexto) return setAviso("Este PDF não tem texto (digitalizado). Preencha os dados à mão.");
      setNumero(r.nota.numero ?? "");
      setEmissao(r.nota.emissao ?? "");
      setValor(r.nota.valor ? String(r.nota.valor).replace(".", ",") : "");
      setFornecedor(r.nota.fornecedor ?? "");
      setCnpj(r.nota.cnpj ? formatarCnpj(r.nota.cnpj) : "");
      setAviso("Dados lidos da nota. Confira cada campo antes de confirmar.");
    });
    return () => {
      vivo = false;
    };
  }, [c, nota.documentoId]);

  async function gravar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    const n = Number(valor.replace(/\./g, "").replace(",", "."));
    const r = await confirmarNotaFiscal({ documentoId: nota.documentoId, numero, emissao, valor: n, fornecedor, cnpj });
    setSalvando(false);
    if (!r.sucesso) setErro(r.erro);
    else await aoSalvar();
  }

  const rotulo = "flex flex-col gap-1 text-xs font-medium text-slate-600";
  return (
    <form onSubmit={gravar} className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3 rounded-lg bg-slate-50 p-3">
      {aviso && <p className="text-xs text-slate-600 sm:col-span-full" role="status">{aviso}</p>}
      <label className={rotulo}>Nº da nota<input className={CAMPO} value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={40} /></label>
      <label className={rotulo}>Emissão<input type="date" className={CAMPO} value={emissao} onChange={(e) => setEmissao(e.target.value)} /></label>
      <label className={rotulo}>Valor (R$)<input className={CAMPO} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></label>
      <label className={rotulo}>Fornecedor<input className={CAMPO} value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} maxLength={200} /></label>
      <label className={rotulo}>CNPJ do fornecedor<CampoDocumento tipo="cnpj" className={CAMPO} value={cnpj} onChange={setCnpj} /></label>
      {erro && <p className="text-xs text-red-700 sm:col-span-full" role="alert">{erro}</p>}
      <div className="flex justify-end gap-2 sm:col-span-full">
        <button type="button" className={BOTAO_SECUNDARIO} onClick={aoFechar}>Cancelar</button>
        <button type="submit" className={BOTAO_PRIMARIO} disabled={salvando}>{salvando ? "Salvando…" : "Confirmar dados"}</button>
      </div>
    </form>
  );
}
