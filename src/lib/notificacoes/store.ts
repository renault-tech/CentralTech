"use client";

import * as React from "react";

import type { criarClienteNavegador } from "@/lib/supabase/client";
import type { AppNotificacao, NotificacaoHub } from "@/types/database";

/**
 * Estado dos avisos no navegador — um só por aba, compartilhado entre o sino
 * do cabeçalho e os selos dos cards (`useNotificacoes`). Carrega uma vez e
 * assina o Supabase Realtime: `hub.notificacoes` (Requerimentos, Emendas,
 * Central) e `public.notificacoes` (Compras, que já tinha a sua tabela). Cada
 * evento relê a lista e o resumo — a RLS garante que só chegam os avisos da
 * própria pessoa.
 */

export type EstadoNotificacoes = {
  carregado: boolean;
  lista: NotificacaoHub[];
  /** Não lidas por módulo (Compras: só a partir do corte da Central). */
  porApp: Partial<Record<AppNotificacao, number>>;
  /** Último aviso que chegou ao vivo (para o destaque/toast). */
  novo: NotificacaoHub | null;
};

const VAZIO: EstadoNotificacoes = { carregado: false, lista: [], porApp: {}, novo: null };

let estado: EstadoNotificacoes = VAZIO;
const ouvintes = new Set<() => void>();
let iniciadoPara: string | null = null;
let releitura: ReturnType<typeof setTimeout> | null = null;
let canal: ReturnType<ReturnType<typeof criarClienteNavegador>["channel"]> | null = null;

/** O cliente do Supabase é o maior pedaço de código da página (≈ 90 kB): só é baixado depois que a tela já apareceu. */
const cliente = async () => (await import("@/lib/supabase/client")).criarClienteNavegador();

/** Espera o navegador ficar livre (ou 1,5 s): os avisos nunca disputam com o desenho da tela. */
const quandoLivre = () =>
  new Promise<void>((ok) => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(() => ok(), { timeout: 1500 });
    else setTimeout(ok, 400);
  });

function publicar(parcial: Partial<EstadoNotificacoes>) {
  estado = { ...estado, ...parcial };
  for (const o of ouvintes) o();
}

async function recarregar() {
  const para = iniciadoPara;
  const supabase = await cliente();
  const [{ data: lista }, { data: resumo }] = await Promise.all([
    supabase.from("notificacoes").select("*").order("criado_em", { ascending: false }).limit(30),
    supabase.rpc("resumo_notificacoes"),
  ]);
  if (para !== iniciadoPara) return; // resposta de quem já saiu
  const porApp: EstadoNotificacoes["porApp"] = {};
  for (const r of resumo ?? []) porApp[r.app] = r.nao_lidas;
  publicar({ carregado: true, lista: lista ?? [], porApp });
}

function agendarReleitura() {
  if (releitura) clearTimeout(releitura);
  releitura = setTimeout(() => void recarregar(), 300);
}

async function iniciar(usuarioId: string) {
  if (iniciadoPara === usuarioId) return;
  // Outra pessoa entrou no mesmo navegador (computador compartilhado): fecha o
  // canal da anterior e zera o estado antes de carregar — senão a lista e o
  // contador dela apareceriam por instantes para a nova.
  if (iniciadoPara !== null) {
    const antigo = canal;
    if (antigo) void cliente().then((c) => c.removeChannel(antigo));
    canal = null;
    if (releitura) clearTimeout(releitura);
    estado = VAZIO;
    for (const o of ouvintes) o();
  }
  iniciadoPara = usuarioId;
  await quandoLivre();
  await recarregar();

  const supabase = await cliente();
  const { data } = await supabase.auth.getSession();
  if (iniciadoPara !== usuarioId) return; // outra pessoa entrou enquanto carregava
  if (data.session) supabase.realtime.setAuth(data.session.access_token);

  canal = supabase
    .channel(`avisos-${usuarioId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "hub", table: "notificacoes", filter: `destinatario_id=eq.${usuarioId}` },
      (payload) => {
        publicar({ novo: payload.new as NotificacaoHub });
        agendarReleitura();
      }
    )
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "hub", table: "notificacoes", filter: `destinatario_id=eq.${usuarioId}` },
      () => agendarReleitura()
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "notificacoes", filter: `destinatario_id=eq.${usuarioId}` },
      () => agendarReleitura()
    )
    .subscribe();
}

export function useNotificacoes(usuarioId: string): EstadoNotificacoes {
  React.useEffect(() => {
    void iniciar(usuarioId);
  }, [usuarioId]);
  return React.useSyncExternalStore(
    (cb) => {
      ouvintes.add(cb);
      return () => ouvintes.delete(cb);
    },
    () => estado,
    () => VAZIO
  );
}

/** Marca como lidas (todas, as de um módulo ou ids específicos) e relê. */
export async function marcarComoLidas(filtro: { ids?: string[]; app?: AppNotificacao } = {}) {
  // Atualiza na hora, sem esperar o servidor (a releitura confirma).
  publicar({
    lista: estado.lista.map((n) =>
      !n.lida_em && (!filtro.ids || filtro.ids.includes(n.id)) && (!filtro.app || n.app === filtro.app)
        ? { ...n, lida_em: new Date().toISOString() }
        : n
    ),
  });
  const supabase = await cliente();
  await supabase.rpc("marcar_notificacoes_lidas", { p_ids: filtro.ids ?? null, p_app: filtro.app ?? null });
  await recarregar();
}

export function limparNovo() {
  publicar({ novo: null });
}
