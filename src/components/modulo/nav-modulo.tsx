"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ExternalLink } from "lucide-react";
import { useState, type ReactNode } from "react";

import { MarcaPendente } from "@/components/modulo/marca-pendente";
import { LARGURA_MODULO } from "@/components/modulo/tema";
import { cn } from "@/lib/utils";

export type ItemNav = {
  href: string;
  rotulo: string;
  /** Só fica ativo na rota exata (o Painel, que é prefixo de todas as outras). */
  exato?: boolean;
  selo?: number;
  /** Abre em outra aba, fora do módulo (ex.: portal público). */
  externo?: boolean;
};

/**
 * Navegação do módulo em telas com menos de 1024 px (acima disso vale a `BarraLateral`) — a MESMA em todos os módulos.
 * Casa por prefixo (abrir uma emenda acende "Emendas"). A aba ativa é uma pílula na cor do módulo (fundo suave,
 * texto `--modulo-tinta` e barra de 3 px em `--modulo`), as demais têm texto escuro e realce ao passar o mouse;
 * o selo usa `--modulo-texto` (definidas no layout). `acao` é o botão principal à direita (ex.: "Nova emenda").
 * Alvos de toque de 44 px no celular.
 */
export function NavModulo({
  itens,
  rotuloAria,
  tour,
  acao,
  contexto,
  ocultarAcaoEm,
  largura = LARGURA_MODULO,
}: {
  itens: ItemNav[];
  rotuloAria: string;
  tour?: string;
  acao?: ReactNode;
  /** Seletor do módulo (ex.: exercício), mostrado na linha do celular; no computador ele fica no cabeçalho. */
  contexto?: ReactNode;
  /** Prefixo de rota onde a ação sai da faixa (a própria tela a mostra junto do título). */
  ocultarAcaoEm?: string;
  /** Largura máxima do conteúdo da faixa; deve ser a mesma do `<main>` do módulo. */
  largura?: string;
}) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [rotaDoMenu, setRotaDoMenu] = useState(pathname);
  // Mudou de tela: o menu do celular fecha sozinho.
  if (rotaDoMenu !== pathname) {
    setRotaDoMenu(pathname);
    setAberto(false);
  }
  const atual = itens.find((i) => !i.externo && (i.exato ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`)));
  const pendentes = itens.reduce((t, i) => t + (i.selo ?? 0), 0);

  return (
    <div className="border-b border-slate-300 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)] print:hidden">
      {/* Celular, tablet e meia tela: uma linha só (a seção atual, o exercício e "Seções"); a faixa inteira quebrava em até 4 linhas e empurrava a tela. */}
      <div className="flex items-center justify-between gap-2 px-3 py-0.5 sm:px-5">
        <span className="min-w-0 truncate text-sm font-semibold text-[color:var(--modulo-tinta)]">{atual?.rotulo ?? ""}</span>
        {contexto && <div className="ml-auto">{contexto}</div>}
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls="nav-modulo-celular"
          onClick={() => setAberto((v) => !v)}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Seções
          {pendentes > 0 && (
            <span className="h-2 w-2 rounded-full bg-[color:var(--modulo-texto)]" aria-hidden title="Há itens com pendência">
              <span className="sr-only">Há itens com pendência</span>
            </span>
          )}
          <ChevronDown className={cn("h-4 w-4 transition-transform", aberto && "rotate-180")} aria-hidden />
        </button>
      </div>
      <div
        id="nav-modulo-celular"
        className={cn("mx-auto items-center justify-between gap-x-3 px-3 pb-1.5 sm:px-5", aberto ? "flex flex-wrap" : "hidden", largura)}
      >
        <nav className="grid w-full grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-4" aria-label={rotuloAria} data-tour={tour}>
          {itens.map((item) => {
            if (item.externo) {
              return (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-slate-700 transition-colors duration-200 hover:bg-slate-100 hover:text-cataguases-marinho"
                >
                  {item.rotulo}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">(abre em outra aba)</span>
                </a>
              );
            }
            const ativo = item.exato ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={ativo ? "page" : undefined}
                className={cn(
                  "emd-nav-item inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-3 text-sm transition-colors duration-200",
                  ativo
                    ? "bg-[color-mix(in_srgb,var(--modulo)_13%,transparent)] font-semibold text-[color:var(--modulo-tinta)] shadow-[inset_0_-3px_0_0_var(--modulo)]"
                    : "font-medium text-slate-700 hover:bg-slate-100 hover:text-cataguases-marinho"
                )}
              >
                {item.rotulo}
                <MarcaPendente />
                {!!item.selo && (
                  <span className="ml-1.5 rounded-full bg-[color:var(--modulo-texto)] px-1.5 py-px text-[0.75rem] font-medium tabular-nums text-white">
                    {item.selo}
                    <span className="sr-only"> pendentes</span>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        {acao && !(ocultarAcaoEm && pathname.startsWith(ocultarAcaoEm)) && <div className="print:hidden">{acao}</div>}
      </div>
    </div>
  );
}
