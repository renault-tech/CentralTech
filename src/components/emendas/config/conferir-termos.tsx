"use client";

import * as React from "react";

import { BOTAO, Secao } from "@/components/emendas/config/editores";
import { conferirAssinaturasDosTermos } from "@/lib/emendas/actions-assinaturas";
import { dataBr } from "@/lib/emendas/regras";
import { qtd } from "@/lib/plural";

type Divergente = { numero: number; assinadoEm: string; cadastro: string };

/** Lê a data de assinatura dos termos e convênios já ligados (o documento vale mais que o cadastro) e lista onde o cadastro diverge. */
export function ConferirTermos({ ano, faltando }: { ano: number; faltando: number }) {
  const [rodando, setRodando] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [diverg, setDiverg] = React.useState<Divergente[]>([]);

  async function conferir() {
    setRodando(true);
    setMsg(null);
    setDiverg([]);
    const tentados: string[] = [];
    let lidos = 0, semTexto = 0, falhas = 0;
    const todos: Divergente[] = [];
    try {
      for (let rodada = 0; rodada < 60; rodada++) {
        const r = await conferirAssinaturasDosTermos({ ano, ignorar: tentados });
        if (!r.sucesso) { setMsg(r.erro ?? "Não foi possível conferir."); return; }
        lidos += r.lidos; semTexto += r.semTexto; falhas += r.falhas;
        todos.push(...r.divergentes);
        setDiverg([...todos]);
        setMsg(`Lidos ${lidos} · sem texto ${semTexto} · não abriram ${falhas}${r.restantes ? ` · faltam ${r.restantes}` : ""}`);
        // Os que não renderam data (digitalizados/indisponíveis) não entram de novo na conferência.
        tentados.push(...r.tentados);
        if (!r.restantes || r.tentados.length === 0) break;
      }
      setMsg((m) => `${m ?? ""} — concluído.`);
    } finally {
      setRodando(false);
    }
  }

  return (
    <Secao titulo="Conferir datas dos termos anexados">
      <p className="text-sm text-slate-600">
        Lê, em cada termo ou convênio já anexado, a data da <strong>assinatura</strong> e passa a usá-la nas regras (o documento vale mais que o cadastro).
        Não altera o cadastro: lista onde ele diverge e cada emenda ganha o botão para atualizar. {faltando > 0 ? `${qtd(faltando, "documento")} ainda sem a data lida.` : "Todos já foram lidos."}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className={BOTAO} disabled={rodando} onClick={conferir}>{rodando ? "Lendo documentos…" : "Conferir agora"}</button>
        {msg && <span className="text-xs text-slate-600" role="status">{msg}</span>}
      </div>
      {diverg.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-xs text-slate-700">
          {diverg.sort((a, b) => a.numero - b.numero).map((d) => (
            <li key={d.numero}>
              Emenda <strong>{d.numero}</strong>: termo assinado em {dataBr(d.assinadoEm)}, cadastro diz {dataBr(d.cadastro)}.
            </li>
          ))}
        </ul>
      )}
    </Secao>
  );
}
