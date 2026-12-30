"use client";

import * as React from "react";
import { X } from "lucide-react";

import { CATALOGO_REGRAS, GRUPOS_DE_REGRA, NOME_DA_REGRA } from "@/lib/emendas/ciclo/catalogo-regras";

const CAMPO = "min-h-10 w-full rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-sm text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9";

export function OpcoesDeRegra({ ocultar = [], so }: { ocultar?: string[]; so?: readonly string[] }) {
  return (
    <>
      {GRUPOS_DE_REGRA.map((g) => {
        const itens = CATALOGO_REGRAS.filter((r) => r.grupo === g && !ocultar.includes(r.chave) && (!so || so.includes(r.chave)));
        return itens.length ? (
          <optgroup key={g} label={g}>
            {itens.map((r) => (
              <option key={r.chave} value={r.chave}>
                {r.nome}
              </option>
            ))}
          </optgroup>
        ) : null;
      })}
    </>
  );
}

/** Várias cobranças ligadas a um artigo: as escolhidas viram etiquetas, a lista acrescenta. */
export function SeletorRegras({ id, valor, aoMudar }: { id: string; valor: string[]; aoMudar: (v: string[]) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      {valor.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {valor.map((r) => (
            <li key={r} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-2.5 pr-1 text-xs font-medium text-slate-700">
              {NOME_DA_REGRA[r] ?? r}
              <button type="button" aria-label={`Tirar ${NOME_DA_REGRA[r] ?? r}`} className="grid h-6 w-6 place-items-center rounded-full hover:bg-slate-200" onClick={() => aoMudar(valor.filter((x) => x !== r))}>
                <X className="h-3 w-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <select id={id} className={CAMPO} value="" onChange={(e) => e.target.value && aoMudar([...valor, e.target.value])}>
        <option value="">{valor.length ? "Ligar a mais uma cobrança…" : "Ligar a uma cobrança…"}</option>
        <OpcoesDeRegra ocultar={valor} />
      </select>
    </div>
  );
}
