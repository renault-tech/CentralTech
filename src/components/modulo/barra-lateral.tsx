"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Building2,
  CalendarClock,
  CarFront,
  CheckCheck,
  ClipboardList,
  ChevronDown,
  Droplets,
  ExternalLink,
  Fuel,
  Gauge,
  Hourglass,
  Globe,
  House,
  KeyRound,
  StickyNote,
  Landmark,
  LayoutGrid,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  TrendingUp,
  TriangleAlert,
  Users,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { MarcaPendente } from "@/components/modulo/marca-pendente";
import { definirBarraRecolhida } from "@/lib/modulo/actions-barra";
import type { ModuloComBarra } from "@/lib/modulo/barra-cookie";
import { cn } from "@/lib/utils";
import { qtd } from "@/lib/plural";

/** Ícones disponíveis para a barra, por nome (o servidor não pode mandar componentes para o cliente, só o nome). */
const ICONES: Record<string, LucideIcon> = {
  painel: LayoutGrid,
  emendas: Landmark,
  pendencias: TriangleAlert,
  conformidade: ShieldCheck,
  panorama: Gauge,
  acompanhamento: Hourglass,
  aprovacoes: CheckCheck,
  relatorios: BarChart3,
  portal: Globe,
  vereadores: Users,
  secretarias: Building2,
  configuracoes: Settings,
  combustivel: Fuel,
  manutencao: Wrench,
  veiculos: CarFront,
  custos: TrendingUp,
  analise: BarChart3,
  imoveis: House,
  agua: Droplets,
  luz: Zap,
  entregas: PackageCheck,
  vencimentos: CalendarClock,
  chave: KeyRound,
  notas: StickyNote,
  preparacao: ClipboardList,
};
export type NomeIcone = keyof typeof ICONES;

/** Sub-item (ex.: tipos de emenda). `href` pode levar query (`?t=osc`): o sub-item vale quando a URL tem esses mesmos valores. */
export type FilhoLateral = { href: string; rotulo: string };
/** Nome curto para a barra recolhida, quando o nome inteiro não cabe sob o ícone. */
const CURTO: Record<string, string> = {
  Acompanhamento: "Parcerias",
  "Notas e avisos": "Notas",
  "Portal público": "Portal",
  "Minhas propostas": "Propostas",
  Configurações: "Ajustes",
  "Manutenção × FIPE": "FIPE",
  "Análise da frota": "Análise",
};
export type ItemLateral = { href: string; rotulo: string; icone?: NomeIcone; exato?: boolean; selo?: number; selos?: "alerta"; filhos?: FilhoLateral[] };

function partesDoHref(href: string): { caminho: string; query: URLSearchParams } {
  const [caminho, q = ""] = href.split("?");
  return { caminho, query: new URLSearchParams(q) };
}
/** Qual sub-item está ativo: o caminho bate e cada chave de filtro usada pelos irmãos tem o valor daquele sub-item (ou está ausente, para "Todas"). */
function filhoAtivo(filhos: FilhoLateral[], pathname: string, params: URLSearchParams): string | null {
  const chaves = new Set(filhos.flatMap((f) => [...partesDoHref(f.href).query.keys()]));
  for (const f of filhos) {
    const { caminho, query } = partesDoHref(f.href);
    if (pathname !== caminho) continue;
    if ([...chaves].every((k) => (params.get(k) ?? null) === (query.get(k) ?? null))) return f.href;
  }
  return null;
}
export type GrupoLateral = { titulo: string; itens: ItemLateral[] };
export type AtalhoExterno = { href: string; rotulo: string; dica?: string };

/**
 * Barra lateral dos módulos (a partir de `lg`; abaixo disso vale a faixa de abas `NavModulo`). É só navegação: os mesmos itens e
 * rotas da faixa, agrupados. Item ativo = pílula na cor do módulo. Recolhível: o botão do topo (ou a tecla "[") alterna entre a barra
 * com nomes (13 rem) e uma faixa só de ícones com o nome curto embaixo (5,75 rem), com a escolha lembrada por navegador e por módulo (cookie). Recolhida, cada
 * ícone tem dica com o nome e o selo vira um ponto. Visual "liquid glass" (classes `lg-*` em globals.css): a barra flutua em vidro, o item sob o
 * mouse ganha uma lente (distorção do fundo) e itens com `filhos` abrem uma árvore de sub-itens. `atalhoExterno` (opcional) é um link tracejado no pé da barra.
 */
