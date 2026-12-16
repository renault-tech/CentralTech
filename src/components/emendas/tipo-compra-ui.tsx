"use client";

import { COR_BARRA_COMPRA, COR_GRUPO_COMPRA, agruparPorGrupo, opcoesDeCompra, resumoPorCompra, tipoDaChave, type TipoCompra } from "@/lib/emendas/tipos-compra";
import { CaixaInfo, CaixaTitulo } from "@/components/modulo/caixa-info";
import { brl } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import { AlertTriangle } from "lucide-react";

/** Lista suspensa do tipo de compra, agrupada (Licitação · Contratação direta · A confirmar · Outro). */
export function SeletorTipoCompra({
  valor,
  aoMudar,
  catalogo,
  className,
  desativado,
  ariaLabel = "Tipo de compra",
}: {
  valor: string;
  aoMudar: (chave: string) => void;
  catalogo: TipoCompra[];
  className?: string;
  desativado?: boolean;
  ariaLabel?: string;
}) {
  const grupos = agruparPorGrupo(opcoesDeCompra(catalogo, valor));
  return (
    <select className={className} value={valor} onChange={(e) => aoMudar(e.target.value)} disabled={desativado} aria-label={ariaLabel}>
      <option value="">Escolha…</option>
      {grupos.map((g) => (
        <optgroup key={g.grupo} label={g.nome}>
          {g.tipos.map((t) => (
            <option key={t.chave} value={t.chave}>{t.nome}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

/** Chip do tipo de compra (sem tipo = "Informar", vermelho). Cabe sob o número do documento, sem coluna própria. */
export function ChipTipoCompra({ chave, catalogo }: { chave: string | null; catalogo: TipoCompra[] }) {
  const t = tipoDaChave(chave, catalogo);
  const grupo = t?.grupo ?? "sem";
  const precisaAtencao = !t || t.grupo === "pendente";
  return (
    <span
      className={cn("inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold leading-tight", COR_GRUPO_COMPRA[grupo])}
      title={!t ? "Tipo de compra não informado" : precisaAtencao ? `${t.nome}: o IPM não informa o fundamento. Troque pelo tipo certo no lápis do empenho.` : t.fundamento ? `${t.nome} — ${t.fundamento}` : t.nome}
    >
      {precisaAtencao && <AlertTriangle className="mr-1 h-3 w-3 shrink-0" aria-hidden />}
      <span className="truncate">{!t ? "Pendente: informar o tipo de compra" : precisaAtencao ? "Pendente: confirmar o fundamento" : t.nome}</span>
    </span>
  );
}

/** Barra "Empenhado por tipo de compra" (execução direta). Quebra a legenda em linhas: cabe em painel estreito. */
export function BarraPorCompra({
  movimentos,
  catalogo,
}: {
  movimentos: { tipo: string; numero?: string | null; valor: number | string; tipo_compra?: string | null }[];
  catalogo: TipoCompra[];
}) {
  const fatias = resumoPorCompra(movimentos, catalogo);
  if (fatias.length === 0) return null;
  return (
    <div className="rounded-[0.75rem] border border-slate-200 bg-white p-3">
      <p className="text-[0.8125rem] font-semibold text-cataguases-marinho">Empenhado por tipo de compra</p>
      <div className="mt-2 flex h-3 w-full overflow-hidden rounded-md bg-slate-100" role="img" aria-label={fatias.map((f) => `${f.nome}: ${f.percentual}%`).join("; ")}>
        {fatias.map((f) => (
          <CaixaInfo
            key={f.grupo}
            as="span"
            style={{ width: `${f.percentual}%`, backgroundColor: COR_BARRA_COMPRA[f.grupo] }}
            className="block h-full"
            conteudo={
              <CaixaTitulo rotulo={f.nome} valor={brl(f.valor)} lado={`${f.percentual.toLocaleString("pt-BR")}%`} ladoApoio="do empenhado" corLado={COR_BARRA_COMPRA[f.grupo]} />
            }
          >
            <span className="sr-only">{f.nome}</span>
          </CaixaInfo>
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {fatias.map((f) => (
          <li key={f.grupo} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: COR_BARRA_COMPRA[f.grupo] }} aria-hidden />
            <span>
              {f.nome} <strong className="tabular-nums text-slate-800">{brl(f.valor)}</strong> <span className="tabular-nums text-slate-500">({f.percentual.toLocaleString("pt-BR")}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
