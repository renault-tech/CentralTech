"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { StickyNote } from "lucide-react";

import { useDialogos } from "@/components/ui/dialogos";
import { carregarNotasDaTela, complementarAnotacao, concluirAnotacao, marcarComplementoLido, darCienciaAnotacao, desfazerCienciaAnotacao, ajustarAnotacao, type ResultadoNota } from "@/lib/emendas/actions-anotacoes";
import type { AnotacaoVista } from "@/lib/emendas/anotacoes";
import { avisarNotasMudaram, CampoComplementar, Complementos, EtiquetasNota, EVENTO_NOTAS_MUDARAM, fundoDaNota, InfoCiencia, TEXTO_NOTA, TextoComEmendas } from "@/components/emendas/notas/nota-partes";

/**
 * Notas sobre a tela (Emendas): uma camada fixa FORA da grade da página — as notas flutuam por cima do conteúdo e nunca
 * ocupam espaço nem empurram a lista, os gráficos ou o detalhe da emenda. Cada nota é independente: arrasta-se pelo
 * cabeçalho, redimensiona-se pelo canto e cresce sozinha para mostrar o texto inteiro. O "−" recolhe todas para um ícone
 * discreto no canto superior direito, com o número de notas. Posição, tamanho e recolhimento ficam neste navegador.
 */

type Lugar = { x: number; y: number; w: number; h: number };
const CHAVE_LUGARES = "emendas-notas-lugares-v1";
const CHAVE_RECOLHIDAS = "emendas-notas-recolhidas-v1";
const LARGURA_PADRAO = 300;
const TOPO_PADRAO = 84;
const PASSO_PADRAO = 112;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function lugarPadrao(i: number, vw: number): Lugar {
  return { x: Math.max(8, vw - LARGURA_PADRAO - 16), y: TOPO_PADRAO + i * PASSO_PADRAO, w: LARGURA_PADRAO, h: 0 };
}

function lerLocal<T>(chave: string, padrao: T): T {
  try {
    const bruto = window.localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : padrao;
  } catch {
    return padrao;
  }
}
function gravarLocal(chave: string, valor: unknown) {
  try {
    window.localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* sem armazenamento: a posição só não é lembrada */
  }
}

