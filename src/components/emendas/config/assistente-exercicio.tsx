"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Lock, LockOpen, Rocket } from "lucide-react";

import { BOTAO, CAMPO, Erro, Secao, useSalvar } from "@/components/emendas/config/editores";
import { abrirExercicio, fecharExercicio, reabrirExercicio } from "@/lib/emendas/actions-config";
import { cn } from "@/lib/utils";
import { useDialogos } from "@/components/ui/dialogos";
import { AvisoOk } from "@/components/ui/toaster";
import { qtd } from "@/lib/plural";

export type DadosAssistente = {
  ano: number;
  situacao: "aberto" | "encerrado";
  anosExistentes: number[];
  exercicios: { ano: number; situacao: "aberto" | "encerrado" }[];
  /** O exercício a encerrar: o próprio selecionado, com o que ainda falta definir. */
  anterior: { ano: number; situacao: "aberto" | "encerrado"; semSituacao: number; restosAPagar: number } | null;
};

const NOME_SITUACAO = { aberto: "Aberto", encerrado: "Encerrado" } as const;

/** Abrir e encerrar exercícios. O passo a passo da virada do ano mora em Emendas › Preparação. */
export function AberturaDeExercicio({ dados }: { dados: DadosAssistente }) {
  return (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
      <Secao titulo="Exercícios">
        <ul className="flex flex-col divide-y divide-slate-100">
          {[...dados.exercicios].sort((a, b) => b.ano - a.ano).map((e) => (
            <li key={e.ano} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="w-12 font-semibold tabular-nums text-cataguases-marinho">{e.ano}</span>
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", e.situacao === "aberto" ? "bg-green-100 text-green-900" : "bg-slate-100 text-slate-700")}>{NOME_SITUACAO[e.situacao]}</span>
              <Link href={`/emendas/preparacao?ano=${e.ano}`} className="ml-auto inline-flex min-h-10 items-center gap-1 text-[0.8125rem] font-medium text-[color:var(--modulo-tinta)] hover:underline sm:min-h-0">
                Preparação de {e.ano} <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <NovoExercicio anos={dados.anosExistentes} />
      </Secao>
      <Secao titulo="Encerrar um exercício" apoio="Encerrado, o ano só recebe pagamentos de restos a pagar. Dá para reabrir.">
        <FecharAnterior dados={dados} />
      </Secao>
    </div>
  );
}

function FecharAnterior({ dados }: { dados: DadosAssistente }) {
  const { erro, salvando, salvar } = useSalvar();
  const { confirmar } = useDialogos();
  const [justificativa, setJustificativa] = React.useState("");
  const [aviso, setAviso] = React.useState<string | null>(null);
  const a = dados.anterior;
  if (!a)
    return (
      <p className="text-sm text-slate-600">
        Nenhum exercício para encerrar.
      </p>
    );
  const pendente = a.semSituacao > 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-cataguases-marinho">
        {a.situacao === "encerrado" ? <Lock className="h-4 w-4 text-slate-500" aria-hidden /> : <LockOpen className="h-4 w-4 text-amber-600" aria-hidden />}
        Exercício {a.ano}
        <span className={cn("rounded-full px-2 py-0.5 text-[0.75rem] font-medium", a.situacao === "encerrado" ? "bg-slate-100 text-slate-700" : "bg-amber-50 text-amber-900")}>{a.situacao === "encerrado" ? "encerrado" : "aberto"}</span>
      </p>
      <p className="text-xs text-slate-600">
        {a.semSituacao > 0 ? `${qtd(a.semSituacao, "emenda")} de ${a.ano} ainda sem situação de encerramento. ` : `Todas as emendas de ${a.ano} têm situação definida. `}
        {a.restosAPagar > 0 ? `${a.restosAPagar} em restos a pagar continuam recebendo pagamentos no ano seguinte.` : ""}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/emendas/panorama?ano=${a.ano}&c=sem_situacao`} className="text-xs font-medium text-[#5B3FA8] underline-offset-2 hover:underline">
          Ver as emendas de {a.ano} sem situação
        </Link>
      </div>
      {a.situacao === "aberto" ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          {pendente && (
            <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-slate-700">
              Justificativa para fechar mesmo assim
              <input className={CAMPO} value={justificativa} maxLength={2000} onChange={(e) => setJustificativa(e.target.value)} placeholder="mínimo de 10 caracteres" />
            </label>
          )}
          <button
            type="button"
            className={BOTAO}
            disabled={salvando || (pendente && justificativa.trim().length < 10)}
            onClick={async () => {
              if (await confirmar({ titulo: `Fechar o exercício ${a.ano}?`, mensagem: "Restos a pagar continuam podendo receber pagamentos.", rotuloConfirmar: "Fechar exercício" })) void salvar(async () => {
                const r = await fecharExercicio({ ano: a.ano, justificativa });
                if (r.sucesso) setAviso(r.aviso ?? null);
                return r;
              });
            }}
          >
            {salvando ? "Fechando…" : `Fechar ${a.ano}`}
          </button>
        </div>
      ) : (
        <button type="button" className={cn(BOTAO, "w-fit bg-slate-700 hover:bg-slate-800")} disabled={salvando} onClick={() => void salvar(() => reabrirExercicio(a.ano))}>
          Reabrir {a.ano}
        </button>
      )}
      {aviso && <AvisoOk>{aviso}</AvisoOk>}
      <Erro texto={erro} />
    </div>
  );
}

function NovoExercicio({ anos }: { anos: number[] }) {
  const maior = anos.length ? Math.max(...anos) : new Date().getFullYear() - 1;
  const [ano, setAno] = React.useState(String(maior + 1));
  const [copiar, setCopiar] = React.useState(anos.length ? String(maior) : "");
  const [aviso, setAviso] = React.useState<string | null>(null);
  const { erro, salvando, salvar } = useSalvar();
  return (
    <div className="mt-4 flex flex-col gap-2 rounded-lg border border-dashed border-slate-300 p-3">
      <p className="flex items-center gap-2 text-sm font-medium text-cataguases-marinho">
        <Rocket className="h-4 w-4 text-[#5B3FA8]" aria-hidden /> Abrir um novo exercício
      </p>
      <p className="text-xs text-slate-600">Copia do ano escolhido a cota (para você conferir), o mínimo da saúde, os percentuais e os dados do Município. Leis, prazos e entendimentos são de cada ano.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
          Ano
          <input className={cn(CAMPO, "w-24")} inputMode="numeric" value={ano} onChange={(e) => setAno(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
          Copiar de
          <select className={cn(CAMPO, "w-auto")} value={copiar} onChange={(e) => setCopiar(e.target.value)}>
            <option value="">Não copiar</option>
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={BOTAO}
          disabled={salvando || !/^\d{4}$/.test(ano)}
          onClick={() =>
            void salvar(async () => {
              const r = await abrirExercicio({ ano: Number(ano), copiarDe: copiar ? Number(copiar) : null });
              if (r.sucesso) setAviso(r.aviso ?? null);
              return r;
            })
          }
        >
          {salvando ? "Abrindo…" : "Abrir exercício"}
        </button>
      </div>
      {aviso && <AvisoOk>{aviso}</AvisoOk>}
      <Erro texto={erro} />
    </div>
  );
}