export function BarraLateral({
  modulo,
  grupos,
  rotuloAria,
  tour,
  recolhidaInicial = false,
  atalhoExterno,
}: {
  modulo: ModuloComBarra;
  grupos: GrupoLateral[];
  rotuloAria: string;
  tour?: string;
  recolhidaInicial?: boolean;
  atalhoExterno?: AtalhoExterno;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [abertos, setAbertos] = React.useState<Record<string, boolean>>({});
  const [recolhida, setRecolhida] = React.useState(recolhidaInicial);
  const [, iniciar] = React.useTransition();

  const alternar = React.useCallback(() => {
    const nova = !recolhida;
    setRecolhida(nova);
    try { localStorage.setItem(`barra-escolha-${modulo}`, "1"); } catch {}
    iniciar(() => {
      void definirBarraRecolhida(modulo, nova);
    });
  }, [recolhida, modulo]);

  // Janela estreita (< 1500 px, ex.: notebook ou TV com zoom): a barra nasce recolhida para dar a largura à lista,
  // a menos que a pessoa já tenha escolhido (botão ou tecla "[") neste navegador.
  React.useEffect(() => {
    try {
      if (!localStorage.getItem(`barra-escolha-${modulo}`) && window.innerWidth < 1500) requestAnimationFrame(() => setRecolhida(true));
    } catch {}
  }, [modulo]);

  React.useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      const alvo = ev.target as HTMLElement | null;
      if (ev.key !== "[" || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (alvo && (alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName))) return;
      alternar();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [alternar]);

  return (
    <aside className={cn("emd-lateral hidden shrink-0 transition-[width] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:block print:hidden", recolhida ? "w-[5.75rem]" : "w-60")}>
      <nav
        aria-label={rotuloAria}
        data-tour={tour}
        className="lg-nav sticky top-4 max-h-[calc(100dvh-2rem)] rounded-[1.5rem]"
      >
        <div className="lg-fundo" aria-hidden />
        <div className={cn("lg-conteudo flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto overflow-x-hidden rounded-[inherit] p-2", recolhida ? "gap-1" : "gap-2")}>
          <button
            type="button"
            onClick={alternar}
            aria-expanded={!recolhida}
            aria-label={recolhida ? "Expandir a barra lateral" : "Recolher a barra lateral"}
            title={recolhida ? "Expandir menu ( [ )" : "Recolher menu ( [ )"}
            className={cn("lg-item flex min-h-10 items-center gap-2.5 rounded-[0.875rem] px-3 text-xs font-medium text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--modulo-tinta)]", recolhida && "min-h-8 justify-center px-0")}
          >
            {recolhida ? <PanelLeftOpen className="h-[1.125rem] w-[1.125rem]" aria-hidden /> : <PanelLeftClose className="h-[1.125rem] w-[1.125rem]" aria-hidden />}
            {!recolhida && <span>Recolher menu</span>}
          </button>
          {grupos.map((g) => {
            if (g.itens.length === 0) return null;
            return (
              <div key={g.titulo} className={cn("lg-grupo", recolhida ? "pt-1" : "pt-2")}>
                {!recolhida && <p className="px-3 pb-1 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-slate-500">{g.titulo}</p>}
                <ul className="flex flex-col gap-0.5">
                  {g.itens.map((item) => {
                    const Icone = (item.icone && ICONES[item.icone]) || LayoutGrid;
                    const casaCaminho = item.exato ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    const filhos = item.filhos?.length ? item.filhos : null;
                    const filhoAtual = filhos && casaCaminho ? filhoAtivo(filhos, pathname, params) : null;
                    // Com sub-itens, o destaque forte vai para o sub-item; o pai fica só "dentro".
                    const ativo = casaCaminho && !filhoAtual;
                    const dentro = casaCaminho && !!filhoAtual;
                    const aberto = !!filhos && !recolhida && (abertos[item.href] ?? casaCaminho);
                    return (
                      <li key={item.href}>
                        <div className="flex items-stretch gap-0.5">
                          <Link
                            href={item.href}
                            aria-current={ativo ? "page" : undefined}
                            data-dentro={dentro || undefined}
                            aria-label={recolhida ? `${CURTO[item.rotulo] ? `${CURTO[item.rotulo]}: ` : ""}${item.rotulo}${item.selo ? `, ${qtd(item.selo, "pendente")}` : ""}` : undefined}
                            title={recolhida ? item.rotulo : undefined}
                            className={cn(
                              "lg-item relative flex min-w-0 flex-1 items-center gap-2.5 rounded-[0.875rem] text-sm outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--modulo-tinta)]",
                              recolhida ? "min-h-9 flex-col justify-center gap-0.5 px-0 py-1" : "min-h-10 px-3",
                              ativo || dentro ? "font-semibold" : "font-medium text-slate-700"
                            )}
                          >
                            <Icone className="h-[1.125rem] w-[1.125rem] shrink-0" strokeWidth={1.75} aria-hidden />
                            {recolhida ? (
                              <span className="max-w-full break-words text-center text-[0.6875rem] leading-none">{CURTO[item.rotulo] ?? item.rotulo}</span>
                            ) : (
                              <span className="min-w-0 flex-1 break-words py-1 leading-tight">{item.rotulo}</span>
                            )}
                            <MarcaPendente />
                            {!!item.selo &&
                              (recolhida ? (
                                <span className={cn("absolute right-4 top-1 h-2 w-2 rounded-full ring-2 ring-white/80", item.selos === "alerta" ? "bg-red-600" : "bg-[color:var(--modulo-texto)]")} aria-hidden />
                              ) : (
                                <span className={cn("rounded-full px-1.5 py-px text-[0.75rem] font-semibold tabular-nums text-white", item.selos === "alerta" ? "bg-red-600" : "bg-[color:var(--modulo-texto)]")}>
                                  {item.selo}
                                  <span className="sr-only"> pendentes</span>
                                </span>
                              ))}
                          </Link>
                          {filhos && !recolhida && (
                            <button
                              type="button"
                              onClick={() => setAbertos((a) => ({ ...a, [item.href]: !aberto }))}
                              aria-expanded={aberto}
                              aria-label={`${aberto ? "Recolher" : "Mostrar"} ${item.rotulo}: ${filhos.map((f) => f.rotulo).join(", ")}`}
                              className="lg-item grid w-8 shrink-0 place-items-center rounded-[0.875rem] text-slate-500 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--modulo-tinta)]"
                            >
                              <ChevronDown className={cn("h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]", aberto && "rotate-180")} aria-hidden />
                            </button>
                          )}
                        </div>
                        {filhos && (
                          <div className="lg-arvore" data-aberto={aberto || undefined}>
                            <ul className="lg-arvore-lista">
                              {filhos.map((f) => {
                                const atual = filhoAtual === f.href;
                                return (
                                  <li key={f.href} className="lg-ramo">
                                    <Link
                                      href={f.href}
                                      aria-current={atual ? "page" : undefined}
                                      tabIndex={aberto ? undefined : -1}
                                      className={cn("lg-item flex min-h-9 items-center rounded-[0.75rem] px-3 text-[0.8125rem] outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--modulo-tinta)]", atual ? "font-semibold" : "font-medium text-slate-600")}
                                    >
                                      <span className="min-w-0 flex-1 break-words py-0.5 leading-tight">{f.rotulo}</span>
                                      <MarcaPendente />
                                    </Link>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {atalhoExterno && (
            <a
              href={atalhoExterno.href}
              target="_blank"
              rel="noopener"
              title={recolhida ? (atalhoExterno.dica ?? atalhoExterno.rotulo) : undefined}
              aria-label={recolhida ? `${atalhoExterno.dica ?? atalhoExterno.rotulo} (abre em outra aba)` : undefined}
              className={cn("lg-item mt-0.5 flex items-center gap-2 rounded-[0.875rem] border border-dashed border-slate-300/80 py-2 text-xs text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--modulo-tinta)]", recolhida ? "justify-center px-0" : "mx-0.5 px-3")}
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {!recolhida && (
                <>
                  {atalhoExterno.rotulo}
                  <span className="sr-only">(abre em outra aba)</span>
                </>
              )}
            </a>
          )}
        </div>
      </nav>
    </aside>
  );
}
