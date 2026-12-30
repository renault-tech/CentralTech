import Link from "next/link";

import { cn } from "@/lib/utils";

/** Seções de uma tela de configuração (`?s=`): uma de cada vez, em vez de vários quadros empilhados numa página comprida. */
export function SubAbas({ base, params, abas, ativa, rotulo }: { base: string; params?: Record<string, string | undefined>; abas: { chave: string; rotulo: string }[]; ativa: string; rotulo: string }) {
  return (
    <nav aria-label={rotulo} className="flex flex-wrap gap-x-1 border-b border-slate-200">
      {abas.map((a) => {
        const q = new URLSearchParams();
        for (const [k, v] of Object.entries(params ?? {})) if (v) q.set(k, v);
        q.set("s", a.chave);
        const atual = a.chave === ativa;
        return (
          <Link
            key={a.chave}
            href={`${base}?${q.toString()}`}
            scroll={false}
            aria-current={atual ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-[0.875rem] transition-colors sm:min-h-9",
              atual ? "border-[color:var(--modulo)] font-semibold text-[color:var(--modulo-tinta)]" : "border-transparent text-slate-600 hover:border-slate-300 hover:text-cataguases-marinho"
            )}
          >
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
