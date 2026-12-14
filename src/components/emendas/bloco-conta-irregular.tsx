"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ShieldAlert } from "lucide-react";

import { useDialogos } from "@/components/ui/dialogos";
import { obterSituacaoContaIrregular, desfazerContaIrregular, registrarContaIrregular, type SituacaoContaIrregular } from "@/lib/emendas/actions-acompanhamento";
import { brl, dataBr } from "@/lib/emendas/regras";

type Resultado = { sucesso: true; aviso?: string } | { sucesso: false; erro: string };

const BOTAO = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-3 py-1 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--modulo)]/40";

/**
 * Conta em banco não oficial: duas saídas. Quando ainda há valor a repassar, o caminho é o termo aditivo com conta nova (quadro
 * "Para sanear" da linha do termo). Quando o repasse JÁ foi todo pago, não há o que depositar em conta nova: o gestor sinaliza a
 * prestação de contas reforçada (extratos integrais + glosa) e a parceria passa a ter a marca de atenção na aba Acompanhamento.
 */
export function BlocoContaIrregular({
  emendaId,
  pendenciaAberta,
  registro,
  extratosAnexados,
  executar,
}: {
  emendaId: string;
  /** A pendência "conta em banco não oficial" está aberta. */
  pendenciaAberta: boolean;
  /** Registro já gravado (vem do detalhe da emenda). */
  registro: { em: string; motivo: string; conta: string | null; valor: number | null; referencia: string | null } | null;
  extratosAnexados: boolean;
  executar: (acao: () => Promise<Resultado>) => Promise<Resultado>;
}) {
  const { confirmar, pedirTexto } = useDialogos();
  const [situacao, setSituacao] = React.useState<SituacaoContaIrregular | null>(null);
  const [ocupado, setOcupado] = React.useState(false);
  const precisa = pendenciaAberta || !!registro;

  React.useEffect(() => {
    if (!precisa) return;
    let vivo = true;
    obterSituacaoContaIrregular(emendaId).then((s) => vivo && setSituacao(s));
    return () => {
      vivo = false;
    };
  }, [emendaId, precisa, registro?.em]);

  if (!precisa) return null;

  async function registrar() {
    const motivo = await pedirTexto({
      titulo: "Prestação de contas reforçada",
      mensagem: "Tudo já foi pago na conta fora de banco público, então não haverá termo novo nem conta nova. Explique o caso: em que banco a conta foi aberta e por que o valor já foi todo usado. A parceria passa a ter a marca de atenção no Acompanhamento.",
      rotulo: "Explicação do caso",
      minimo: 10,
      multilinha: true,
      rotuloConfirmar: "Sinalizar",
    });
    if (motivo === null) return;
    setOcupado(true);
    await executar(() => registrarContaIrregular({ emendaId, motivo }));
    setSituacao(await obterSituacaoContaIrregular(emendaId));
    setOcupado(false);
  }
  async function desfazer() {
    if (!(await confirmar({ titulo: "Desfazer a prestação reforçada?", mensagem: "A conta em banco não oficial volta a ser pendência comum (termo aditivo e termo novo) e a marca de atenção sai do Acompanhamento.", rotuloConfirmar: "Desfazer", tom: "perigo" }))) return;
    setOcupado(true);
    await executar(() => desfazerContaIrregular(emendaId));
    setSituacao(await obterSituacaoContaIrregular(emendaId));
    setOcupado(false);
  }

  if (registro) {
    return (
      <section aria-label="Conta irregular: prestação de contas reforçada" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold">
          <ShieldAlert className="h-4 w-4 flex-none text-amber-700" aria-hidden />
          Conta irregular · prestação de contas reforçada
          <span className="rounded-full bg-amber-200 px-2 py-0.5 text-[0.75rem] font-semibold text-amber-950">sem termo novo</span>
        </p>
        <p className="mt-1 text-amber-900">
          Repasse de {registro.valor !== null ? brl(registro.valor) : "valor integral"} já pago em conta fora de banco público{registro.conta ? ` (${registro.conta})` : ""}. Sinalizado em {dataBr(registro.em)}: não há saldo a depositar, então a entidade presta contas do valor recebido, com extratos integrais, e a Prefeitura glosa o que não tiver nexo comprovado (orientação do Controle Interno).
        </p>
        <p className="mt-1 whitespace-pre-line rounded-md bg-white/70 px-2 py-1 text-amber-950">{registro.motivo}</p>
        <p className="mt-1.5">
          <strong>Extratos bancários integrais:</strong>{" "}
          {extratosAnexados ? <span className="font-medium text-emerald-800">anexados</span> : <span className="font-medium text-red-800">faltam: anexe na linha “Extratos bancários integrais” abaixo</span>}
          {" · "}
          <Link href="/emendas/acompanhamento" className="font-medium text-[#5B3FA8] hover:underline">ver no Acompanhamento</Link>
        </p>
        {situacao?.podeDecidir && (
          <div className="mt-2">
            <button type="button" onClick={desfazer} disabled={ocupado} className={`${BOTAO} border-amber-300 bg-white text-amber-900 hover:bg-amber-100`}>
              Desfazer a sinalização
            </button>
          </div>
        )}
      </section>
    );
  }

  if (!situacao || !situacao.contaForaDeBancoOficial) return null;
  return (
    <section aria-label="Conta fora de banco público: o repasse já foi pago?" className="rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-800">
      <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-cataguases-marinho">
        <AlertTriangle className="h-4 w-4 flex-none text-amber-600" aria-hidden />
        Conta fora de banco público: duas saídas
      </p>
      <p className="mt-1 text-slate-700">
        <strong>Falta repassar valor?</strong> Corrija a conta com termo aditivo e termo novo (quadro “Para sanear” na linha do termo).{" "}
        <strong>Já foi tudo pago?</strong> Não há o que depositar em conta nova: sinalize a prestação de contas reforçada.
      </p>
      {situacao.podeRegistrar ? (
        situacao.podeDecidir ? (
          <div className="mt-2">
            <button type="button" onClick={registrar} disabled={ocupado} className={`${BOTAO} border-[color:var(--modulo)] bg-[color:var(--modulo-texto)] text-white hover:opacity-90`}>
              {ocupado ? "Registrando…" : "Já foi tudo pago: sinalizar prestação reforçada"}
            </button>
          </div>
        ) : (
          <p className="mt-1 text-slate-600">Só gestor sinaliza.</p>
        )
      ) : (
        <p className="mt-1 rounded-md bg-slate-100 px-2 py-1 text-slate-700">{situacao.motivoNaoPode}</p>
      )}
    </section>
  );
}
