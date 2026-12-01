"use client";

import * as React from "react";
import Link from "next/link";

import { useDialogos } from "@/components/ui/dialogos";
import { CAMPO } from "@/components/emendas/detalhe-emenda";
import { decidirDocumentoEnviado } from "@/lib/emendas/actions-envio";
import { lerNotaFiscalDoEnvio } from "@/lib/emendas/actions-notas";
import { formatarCnpj } from "@/lib/emendas/nota-fiscal";
import type { EnvioListado } from "@/lib/emendas/dados-envios";
import { ROTULO_DRIVE } from "@/lib/emendas/documentos-drive";
import { dataBr } from "@/lib/emendas/regras";

const BOTAO = "inline-flex min-h-9 items-center rounded-lg bg-[#6B4FBB] px-3.5 py-1 text-sm font-medium text-white hover:bg-[#5B3FA8] disabled:opacity-50";
const BOTAO_2 = "inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3.5 py-1 text-sm text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";

/** Documentos enviados pelas secretarias, esperando decisão. Só o gestor decide; os demais veem o andamento dos próprios. */
export function ListaEnvios({ envios, gestor }: { envios: EnvioListado[]; gestor: boolean }) {
  const { pedirTexto, avisar } = useDialogos();
  const [pendente, iniciar] = React.useTransition();
  const [conferindo, setConferindo] = React.useState<string | null>(null);
  if (envios.length === 0) return null;
  // Um cartão por emenda: os documentos da mesma emenda ficam juntos, na ordem em que chegaram.
  const grupos = Array.from(
    envios.reduce((m, e) => m.set(e.emenda_id, [...(m.get(e.emenda_id) ?? []), e]), new Map<string, EnvioListado[]>())
  ).map(([emendaId, itens]) => ({ emendaId, numero: itens[0].emenda_numero, objeto: itens[0].emenda_objeto, itens }));

  const decidir = (id: string, decisao: "aprovar" | "devolver", motivo?: string, nota?: DadosNota) =>
    iniciar(async () => {
      const r = await decidirDocumentoEnviado({ id, decisao, motivo, nota });
      if (!r.sucesso) await avisar({ titulo: "Não foi possível decidir", mensagem: r.erro });
      else setConferindo(null);
    });

  return (
    <section className="flex flex-col gap-3" aria-label="Documentos enviados">
      <h2 className="text-sm font-semibold text-cataguases-marinho">Documentos enviados ({envios.length})</h2>
      {grupos.map((g) => (
        <article key={g.emendaId} className="rounded-xl border border-slate-200 bg-white p-4">
          <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-slate-100 pb-2">
            <Link href={`/emendas/${g.emendaId}`} className="text-sm font-semibold text-[#5B3FA8] hover:underline">
              Emenda nº {g.numero ?? "—"}
            </Link>
            <span className="min-w-0 flex-1 basis-60 truncate text-xs text-slate-500" title={g.objeto ?? undefined}>
              {g.objeto}
            </span>
            <span className="text-xs font-medium text-slate-600">
              {g.itens.length} documento{g.itens.length === 1 ? "" : "s"}
            </span>
          </header>
          <ul className="divide-y divide-slate-100">
            {g.itens.map((e) => {
              const publico = e.pasta === "originais";
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="break-words text-slate-800">{e.item_nome ? `${e.item_nome} · habilitação` : ROTULO_DRIVE[e.tipo]}</p>
                    <p className="break-all text-[0.6875rem] text-slate-400" title={e.nome}>
                      {e.nome}
                    </p>
                    <p className="text-xs text-slate-500">
                      {e.autor_nome ?? "—"} · {dataBr(e.enviado_em.slice(0, 10))}
                      {publico ? " · pasta de originais (privada)" : e.pasta === "habilitacao" ? " · pasta de habilitação" : " · pasta de internos"}
                    </p>
                  </div>
                  <a href={`/api/documentos/arquivo/${e.id}`} target="_blank" rel="noopener noreferrer" className={BOTAO_2}>
                    Abrir
                  </a>
                  {gestor && (
                    <>
                      {publico ? (
                        <Link href={`/emendas/aprovacoes/analisar/${e.id}`} className={BOTAO}>
                          Tratar e publicar
                        </Link>
                      ) : e.tipo === "nota_fiscal" ? (
                        <button type="button" className={BOTAO} disabled={pendente} onClick={() => setConferindo(conferindo === e.id ? null : e.id)}>
                          Conferir e aprovar
                        </button>
                      ) : (
                        <button type="button" className={BOTAO} disabled={pendente} onClick={() => decidir(e.id, "aprovar")}>
                          {e.tipo === "atesto" ? "Conferir e aprovar" : "Aprovar"}
                        </button>
                      )}
                      <button
                        type="button"
                        className={BOTAO_2}
                        disabled={pendente}
                        onClick={async () => {
                          const motivo = await pedirTexto({ titulo: "Devolver o documento", mensagem: "Diga o que precisa ser corrigido.", rotuloConfirmar: "Devolver", minimo: 5, multilinha: true });
                          if (motivo) decidir(e.id, "devolver", motivo);
                        }}
                      >
                        Devolver
                      </button>
                    </>
                  )}
                  {gestor && conferindo === e.id && e.tipo === "nota_fiscal" && (
                    <ConferirNota envioId={e.id} pendente={pendente} aoCancelar={() => setConferindo(null)} aoAprovar={(nota) => decidir(e.id, "aprovar", undefined, nota)} />
                  )}
                </li>
              );
            })}
          </ul>
        </article>
      ))}
    </section>
  );
}

