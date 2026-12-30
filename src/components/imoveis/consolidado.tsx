import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import Link from "next/link";

import { FormularioConta, type OpcaoUnidade } from "@/components/imoveis/formulario-conta";
import { MenuExportarImoveis } from "@/components/imoveis/menu-exportar-imoveis";
import { GraficoMeses } from "@/components/modulo/painel-abertura-ui";
import { Cartao, SeloGravidade, TituloPagina, Vazio } from "@/components/imoveis/ui";
import { FormularioFiltros } from "@/components/modulo/formulario-filtros";
import { CLASSE_BOTAO_SECUNDARIO } from "@/components/modulo/ui";
import { carregarTudo } from "@/lib/imoveis/carregar";
import { linhasConsolidadas } from "@/lib/imoveis/consolidado";
import { obterContextoImoveis } from "@/lib/imoveis/dados";
import { brl, referenciaDe, rotuloMes, ROTULO_TIPO, UNIDADE_DE_MEDIDA, ultimosMeses } from "@/lib/imoveis/regras";
import { ESTILO_CAMPO_PADRAO } from "@/lib/utils";
import type { TipoUnidade } from "@/types/imoveis";
import { Valor } from "@/components/modulo/valor-exato";
import { qtd } from "@/lib/plural";

type Busca = Record<string, string | string[] | undefined>;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Área consolidada de água ou luz: todas as contas da Prefeitura (cada uma também aparece dentro do imóvel). */
export async function ConsolidadoContas({ tipo, searchParams }: { tipo: TipoUnidade; searchParams: Busca }) {
  const t = await carregarTudo();
  const ctx = await obterContextoImoveis();
  const gestor = ctx.situacao === "ok" && ctx.gestor;
  const un = UNIDADE_DE_MEDIDA[tipo];
  const nome = ROTULO_TIPO[tipo];
  const cor = tipo === "agua" ? "#2B7BC0" : "#D98E04";

  const mesAtual = referenciaDe(t.hoje);
  const mesesComDado = [...new Set(t.contas.filter((c) => t.unidades.find((u) => u.id === c.unidade_id)?.tipo === tipo).map((c) => c.referencia))].sort().reverse();
  const refPadrao = mesesComDado.find((r) => r <= mesAtual) ?? mesAtual;
  const pedido = um(searchParams.mes);
  const referencia = mesesComDado.includes(pedido) ? pedido : refPadrao;
  const sec = um(searchParams.sec) || null;
  const soAnomalia = um(searchParams.anomalia) === "1";

  const todas = linhasConsolidadas(tipo, referencia, t.imoveis, t.unidades, t.contas, t.par);
  const linhas = todas
    .filter((l) => (!sec || l.imovel.secretaria_id === sec) && (!soAnomalia || l.anomalias.length > 0))
    .sort((a, b) => (b.conta?.valor ?? 0) - (a.conta?.valor ?? 0));
  const nomeSec = new Map(t.secretarias.map((s) => [s.id, s.nome]));

  const doMes = linhas.filter((l) => l.conta);
  const totalValor = doMes.reduce((a, l) => a + (l.conta?.valor ?? 0), 0);
  const totalConsumo = doMes.reduce((a, l) => a + (l.conta?.consumo ?? 0), 0);
  const meses = ultimosMeses(referencia, 12);
  const idsVisiveis = new Set(linhas.map((l) => l.unidade.id));
  const porMes = meses.map((m) => t.contas.filter((c) => c.referencia === m && idsVisiveis.has(c.unidade_id)).reduce((a, c) => a + c.valor, 0));
  const totalAno = porMes.reduce((a, v) => a + v, 0);
  const comAnomalia = todas.filter((l) => l.anomalias.length > 0).length;
  const semConta = linhas.filter((l) => !l.conta && l.unidade.ativa && l.imovel.situacao === "ativo").length;

  const opcoes: OpcaoUnidade[] = t.unidades
    .filter((u) => u.tipo === tipo)
    .map((u) => ({
      id: u.id,
      tipo,
      rotulo: `${t.imoveis.find((i) => i.id === u.imovel_id)?.nome ?? "—"} · ${u.numero}`,
      historico: t.contas.filter((c) => c.unidade_id === u.id).map((c) => ({ referencia: c.referencia, consumo: c.consumo, valor: c.valor })),
    }));

  // As planilhas da Energisa e da COPASA só trazem o valor: sem consumo lançado, a coluna e o número somem em vez de mostrar traço.
  const comConsumo = linhas.some((l) => l.conta?.consumo != null);

  return (
    <>
      <TituloPagina
        titulo={`${nome}: consolidado`}
      />

      {/* Lançar e exportar na mesma linha; aberto, o formulário ocupa a largura toda, embaixo dos botões. */}
      <div className="mb-3 flex flex-wrap items-start justify-end gap-2">
      {gestor && opcoes.length > 0 && (
        <details className="min-w-0 flex-1 basis-56 rounded-xl border border-slate-200 bg-white open:order-last open:basis-full">
          <summary className="cursor-pointer select-none px-4 py-2 text-sm font-semibold text-[color:var(--modulo-tinta)] sm:px-5">Lançar conta de {nome.toLowerCase()}</summary>
          <div className="border-t border-slate-100 p-4 sm:p-5">
            <FormularioConta conta={null} unidades={opcoes} par={t.par} mesPadrao={refPadrao} />
          </div>
        </details>
      )}
        <MenuExportarImoveis relatorios={[{ r: "contas", rotulo: "Contas de água e luz" }]} />
        {gestor && <Link href="/imoveis/importar" className={CLASSE_BOTAO_SECUNDARIO}>Importar contas</Link>}
      </div>

      <div className="mb-3 grid grid-cols-2 divide-x divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:divide-y-0">
        {[
          [`Valor de ${rotuloMes(referencia)}`, brl(totalValor), qtd(doMes.length, "conta lançada", "contas lançadas")],
          ...(comConsumo ? [["Consumo do mês", `${Math.round(totalConsumo).toLocaleString("pt-BR")} ${un}`, ""]] : []),
          ["Contas em 12 meses", <Valor key="v" v={totalAno} />, "na seleção"],
          ["Contas com anomalia", String(comAnomalia), semConta ? `${semConta} sem conta no mês` : "todas lançadas"],
        ].map(([r, v, d]) => (
          <div key={String(r)} className="min-w-0 px-4 py-2">
            <p className="truncate text-xs font-medium text-slate-600">{r}</p>
            <p className="mt-0.5 truncate text-lg font-semibold leading-tight tabular-nums text-cataguases-marinho">{v}</p>
            <p className="truncate text-xs text-slate-500">{d || "\u00A0"}</p>
          </div>
        ))}
      </div>

      <section aria-label="Valor mensal" className="mb-3 rounded-2xl border border-slate-200 bg-white px-4 py-2">
        <h2 className="flex items-baseline justify-between gap-3 text-[0.75rem] font-semibold uppercase tracking-[0.09em] text-slate-600">
          <span>Valor mensal · {nome}</span>
          <span className="font-medium normal-case tracking-normal"><Valor v={totalAno} /> em 12 meses</span>
        </h2>
        <div className="flex h-[11rem]">
          <GraficoMeses
            atual={meses[meses.length - 1]}
            series={[{ nome, cor }]}
            meses={meses.map((m, i) => ({ chave: m, rotulo: rotuloMes(m).slice(0, 3), rotuloCompleto: rotuloMes(m), valores: [porMes[i]] }))}
          />
        </div>
      </section>

      <Cartao semPadding titulo={`Contas de ${rotuloMes(referencia)} por imóvel`}>
        <FormularioFiltros className="flex flex-wrap items-end gap-3 border-b border-slate-100 px-4 py-2.5" limpar={{ href: `/imoveis/${tipo}`, className: CLASSE_BOTAO_SECUNDARIO, visivel: Boolean(sec || soAnomalia) }}>
          <div className="flex min-w-0 flex-1 basis-40 flex-col gap-1">
            <label htmlFor="f-sec" className="text-xs font-semibold text-slate-600">Secretaria</label>
            <select id="f-sec" name="sec" defaultValue={sec ?? ""} className={ESTILO_CAMPO_PADRAO}>
              <option value="">Todas</option>
              {t.secretarias.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div className="flex min-w-0 flex-1 basis-32 flex-col gap-1">
            <label htmlFor="f-mes" className="text-xs font-semibold text-slate-600">Mês</label>
            <select id="f-mes" name="mes" defaultValue={referencia} className={ESTILO_CAMPO_PADRAO}>
              {(mesesComDado.length ? mesesComDado : [referencia]).map((m) => <option key={m} value={m}>{rotuloMes(m)}</option>)}
            </select>
          </div>
          <label className="flex h-9 items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="anomalia" value="1" defaultChecked={soAnomalia} />
            Só com anomalia
          </label>
        </FormularioFiltros>
        {linhas.length === 0 ? (
          <Vazio>{t.unidades.some((u) => u.tipo === tipo) ? "Nenhuma conta com esses filtros." : `Nenhuma unidade de ${nome.toLowerCase()} cadastrada. Adicione a matrícula ou UC dentro de cada imóvel.`}</Vazio>
        ) : (
          <TabelaAdaptavel ate="larga" className="emd-rola max-h-[65dvh] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-600 shadow-[0_1px_0_rgb(226_232_240)]">
                <tr>{["Imóvel", "Secretaria", tipo === "agua" ? "Matrícula" : "UC", ...(comConsumo ? ["Consumo"] : []), "Valor", "vs. média", "Situação"].map((h) => <th key={h} scope="col" className="px-4 py-2.5 first:sm:pl-5">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {linhas.map((l) => (
                  <tr key={l.unidade.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 first:sm:pl-5"><Link href={`/imoveis/imoveis/${l.imovel.id}?aba=contas`} className="font-semibold text-cataguases-marinho hover:underline">{l.imovel.nome}</Link></td>
                    <td className="px-4 py-2">{nomeSec.get(l.imovel.secretaria_id) ?? "—"}</td>
                    <td className="px-4 py-2 font-mono text-xs">{l.unidade.numero}</td>
                    {comConsumo && <td className="px-4 py-2 tabular-nums">{l.conta?.consumo != null ? `${l.conta.consumo.toLocaleString("pt-BR")} ${un}` : "—"}</td>}
                    <td className="px-4 py-2 tabular-nums">{l.conta ? brl(l.conta.valor) : "—"}</td>
                    <td className={`px-4 py-2 tabular-nums ${l.anomalias.some((a) => a.tipo === "acima") ? "font-semibold text-red-700" : ""}`}>{l.variacao === null ? "—" : `${l.variacao >= 0 ? "+" : ""}${Math.round(l.variacao)}%`}</td>
                    <td className="px-4 py-2">
                      {l.anomalias.length ? <SeloGravidade nivel={l.anomalias.some((a) => a.nivel === "critico") ? "critico" : "atencao"} /> : l.conta ? <span className="text-green-800">Normal</span> : <span className="text-slate-500">{l.imovel.situacao === "entregue" ? "Entregue" : "Sem conta"}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TabelaAdaptavel>
        )}
      </Cartao>
    </>
  );
}
