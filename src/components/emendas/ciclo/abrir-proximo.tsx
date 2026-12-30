"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";

import { CLASSE_BOTAO, Mensagem } from "@/components/modulo/ui";
import { useDialogos } from "@/components/ui/dialogos";
import { abrirExercicio } from "@/lib/emendas/actions-config";

/** Convite para abrir o ano seguinte: copia os parâmetros do atual e leva direto para a preparação dele. */
export function AbrirProximo({ ano, copiarDe }: { ano: number; copiarDe: number }) {
  const router = useRouter();
  const { confirmar } = useDialogos();
  const [ocupado, iniciar] = React.useTransition();
  const [erro, setErro] = React.useState<string | null>(null);
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5">
      <CalendarPlus className="h-5 w-5 flex-none text-[color:var(--modulo-tinta)]" aria-hidden />
      <p className="min-w-0 flex-1 basis-64 text-sm text-slate-700">
        <b className="font-semibold text-cataguases-marinho">{ano} ainda não foi aberto.</b> Abrir copia de {copiarDe} a cota, o mínimo da saúde, a RCL e os dados do Município. Prazos, leis e entendimentos são próprios de {ano}.
      </p>
      <button
        type="button"
        className={CLASSE_BOTAO}
        disabled={ocupado}
        onClick={async () => {
          if (!(await confirmar({ titulo: `Abrir o exercício ${ano}?`, mensagem: `${copiarDe} continua aberto, sem nenhuma mudança.`, rotuloConfirmar: `Abrir ${ano}` }))) return;
          iniciar(async () => {
            const r = await abrirExercicio({ ano, copiarDe });
            if (!r.sucesso) return setErro(r.erro);
            router.push(`/emendas/preparacao?ano=${ano}`);
          });
        }}
      >
        {ocupado ? "Abrindo…" : `Abrir ${ano}`}
      </button>
      {erro && <div className="basis-full"><Mensagem tipo="erro">{erro}</Mensagem></div>}
    </section>
  );
}