type DadosNota = { numero: string; emissao: string; valor: number; fornecedor: string; cnpj: string | null };

/** A nota só fica anexada depois que a gestão confere os dados lidos do PDF (mesma ideia do termo: passa pela aprovação). */
function ConferirNota({ envioId, pendente, aoCancelar, aoAprovar }: { envioId: string; pendente: boolean; aoCancelar: () => void; aoAprovar: (n: DadosNota) => void }) {
  const [numero, setNumero] = React.useState("");
  const [emissao, setEmissao] = React.useState("");
  const [valor, setValor] = React.useState("");
  const [fornecedor, setFornecedor] = React.useState("");
  const [cnpj, setCnpj] = React.useState("");
  const [aviso, setAviso] = React.useState<string | null>("Lendo a nota…");

  React.useEffect(() => {
    let vivo = true;
    lerNotaFiscalDoEnvio(envioId).then((r) => {
      if (!vivo) return;
      if (!r.sucesso) return setAviso(r.erro);
      if (r.semTexto) return setAviso("Este PDF não tem texto (digitalizado). Preencha os dados à mão.");
      setNumero(r.nota.numero ?? "");
      setEmissao(r.nota.emissao ?? "");
      setValor(r.nota.valor ? String(r.nota.valor).replace(".", ",") : "");
      setFornecedor(r.nota.fornecedor ?? "");
      setCnpj(r.nota.cnpj ? formatarCnpj(r.nota.cnpj) : "");
      setAviso("Dados lidos da nota. Confira cada campo; ao aprovar, a nota passa a fazer parte da emenda.");
    });
    return () => {
      vivo = false;
    };
  }, [envioId]);

  const rotulo = "flex flex-col gap-1 text-xs font-medium text-slate-600";
  return (
    <form
      className="grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3 rounded-lg bg-slate-50 p-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        aoAprovar({ numero, emissao, valor: Number(valor.replace(/\./g, "").replace(",", ".")), fornecedor, cnpj: cnpj || null });
      }}
    >
      {aviso && <p className="col-span-full text-xs text-slate-600" role="status">{aviso}</p>}
      <label className={rotulo}>Nº da nota<input className={CAMPO} value={numero} onChange={(e) => setNumero(e.target.value)} maxLength={40} /></label>
      <label className={rotulo}>Emissão<input type="date" className={CAMPO} value={emissao} onChange={(e) => setEmissao(e.target.value)} /></label>
      <label className={rotulo}>Valor (R$)<input className={CAMPO} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></label>
      <label className={rotulo}>Fornecedor<input className={CAMPO} value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} maxLength={200} /></label>
      <label className={rotulo}>CNPJ do fornecedor<input className={CAMPO} value={cnpj} onChange={(e) => setCnpj(e.target.value)} maxLength={20} /></label>
      <div className="col-span-full flex justify-end gap-2">
        <button type="button" className={BOTAO_2} onClick={aoCancelar}>Cancelar</button>
        <button type="submit" className={BOTAO} disabled={pendente}>Confirmar dados e aprovar</button>
      </div>
    </form>
  );
}
