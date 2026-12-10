import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export type CartaoConfiguracao = {
  href: string;
  titulo: string;
  descricao: string;
  Icone: LucideIcon;
  cor: string;
  /** Selo vermelho com a contagem de pendências (só aparece se > 0). */
  contagem?: number;
  /** Seção do índice (ex.: "Acesso", "Cadastros", "Regras"). Cartões sem grupo ficam numa seção só. */
  grupo?: string;
};

/**
 * Índice de Configurações: o MESMO em todos os módulos (Central, Emendas, Frotas, Imóveis; Compras e Requerimentos
 * têm cópia). Cartões compactos (ícone ao lado do texto) agrupados por seção, na ordem em que as seções aparecem.
 * A faixa de abas do layout continua para trocar de área sem voltar ao índice.
 */
export function IndiceConfiguracoes({ cartoes, colunas = 3 }: { cartoes: CartaoConfiguracao[]; colunas?: 2 | 3 }) {
  const grupos: { titulo: string | null; cartoes: CartaoConfiguracao[] }[] = [];
  for (const c of cartoes) {
    const titulo = c.grupo ?? null;
    const g = grupos.find((x) => x.titulo === titulo);
    if (g) g.cartoes.push(c);
    else grupos.push({ titulo, cartoes: [c] });
  }
  const grade = `grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${colunas === 3 ? "xl:grid-cols-3" : ""}`;
  return (
    <div className="flex flex-col gap-5">
      {grupos.map((g) => (
        <section key={g.titulo ?? "_"} aria-label={g.titulo ?? undefined}>
          {g.titulo && <h2 className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-slate-500">{g.titulo}</h2>}
          <div className={grade}>
            {g.cartoes.map((card) => (
              <Link
                key={card.href}
                href={card.href}
                className="group relative flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cataguases-azul focus-visible:ring-offset-2"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]" style={{ backgroundColor: `${card.cor}1F`, color: card.cor }}>
                  <card.Icone className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-[0.875rem] font-semibold text-cataguases-marinho">{card.titulo}</span>
                    {!!card.contagem && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cataguases-vermelho px-1.5 text-[0.6875rem] font-semibold text-white">
                        {card.contagem}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-[0.78125rem] leading-snug text-slate-500">{card.descricao}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
