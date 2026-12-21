"use client";

import * as React from "react";

import { carregarAvisosDeEntrada, darCienciaAnotacao } from "@/lib/emendas/actions-anotacoes";
import type { AnotacaoVista } from "@/lib/emendas/anotacoes";
import { avisarNotasMudaram, dataHoraCurta, EtiquetasNota, fundoDaNota, TEXTO_NOTA, TextoComEmendas } from "@/components/emendas/notas/nota-partes";

/**
 * Aviso na entrada: sobre a tela, ao entrar no módulo, até a pessoa dar ciência ("Li"). "Ver depois" só adia nesta visita
 * (guardado na sessão do navegador); na próxima entrada o aviso volta. Um complemento novo faz o aviso voltar a quem já leu.
 * Um aviso por vez, com a fila ("1 de 3").
 */

const CHAVE_ADIADOS = "emendas-avisos-adiados";

function lerAdiados(): string[] {
  try {
    return JSON.parse(window.sessionStorage.getItem(CHAVE_ADIADOS) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function AvisoEntrada() {
  const [fila, setFila] = React.useState<AnotacaoVista[]>([]);
  const [ocupado, setOcupado] = React.useState(false);
  const botao = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    let vivo = true;
    carregarAvisosDeEntrada()
      .then((avisos) => {
        if (!vivo) return;
        const adiados = new Set(lerAdiados());
        // Um complemento novo (nota diferente na assinatura) volta mesmo adiado: o id + o nº de complementos identifica o estado.
        setFila(avisos.filter((a) => !adiados.has(`${a.id}:${a.complementos.length}`)));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  const atual = fila[0];
  React.useEffect(() => {
    if (atual) botao.current?.focus();
  }, [atual]);

  if (!atual) return null;

  function adiar() {
    const chave = `${atual.id}:${atual.complementos.length}`;
    try {
      window.sessionStorage.setItem(CHAVE_ADIADOS, JSON.stringify([...lerAdiados(), chave]));
    } catch {
      /* sem sessionStorage: o aviso só reaparece ao recarregar */
    }
    setFila((f) => f.slice(1));
  }
  async function li() {
    setOcupado(true);
    try {
      const r = await darCienciaAnotacao(atual.id);
      if (r.sucesso) {
        setFila((f) => f.slice(1));
        avisarNotasMudaram();
      }
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-900/55 p-5 print:hidden" onKeyDown={(e) => e.key === "Escape" && adiar()}>
      <div role="dialog" aria-modal="true" aria-label="Aviso" className="max-h-[85dvh] w-[26rem] max-w-full overflow-y-auto rounded-xl p-4 shadow-2xl" style={{ background: fundoDaNota(atual.cor), color: TEXTO_NOTA }}>
        <div className="mb-2 flex items-center gap-2 text-[0.75rem]">
          <b className="min-w-0 flex-1 truncate">Aviso de {atual.autorNome} · {atual.emendaNumero ? `Emenda ${atual.emendaNumero}` : "Geral"}</b>
          {fila.length > 1 && <span className="rounded-full bg-black/15 px-2 py-0.5 text-[0.75rem] font-semibold">1 de {fila.length}</span>}
        </div>
        <p className="whitespace-pre-line text-[1rem] leading-relaxed"><TextoComEmendas texto={atual.texto} /></p>
        {atual.complementos.length > 0 && (
          <div className="mt-2 flex flex-col gap-1.5">
            {atual.complementos.map((c) => (
              <div key={c.id} className="rounded-md bg-white/55 px-2 py-1 text-[0.8125rem]">
                <b>{c.autorNome}</b> <span className="text-[0.75rem] opacity-70">{dataHoraCurta(c.criadoEm)}</span>
                <div className="whitespace-pre-line"><TextoComEmendas texto={c.texto} /></div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex gap-2">
          <button ref={botao} type="button" disabled={ocupado} onClick={li} className="rounded-lg bg-[#1c2431] px-4 py-2 text-[0.875rem] font-semibold text-white disabled:opacity-60">
            ✓ Li
          </button>
          <button type="button" disabled={ocupado} onClick={adiar} className="rounded-lg border border-black/30 bg-white/60 px-4 py-2 text-[0.875rem]">
            Ver depois
          </button>
        </div>
        <div className="mt-3">
          <EtiquetasNota nota={atual} />
        </div>
      </div>
    </div>
  );
}