export function CamadaNotas() {
  const pathname = usePathname();
  const params = useSearchParams();
  const emendaAberta = React.useMemo(() => {
    const doCaminho = pathname.match(/^\/emendas\/([0-9a-f-]{36})/i)?.[1];
    const candidato = doCaminho ?? params.get("e") ?? "";
    return UUID.test(candidato) ? candidato : null;
  }, [pathname, params]);

  const [dados, setDados] = React.useState<{ usuarioId: string; notas: AnotacaoVista[] } | null>(null);
  const ultimaLeitura = React.useRef(0);
  const carregar = React.useCallback(async () => {
    const minha = ++ultimaLeitura.current;
    try {
      const r = await carregarNotasDaTela(emendaAberta);
      if (minha === ultimaLeitura.current && r) setDados(r);
    } catch {
      /* sem rede ou sem acesso: a camada só não aparece */
    }
  }, [emendaAberta]);

  React.useEffect(() => {
    const minha = ++ultimaLeitura.current;
    carregarNotasDaTela(emendaAberta)
      .then((r) => minha === ultimaLeitura.current && r && setDados(r))
      .catch(() => {});
  }, [emendaAberta, pathname]);

  React.useEffect(() => {
    const aoVoltar = () => document.visibilityState === "visible" && void carregar();
    window.addEventListener(EVENTO_NOTAS_MUDARAM, carregar);
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      window.removeEventListener(EVENTO_NOTAS_MUDARAM, carregar);
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [carregar]);

  function aplicar(r: ResultadoNota) {
    if (!r.sucesso || !r.nota) return;
    const nova = r.nota;
    setDados((d) => (d ? { ...d, notas: nova.concluidaEm ? d.notas.filter((n) => n.id !== nova.id) : d.notas.map((n) => (n.id === nova.id ? nova : n)) } : d));
    avisarNotasMudaram();
  }

  if (!dados || dados.notas.length === 0) return null;
  return <CamadaNotasVisual notas={dados.notas} aplicar={aplicar} />;
}

const CHAVE_ICONE = "emendas-notas-icone-v1";

/**
 * Ícone das notas recolhidas. Fica na borda direita, no meio da altura (o canto superior direito é ocupado pelos botões da
 * própria tela), e pode ser arrastado para qualquer ponto; a posição é lembrada por navegador. Clique sem arrastar reabre as notas.
 */
function IconeRecolhido({ total, naoLidas, vw, vh, aoAbrir }: { total: number; naoLidas: number; vw: number; vh: number; aoAbrir: () => void }) {
  const [pos, setPos] = React.useState<{ x: number; y: number } | null>(() => lerLocal<{ x: number; y: number } | null>(CHAVE_ICONE, null));
  const arrasto = React.useRef<{ dx: number; dy: number; x0: number; y0: number; moveu: boolean } | null>(null);
  const atual = pos ?? { x: vw - 44, y: Math.round(vh * 0.42) };
  const x = Math.max(0, Math.min(atual.x, vw - 40));
  const y = Math.max(0, Math.min(atual.y, vh - 40));
  return (
    <button
      type="button"
      title={`Há ${total} nota${total > 1 ? "s" : ""} aqui. Clique para mostrar; arraste para mudar de lugar.`}
      aria-label={`Mostrar notas (${total})`}
      onPointerDown={(e) => {
        arrasto.current = { dx: e.clientX - x, dy: e.clientY - y, x0: e.clientX, y0: e.clientY, moveu: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const a = arrasto.current;
        if (!a) return;
        if (!a.moveu && Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 5) return;
        a.moveu = true;
        setPos({ x: e.clientX - a.dx, y: e.clientY - a.dy });
      }}
      onPointerUp={(e) => {
        const a = arrasto.current;
        arrasto.current = null;
        if (!a) return;
        if (a.moveu) gravarLocal(CHAVE_ICONE, { x: Math.max(0, Math.min(e.clientX - a.dx, vw - 40)), y: Math.max(0, Math.min(e.clientY - a.dy, vh - 40)) });
        else aoAbrir();
      }}
      className="fixed z-[55] grid h-9 w-9 cursor-grab touch-none place-items-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-md transition-colors hover:text-slate-900 active:cursor-grabbing print:hidden"
      style={{ left: x, top: y }}
    >
      <StickyNote className="h-4 w-4" aria-hidden />
      <span className={`absolute -right-1.5 -top-1.5 grid min-w-[1.0625rem] place-items-center rounded-full px-1 text-[0.75rem] font-bold leading-[1.0625rem] text-white ${naoLidas > 0 ? "bg-red-600" : "bg-[#6B4FBB]"}`}>{total}</span>
    </button>
  );
}

/** Parte visual: posição, tamanho e recolhimento das notas (sem buscar nada no servidor). */
export function CamadaNotasVisual({ notas, aplicar }: { notas: AnotacaoVista[]; aplicar: (r: ResultadoNota) => void }) {
  // Só renderiza no navegador (depende de notas já carregadas), então ler o localStorage aqui não descasa com o servidor.
  const [lugares, setLugares] = React.useState<Record<string, Lugar>>(() => lerLocal(CHAVE_LUGARES, {}));
  const [recolhidas, setRecolhidas] = React.useState(() => lerLocal(CHAVE_RECOLHIDAS, false));
  const [vw, setVw] = React.useState(() => (typeof window === "undefined" ? 1280 : window.innerWidth));
  const [vh, setVh] = React.useState(() => (typeof window === "undefined" ? 800 : window.innerHeight));
  const [abertas, setAbertas] = React.useState<Record<string, boolean>>({});
  const [frente, setFrente] = React.useState<string | null>(null);

  React.useEffect(() => {
    const medir = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
    };
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);

  const lugarDe = (n: AnotacaoVista, i: number): Lugar => {
    const l = lugares[n.id] ?? lugarPadrao(i, vw);
    return { ...l, x: Math.max(0, Math.min(l.x, vw - 80)), y: Math.max(0, Math.min(l.y, vh - 40)) };
  };
  function mover(id: string, indice: number, parcial: Partial<Lugar>, gravar: boolean) {
    setLugares((atual) => {
      const novo = { ...atual, [id]: { ...(atual[id] ?? lugarPadrao(indice, vw)), ...parcial } };
      if (gravar) gravarLocal(CHAVE_LUGARES, novo);
      return novo;
    });
  }
  function definirRecolhidas(v: boolean) {
    setRecolhidas(v);
    gravarLocal(CHAVE_RECOLHIDAS, v);
  }
  if (notas.length === 0) return null;
  const naoLidas = notas.filter((n) => !n.euLi).length;

  if (recolhidas) return <IconeRecolhido total={notas.length} naoLidas={naoLidas} vw={vw} vh={vh} aoAbrir={() => definirRecolhidas(false)} />;

  return (
    <div className="pointer-events-none fixed inset-0 z-[55] print:hidden" aria-label="Notas">
      {notas.map((n, i) => (
        <NotaFlutuante
          key={n.id}
          nota={n}
          lugar={lugarDe(n, i)}
          aberta={!!abertas[n.id]}
          alternar={() => setAbertas((a) => ({ ...a, [n.id]: !a[n.id] }))}
          mover={(p, gravar) => mover(n.id, i, p, gravar)}
          primeiroPlano={frente === n.id}
          trazerParaFrente={() => setFrente(n.id)}
          recolher={() => definirRecolhidas(true)}
          aplicar={aplicar}
        />
      ))}
    </div>
  );
}

function NotaFlutuante({ nota, lugar, aberta, alternar, mover, primeiroPlano, trazerParaFrente, recolher, aplicar }: { nota: AnotacaoVista; lugar: Lugar; aberta: boolean; alternar: () => void; mover: (p: Partial<Lugar>, gravar: boolean) => void; primeiroPlano: boolean; trazerParaFrente: () => void; recolher: () => void; aplicar: (r: ResultadoNota) => void }) {
  const { confirmar, avisar } = useDialogos();
  const caixa = React.useRef<HTMLDivElement>(null);
  const [ocupado, setOcupado] = React.useState(false);

  async function executar(f: () => Promise<ResultadoNota>) {
    setOcupado(true);
    try {
      const r = await f();
      if (r.sucesso) aplicar(r);
      else await avisar({ titulo: "Não foi possível", mensagem: r.erro });
      return r.sucesso;
    } finally {
      setOcupado(false);
    }
  }

  function comecar(ev: React.PointerEvent, modo: "mover" | "tamanho") {
    if (ev.button !== 0) return;
    if (modo === "mover" && (ev.target as HTMLElement).closest("button,a,textarea,input")) return;
    ev.preventDefault();
    trazerParaFrente();
    const alvo = ev.currentTarget as HTMLElement;
    alvo.setPointerCapture(ev.pointerId);
    const x0 = ev.clientX;
    const y0 = ev.clientY;
    const inicio = { ...lugar, h: caixa.current?.offsetHeight ?? lugar.h };
    const aoMover = (e: PointerEvent) => {
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (modo === "mover") mover({ x: inicio.x + dx, y: inicio.y + dy }, false);
      else mover({ w: Math.max(220, Math.min(inicio.w + dx, 720)), h: Math.max(84, inicio.h + dy) }, false);
    };
    const aoSoltar = (e: PointerEvent) => {
      alvo.removeEventListener("pointermove", aoMover);
      alvo.removeEventListener("pointerup", aoSoltar);
      alvo.removeEventListener("pointercancel", aoSoltar);
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (modo === "mover") mover({ x: inicio.x + dx, y: inicio.y + dy }, true);
      else mover({ w: Math.max(220, Math.min(inicio.w + dx, 720)), h: Math.max(84, inicio.h + dy) }, true);
    };
    alvo.addEventListener("pointermove", aoMover);
    alvo.addEventListener("pointerup", aoSoltar);
    alvo.addEventListener("pointercancel", aoSoltar);
  }

  async function concluir() {
    const ok = await confirmar({ titulo: "Dar a nota como resolvida?", mensagem: "Ela sai da tela de todos e vai para a aba Notas e avisos › Concluídas, de onde pode ser reaberta.", rotuloConfirmar: "Concluir" });
    if (ok) await executar(() => concluirAnotacao(nota.id));
  }

  return (
    <div
      ref={caixa}
      role="group"
      aria-label={`Nota de ${nota.autorNome}`}
      onPointerDown={trazerParaFrente}
      className="pointer-events-auto absolute rounded-md pb-4 pl-2.5 pr-2.5 pt-2 text-[0.75rem] shadow-[0_8px_20px_rgba(20,20,40,.28)]"
      style={{ left: lugar.x, top: lugar.y, width: lugar.w, minHeight: lugar.h || undefined, background: fundoDaNota(nota.cor), color: TEXTO_NOTA, zIndex: primeiroPlano ? 2 : 1 }}
    >
      <div onPointerDown={(e) => comecar(e, "mover")} title="Arraste para mover" className="flex cursor-grab touch-none select-none items-center gap-1.5 active:cursor-grabbing">
        <div className="min-w-0 flex-1 truncate font-bold">
          {nota.autorNome} · {nota.emendaNumero ? `Emenda ${nota.emendaNumero}` : "Geral"}
        </div>
        <InfoCiencia nota={nota} />
        {!nota.euLi && (
          <button type="button" disabled={ocupado} onClick={() => executar(() => darCienciaAnotacao(nota.id))} title="Dar ciência" className="rounded-md border border-black/30 bg-white/55 px-1.5 py-px font-medium">
            ✓ Li
          </button>
        )}
        <button type="button" onClick={alternar} aria-expanded={aberta} aria-label={aberta ? "Recolher o texto" : "Ver tudo e complementar"} title={aberta ? "Recolher o texto" : "Ver tudo e complementar"} className="px-0.5 text-[0.875rem] leading-none">
          {aberta ? "▴" : "▾"}
        </button>
        <button type="button" onClick={recolher} aria-label="Recolher todas as notas" title="Recolher todas para o ícone no canto" className="px-0.5 text-[1rem] leading-none">
          −
        </button>
      </div>
      {!aberta && <div className="mt-1 whitespace-pre-line leading-snug line-clamp-2"><TextoComEmendas texto={nota.texto} /></div>}
      {aberta && (
        <>
          <Complementos nota={nota} comPrincipal ocupado={ocupado} aoMarcar={(id, lido) => void executar(() => marcarComplementoLido(id, lido))} aoMarcarPrincipal={() => void executar(() => darCienciaAnotacao(nota.id))} aoDesmarcarPrincipal={() => void executar(() => desfazerCienciaAnotacao(nota.id))} />
          <CampoComplementar ocupado={ocupado} aoEnviar={(t) => executar(() => complementarAnotacao(nota.id, t))} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {nota.podeConcluir && (
              <button type="button" disabled={ocupado} onClick={concluir} className="rounded-md border border-emerald-800/60 bg-white/60 px-2 py-0.5 font-medium text-emerald-900">
                ✓ Concluir
              </button>
            )}
            {nota.souAutor && nota.fixada && (
              <button type="button" disabled={ocupado} onClick={() => executar(() => ajustarAnotacao(nota.id, { fixada: false }))} className="rounded-md border border-black/30 bg-white/60 px-2 py-0.5">
                Soltar da tela
              </button>
            )}
          </div>
          <div className="mt-2">
            <EtiquetasNota nota={nota} />
          </div>
        </>
      )}
      <div
        onPointerDown={(e) => comecar(e, "tamanho")}
        title="Arraste o canto para redimensionar"
        className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize touch-none rounded-br-md"
        style={{ background: "linear-gradient(135deg, transparent 50%, rgba(0,0,0,.35) 50%, rgba(0,0,0,.35) 58%, transparent 58%, transparent 70%, rgba(0,0,0,.35) 70%, rgba(0,0,0,.35) 78%, transparent 78%)" }}
      />
    </div>
  );
}
