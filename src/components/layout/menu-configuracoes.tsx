"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { MAPA_CONFIGURACOES, type AreaConfiguracao } from "@/lib/configuracoes/mapa";
import { cn } from "@/lib/utils";

/**
 * Menu das Configurações, igual em todos os módulos: lista lateral agrupada por seção (tela larga) e uma lista
 * suspensa (celular). Substitui a faixa de abas, que quebrava em várias linhas quando a área tinha muitas telas.
 */
function MenuConfiguracoes({ area, contagens = {} }: { area: AreaConfiguracao; contagens?: Record<string, number> }) {
  const caminho = usePathname();
  const router = useRouter();
  const mapa = MAPA_CONFIGURACOES[area];
  const ativo = mapa.grupos.flatMap((g) => g.itens).find((i) => caminho === i.href || caminho.startsWith(`${i.href}/`));

  return (
    <>
      <label className="flex flex-col gap-1 text-xs text-slate-500 lg:hidden">
        Área
        <select
          value={ativo?.href ?? ""}
          onChange={(e) => router.push(e.target.value || mapa.raiz)}
          className="h-11 rounded-[0.75rem] border border-slate-300 bg-white px-3 text-sm text-cataguases-marinho"
        >
          <option value="">Todas as áreas</option>
          {mapa.grupos.map((g) => (
            <optgroup key={g.titulo} label={g.titulo}>
              {g.itens.map((i) => (
                <option key={i.href} value={i.href}>
                  {i.titulo}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <nav aria-label={mapa.titulo} className="hidden lg:block">
        <Link
          href={mapa.raiz}
          aria-current={caminho === mapa.raiz ? "page" : undefined}
          className={cn(
            "mb-3 block rounded-lg px-2.5 py-1.5 text-[0.8125rem] font-medium",
            caminho === mapa.raiz ? "bg-slate-100 text-cataguases-marinho" : "text-slate-600 hover:bg-slate-50 hover:text-cataguases-marinho"
          )}
        >
          Visão geral
        </Link>
        {mapa.grupos.map((g) => (
          <div key={g.titulo} className="mb-3">
            <p className="px-2.5 pb-1 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-slate-400">{g.titulo}</p>
            <ul>
              {g.itens.map((i) => {
                const atual = ativo?.href === i.href;
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      aria-current={atual ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[0.8125rem] transition-colors",
                        atual ? "bg-[color-mix(in_srgb,var(--modulo)_12%,transparent)] font-medium text-[var(--modulo-tinta)]" : "text-slate-600 hover:bg-slate-50 hover:text-cataguases-marinho"
                      )}
                    >
                      <i.Icone className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden />
                      <span className="min-w-0 flex-1 leading-tight">{i.titulo}</span>
                      {!!contagens[i.href] && (
                        <span className="rounded-full bg-cataguases-vermelho px-1.5 text-[0.75rem] font-semibold text-white">{contagens[i.href]}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}

/**
 * Esqueleto da área. No índice o menu não aparece: os cartões JÁ são o menu, e repetir os dois lado a lado só ocupava espaço.
 * Dentro de uma área, menu à esquerda e conteúdo com largura de leitura (formulário esticado na TV fica difícil de ler).
 */
export function GradeConfiguracoes({ area, contagens, children }: { area: AreaConfiguracao; contagens?: Record<string, number>; children: React.ReactNode }) {
  const caminho = usePathname();
  if (caminho === MAPA_CONFIGURACOES[area].raiz) return <div className="min-w-0">{children}</div>;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-6">
      <aside className="lg:sticky lg:top-4 lg:max-h-[calc(100dvh-5rem)] lg:self-start lg:overflow-y-auto">
        <MenuConfiguracoes area={area} contagens={contagens} />
      </aside>
      <div className="min-w-0 max-w-[72rem]">{children}</div>
    </div>
  );
}
