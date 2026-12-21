"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { CORES_NOTA, LIMITE_TEXTO, partirCitacoesDeEmenda, ROTULO_VISIBILIDADE, type AnotacaoVista, type CorNota } from "@/lib/emendas/anotacoes";

/** Peças comuns ao cartão da aba "Notas e avisos" e à nota flutuante sobre a tela. */

export const EVENTO_NOTAS_MUDARAM = "emendas-notas-mudaram";
export function avisarNotasMudaram() {
  window.dispatchEvent(new CustomEvent(EVENTO_NOTAS_MUDARAM));
}

/** Cor do texto sobre o fundo pastel da nota: fixa (não segue o modo escuro, o fundo também é fixo). */
export const TEXTO_NOTA = "#1d1d1d";

export function fundoDaNota(cor: CorNota): string {
  return CORES_NOTA[cor]?.fundo ?? CORES_NOTA.amarelo.fundo;
}

export function dataHoraCurta(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function dataCurta(aaaammdd: string): string {
  const [a, m, d] = aaaammdd.split("-");
  return `${d}/${m}/${a}`;
}

/** Sinal "i": ao passar o mouse (ou focar) mostra quem deu ciência. A caixa vai para o `body`, então nunca é cortada pela nota. */
export function InfoCiencia({ nota, escuro = false }: { nota: AnotacaoVista; escuro?: boolean }) {
  const [pos, setPos] = React.useState<{ x: number; y: number } | null>(null);
  const ref = React.useRef<HTMLButtonElement>(null);
  if (!nota.veCiencias) return null;
  const abrir = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const largura = 256;
    const x = Math.max(8, Math.min(r.left - largura - 8, window.innerWidth - largura - 8));
    setPos({ x: r.left - largura - 8 < 8 ? Math.min(r.right + 8, window.innerWidth - largura - 8) : x, y: Math.max(8, Math.min(r.top - 4, window.innerHeight - 160)) });
  };
  const ordenadas = nota.ciencias.slice().sort((a, b) => (a.em < b.em ? -1 : 1));
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label="Ver quem deu ciência"
        onMouseEnter={abrir}
        onMouseLeave={() => setPos(null)}
        onFocus={abrir}
        onBlur={() => setPos(null)}
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[0.75rem] font-semibold italic leading-none ${escuro ? "border-white/40 text-white" : "border-black/30 bg-white/55 text-slate-800"}`}
      >
        i
      </button>
      {pos &&
        createPortal(
          <div role="tooltip" style={{ position: "fixed", left: pos.x, top: pos.y, width: 256, zIndex: 120, background: "#1c2431", color: "#fff" }} className="pointer-events-none rounded-lg p-2.5 text-[0.75rem] leading-relaxed shadow-xl">
            <div className="font-semibold">Ciência ({ordenadas.length})</div>
            {ordenadas.length === 0 ? <div className="text-white/70">Ninguém deu ciência ainda.</div> : ordenadas.map((c) => <div key={c.usuarioId}>{c.nome} · {dataHoraCurta(c.em)}</div>)}
          </div>,
          document.body
        )}
    </>
  );
}

/** Texto da nota com as citações de emenda ("emenda 18", "E18") viradas em link para a emenda. */
export function TextoComEmendas({ texto }: { texto: string }) {
  return (
    <>
      {partirCitacoesDeEmenda(texto).map((p, i) =>
        p.numero ? (
          <a key={i} href={`/emendas/ir/${p.numero}`} title={`Abrir a emenda ${p.numero}`} className="font-medium underline underline-offset-2" onClick={(e) => e.stopPropagation()}>
            {p.texto}
          </a>
        ) : (
          <React.Fragment key={i}>{p.texto}</React.Fragment>
        )
      )}
    </>
  );
}

/** Caixinha de leitura de uma mensagem: discreta, como um item de checklist. */
function Caixinha({ lido, travada, rotulo, aoClicar }: { lido: boolean; travada?: boolean; rotulo: string; aoClicar?: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={lido}
      aria-label={rotulo}
      title={rotulo}
      disabled={travada || !aoClicar}
      onClick={aoClicar}
      className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border border-black/40 text-[0.625rem] leading-none disabled:cursor-default"
      style={{ background: lido ? "rgba(28,36,49,.8)" : "transparent", color: lido ? "#fff" : "transparent", opacity: lido ? 0.55 : 0.9 }}
    >
      ✓
    </button>
  );
}

/**
 * Mensagens da nota, cada uma na sua caixa de texto com uma caixinha de leitura à direita (como um checklist): vazia = não lida,
 * marcada = lida; clicar alterna. Mensagem de outra pessoa ainda não lida ganha um filete na lateral. Com `comPrincipal` o
 * texto da própria nota abre a lista, igual às demais; marcá-la dá a ciência da nota (a mesma do botão "Li"). As mensagens
 * escritas por quem olha também têm a caixinha (servem de checklist pessoal).
 */
export function Complementos({
  nota,
  aoMarcar,
  aoMarcarPrincipal,
  aoDesmarcarPrincipal,
  comPrincipal = false,
  ocupado,
}: {
  nota: AnotacaoVista;
  aoMarcar?: (complementoId: string, lido: boolean) => void;
  aoMarcarPrincipal?: () => void;
  aoDesmarcarPrincipal?: () => void;
  comPrincipal?: boolean;
  ocupado?: boolean;
}) {
  if (!comPrincipal && nota.complementos.length === 0) return null;
  const caixa = "flex items-start gap-1.5 rounded-md px-2 py-1 text-[0.8125rem]";
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {comPrincipal && (
        <div className={caixa} style={{ background: "rgba(255,255,255,.55)", color: TEXTO_NOTA, boxShadow: !nota.principalLida ? "inset 2px 0 0 rgba(28,36,49,.55)" : undefined }}>
          <div className="min-w-0 flex-1">
            <b>{nota.autorNome}</b> <span className="text-[0.75rem] opacity-70">{dataHoraCurta(nota.criadaEm)}</span>
            <div className="whitespace-pre-line"><TextoComEmendas texto={nota.texto} /></div>
          </div>
          <Caixinha
            lido={nota.principalLida}
            travada={ocupado || (nota.principalLida && !nota.souAutor)}
            rotulo={nota.principalLida ? (nota.souAutor ? "Marcada — clique para desmarcar" : "Mensagem lida") : nota.souAutor ? "Marcar como cumprida" : "Marcar mensagem como lida"}
            aoClicar={nota.principalLida ? (nota.souAutor ? aoDesmarcarPrincipal : undefined) : aoMarcarPrincipal}
          />
        </div>
      )}
      {nota.complementos.map((c) => {
        const naoLida = c.marcavel && !c.lido;
        return (
          <div key={c.id} className={caixa} style={{ background: "rgba(255,255,255,.55)", color: TEXTO_NOTA, boxShadow: naoLida ? "inset 2px 0 0 rgba(28,36,49,.55)" : undefined }}>
            <div className="min-w-0 flex-1">
              <b>{c.autorNome}</b> <span className="text-[0.75rem] opacity-70">{dataHoraCurta(c.criadoEm)}</span>
              <div className="whitespace-pre-line"><TextoComEmendas texto={c.texto} /></div>
            </div>
            <Caixinha
              lido={c.lido}
              travada={ocupado || !c.marcavel}
              rotulo={c.lido ? "Marcada — clique para desmarcar" : "Marcar como lida"}
              aoClicar={c.marcavel && aoMarcar ? () => aoMarcar(c.id, !c.lido) : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}

/** Caixa de complemento: não apaga nem edita o que já foi escrito, só acrescenta (o aviso volta para quem já tinha lido). */
export function CampoComplementar({ aoEnviar, ocupado }: { aoEnviar: (texto: string) => Promise<boolean>; ocupado?: boolean }) {
  const [t, setT] = React.useState("");
  const [enviando, setEnviando] = React.useState(false);
  async function enviar() {
    const v = t.trim();
    if (!v || enviando) return;
    setEnviando(true);
    const ok = await aoEnviar(v);
    setEnviando(false);
    if (ok) setT("");
  }
  return (
    <div className="mt-2 flex gap-1.5">
      <textarea
        value={t}
        onChange={(e) => setT(e.target.value)}
        maxLength={LIMITE_TEXTO}
        rows={1}
        placeholder="Complementar…"
        aria-label="Complementar a nota"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) enviar();
        }}
        className="min-h-[2rem] min-w-0 flex-1 resize-none rounded-md border border-black/25 bg-white/70 px-2 py-1 text-[0.8125rem] outline-none focus:border-black/50"
        style={{ color: TEXTO_NOTA }}
      />
      <button type="button" onClick={enviar} disabled={enviando || ocupado || !t.trim()} className="rounded-md bg-[#1c2431] px-3 text-[0.8125rem] font-medium text-white disabled:opacity-50">
        Enviar
      </button>
    </div>
  );
}

export function EtiquetasNota({ nota, comLink = false }: { nota: AnotacaoVista; comLink?: boolean }) {
  const chip = "rounded-full bg-black/10 px-1.5 text-[0.75rem] leading-4";
  return (
    <div className="flex flex-wrap gap-1">
      <span className={chip}>{ROTULO_VISIBILIDADE[nota.visibilidade]}</span>
      {nota.emendaId ? (
        [{ id: nota.emendaId, numero: nota.emendaNumero }, ...nota.extras].map((e) =>
          comLink ? (
            <a key={e.id} href={`/emendas/${e.id}`} className={`${chip} underline`}>Emenda {e.numero ?? ""}</a>
          ) : (
            <span key={e.id} className={chip}>Emenda {e.numero ?? ""}</span>
          )
        )
      ) : (
        <span className={chip}>Geral</span>
      )}
      {nota.avisoEntrada && <span className="rounded-full bg-[#6B4FBB]/20 px-1.5 text-[0.75rem] font-semibold leading-4">Aviso na entrada</span>}
      {nota.fixada && <span className={chip}>Fixada</span>}
      {nota.validade && <span className={chip}>Até {dataCurta(nota.validade)}</span>}
      {nota.concluidaEm && (
        <span className="rounded-full bg-emerald-200 px-1.5 text-[0.75rem] font-semibold leading-4 text-emerald-900">
          Concluída {dataCurta(nota.concluidaEm.slice(0, 10))}
          {nota.concluidaPorNome && nota.concluidaPorNome !== nota.autorNome ? ` por ${nota.concluidaPorNome}` : ""}
        </span>
      )}
    </div>
  );
}
