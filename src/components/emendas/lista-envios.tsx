"use client";

import * as React from "react";

import { CampoDocumento } from "@/components/modulo/campo-documento";
import Link from "next/link";

import { useDialogos } from "@/components/ui/dialogos";
import { avisarDificuldadeLeitura } from "@/lib/documentos/dificuldade-leitura";
import { CAMPO } from "@/components/emendas/detalhe-emenda";
import { decidirDocumentoEnviado } from "@/lib/emendas/actions-envio";
import { contextoNotasDoEnvio, lerNotaFiscalDoEnvio } from "@/lib/emendas/actions-notas";
import { compararNotasComEmenda, formatarCnpj } from "@/lib/emendas/nota-fiscal";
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
      else {
        setConferindo(null);
        if (r.aviso) await avisar({ titulo: "Documento aprovado", mensagem: r.aviso });
      }
    });

  return (
    <section className="flex flex-col gap-3" aria-label="Documentos enviados">
      <h2 className="text-sm font-semibold text-cataguases-marinho">Documentos para analisar ({envios.length})</h2>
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
                      ) : e.tipo === "atesto" || e.tipo === "habilitacao" ? (
                        <button type="button" className={BOTAO} disabled={pendente} onClick={() => setConferindo(conferindo === e.id ? null : e.id)} aria-expanded={conferindo === e.id}>
                          Conferir e aprovar
                        </button>
                      ) : (
                        <button type="button" className={BOTAO} disabled={pendente} onClick={() => decidir(e.id, "aprovar")}>
                          Aprovar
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
                  {gestor && conferindo === e.id && (e.tipo === "atesto" || e.tipo === "habilitacao") && (
                    <ConferirDocumento
                      envioId={e.id}
                      tipo={e.tipo}
                      numeroEmenda={g.numero}
                      itemNome={e.item_nome}
                      pendente={pendente}
                      aoCancelar={() => setConferindo(null)}
                      aoAprovar={() => decidir(e.id, "aprovar")}
                    />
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
  const { avisar } = useDialogos();
  const [numero, setNumero] = React.useState("");
  const [emissao, setEmissao] = React.useState("");
  const [valor, setValor] = React.useState("");
  const [fornecedor, setFornecedor] = React.useState("");
  const [cnpj, setCnpj] = React.useState("");
  const [aviso, setAviso] = React.useState<string | null>("Lendo a nota…");
  const [contexto, setContexto] = React.useState<{ jaConferido: number; valorEmenda: number; empenhado: number } | null>(null);

  React.useEffect(() => {
    let vivo = true;
    void contextoNotasDoEnvio(envioId).then((c) => vivo && c.sucesso && setContexto(c));
    lerNotaFiscalDoEnvio(envioId).then((r) => {
      if (!vivo) return;
      if (!r.sucesso) return setAviso(r.erro);
      if (r.semTexto) {
        // Nota escaneada: tenta o reconhecimento de imagem aqui no navegador; se não der, preenche à mão.
        setAviso("PDF digitalizado: lendo a imagem da nota… (pode levar alguns segundos)");
        void import("@/lib/emendas/nota-ocr-cliente")
          .then((m) => m.lerNotaPorOcr(`/api/documentos/arquivo/${envioId}`))
          .then((n) => {
            if (!vivo) return;
            if (!n || (!n.numero && !n.valor && !n.emissao)) {
              setAviso("Não consegui ler a imagem da nota. Preencha os dados à mão.");
              void avisarDificuldadeLeitura(avisar, "ocr_falhou", "os dados da nota fiscal");
              return;
            }
            setNumero(n.numero ?? "");
            setEmissao(n.emissao ?? "");
            setValor(n.valor ? String(n.valor).replace(".", ",") : "");
            setFornecedor(n.fornecedor ?? "");
            setCnpj(n.cnpj ? formatarCnpj(n.cnpj) : "");
            setAviso("Dados lidos da IMAGEM da nota (reconhecimento automático, pode errar dígitos). Confira cada campo com o PDF.");
          })
          .catch(() => {
            if (!vivo) return;
            setAviso("Não consegui ler a imagem da nota. Preencha os dados à mão.");
            void avisarDificuldadeLeitura(avisar, "ocr_falhou", "os dados da nota fiscal");
          });
        return;
      }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [envioId]);

  const valorDigitado = Number(valor.replace(/\./g, "").replace(",", ".")) || 0;
  const comparacao = contexto && valorDigitado > 0 ? compararNotasComEmenda(contexto.jaConferido + valorDigitado, contexto.valorEmenda, contexto.empenhado) : null;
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
      <label className={rotulo}>CNPJ do fornecedor<CampoDocumento tipo="cnpj" className={CAMPO} value={cnpj} onChange={setCnpj} /></label>
      {comparacao?.situacao === "diferente" && (
        <p role="alert" className="col-span-full rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
          <strong>Atenção:</strong> {comparacao.mensagem} <span className="text-amber-800">(Já conferido nesta emenda: {contexto && contexto.jaConferido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.) Pode aprovar mesmo assim, por exemplo se faltam notas a anexar.</span>
        </p>
      )}
      <div className="col-span-full flex justify-end gap-2">
        <button type="button" className={BOTAO_2} onClick={aoCancelar}>Cancelar</button>
        <button type="submit" className={BOTAO} disabled={pendente}>Confirmar dados e aprovar</button>
      </div>
    </form>
  );
}

const REAIS = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Conferência antes de aprovar atesto e documentos de habilitação: marcar cada ponto. Só então o botão libera (o arquivo se abre pelo botão Abrir da linha). */
function ConferirDocumento({
  envioId,
  tipo,
  numeroEmenda,
  itemNome,
  pendente,
  aoCancelar,
  aoAprovar,
}: {
  envioId: string;
  tipo: "atesto" | "habilitacao";
  numeroEmenda: number | string | null;
  itemNome: string | null;
  pendente: boolean;
  aoCancelar: () => void;
  aoAprovar: () => void;
}) {
  const [contexto, setContexto] = React.useState<{ valorEmenda: number; empenhado: number; pago: number } | null>(null);
  const [marcas, setMarcas] = React.useState<boolean[]>([]);
  React.useEffect(() => {
    let vivo = true;
    void contextoNotasDoEnvio(envioId).then((c) => vivo && c.sucesso && setContexto({ valorEmenda: c.valorEmenda, empenhado: c.empenhado, pago: c.pago }));
    return () => {
      vivo = false;
    };
  }, [envioId]);

  const pontos =
    tipo === "atesto"
      ? [
          `É o atesto da emenda nº ${numeroEmenda ?? "—"} (número, beneficiário e objeto conferem).`,
          "Os valores citados conferem com a emenda (valor, empenhado e pago).",
          "Está assinado pelo responsável e legível.",
        ]
      : [
          `É o documento certo${itemNome ? ` (${itemNome})` : ""} e é desta emenda.`,
          "Está legível, completo e dentro da validade.",
        ];
  const tudo = pontos.every((_, i) => marcas[i]);
  return (
    <div className="w-full rounded-lg bg-slate-50 p-3" role="group" aria-label="Conferência do documento">
      <p className="text-xs font-medium text-slate-700">Abra o documento (botão Abrir, ao lado) e confira antes de aprovar. O documento só passa a valer na emenda depois da sua confirmação.</p>
      {contexto && tipo === "atesto" && (
        <p className="mt-1 text-xs text-slate-600">
          Na plataforma: valor da emenda {REAIS(contexto.valorEmenda)} · empenhado {REAIS(contexto.empenhado)} · pago {REAIS(contexto.pago)}.
        </p>
      )}
      <div className="mt-2 flex flex-col gap-1.5">
        {pontos.map((t, i) => (
          <label key={t} className="flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0"
              checked={Boolean(marcas[i])}
              onChange={(ev) => setMarcas((m) => Object.assign([...m], { [i]: ev.target.checked }))}
            />
            <span>{t}</span>
          </label>
        ))}
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className={BOTAO_2} onClick={aoCancelar}>Cancelar</button>
        <button type="button" className={BOTAO} disabled={pendente || !tudo} onClick={aoAprovar}>Confirmar conferência e aprovar</button>
      </div>
    </div>
  );
}
