import { CaixaInfo, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import type { Gravidade } from "@/lib/emendas/pendencias";
import { NOME_GRAVIDADE } from "@/lib/emendas/pendencias";
import type { TipoExecucao } from "@/types/emendas";

/** Marca discreta do tipo de execução: bolinha na cor do tipo + nome curto. */
export function TipoSelo({ tipo, texto = false }: { tipo: TipoExecucao; texto?: boolean }) {
  const t = TIPOS_EXECUCAO[tipo];
  if (texto) return <span className="font-semibold" style={{ color: t.cor }} title={t.nome}>{t.curto}</span>;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: `${t.cor}1F`, color: t.cor }}
      title={t.nome}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.cor }} aria-hidden />
      {t.curto}
    </span>
  );
}

const COR_GRAVIDADE: Record<Gravidade, string> = { alta: "#B91C1C", media: "#B45309", baixa: "#64748B" };

/** Contagem de pendências abertas, na cor da maior gravidade. Com `itens`, ao passar o mouse abre a caixa explicando cada uma. */
export function SeloPendencias({ quantidade, gravidade, itens }: { quantidade: number; gravidade: Gravidade | null; itens?: { titulo: string; gravidade: Gravidade; detalhe?: string }[] }) {
  if (!quantidade || !gravidade) return null;
  const selo = (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[0.75rem] font-medium tabular-nums"
      style={{ borderColor: COR_GRAVIDADE[gravidade], color: COR_GRAVIDADE[gravidade] }}
      title={itens?.length ? undefined : `${quantidade} pendência${quantidade === 1 ? "" : "s"} · maior gravidade: ${NOME_GRAVIDADE[gravidade]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: COR_GRAVIDADE[gravidade] }} aria-hidden />
      {quantidade} pendência{quantidade === 1 ? "" : "s"}
    </span>
  );
  if (!itens?.length) return selo;
  const resto = quantidade - itens.length;
  return (
    <CaixaInfo
      largura={340}
      conteudo={
        <div>
          <CaixaTitulo rotulo={`${quantidade} pendência${quantidade === 1 ? "" : "s"} em aberto`} />
          <ul className="mt-2 space-y-2.5">
            {itens.map((p, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ backgroundColor: COR_GRAVIDADE[p.gravidade] }} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[0.8125rem] font-semibold leading-snug text-slate-800">
                    {p.titulo} <span className="font-normal" style={{ color: COR_GRAVIDADE[p.gravidade] }}>· {NOME_GRAVIDADE[p.gravidade]}</span>
                  </p>
                  {p.detalhe && <p className="mt-0.5 text-[0.75rem] leading-snug text-slate-600">{p.detalhe}</p>}
                </div>
              </li>
            ))}
          </ul>
          {resto > 0 && <CaixaNota>e mais {resto} — abra a emenda e veja a aba Pendências.</CaixaNota>}
        </div>
      }
    >
      {selo}
    </CaixaInfo>
  );
}
