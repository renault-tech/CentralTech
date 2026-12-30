import { TituloTela } from "@/components/modulo/titulo-tela";
import { CartaoAgrupado, LegendaSituacoes } from "@/components/emendas/cartao-agrupado";
import { Vazio } from "@/components/emendas/ui";
import { TopoDaArea } from "@/components/emendas/topo-da-area";
import { MenuExportar } from "@/components/emendas/menu-exportar";
import { listarEmendasEmCache, listarVereadores, obterAlcance, obterCatalogoEtapas, resolverExercicio } from "@/lib/emendas/dados";
import { classesDoGrupo } from "@/lib/emendas/painel-lista";
import { brl, cumpreSaude, numeroVereador, pct, porVereador } from "@/lib/emendas/regras";

export const dynamic = "force-dynamic";

export default async function PaginaVereadores({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const { exercicio } = await resolverExercicio(ano);
  if (!exercicio) return <Vazio>Nenhum exercício cadastrado ainda.</Vazio>;

  const [emendas, vereadores, catalogo, alcance] = await Promise.all([listarEmendasEmCache(exercicio.ano), listarVereadores(), obterCatalogoEtapas(), obterAlcance()]);
  const ativas = emendas.filter((e) => e.situacao !== "cancelada");
  const linhas = porVereador(
    ativas,
    vereadores.filter((v) => (alcance.tudo && v.ativo) || emendas.some((e) => e.vereador_id === v.id)),
    catalogo
  );

  return (
    <div className="flex flex-col gap-2.5">
      <TituloTela
        titulo="Vereadores"
        subtitulo={!alcance.tudo ? `Exercício ${exercicio.ano} · só as emendas das secretarias que você acompanha (${alcance.nomes.join(", ")}). Cota e mínimo da Saúde são da indicação inteira do vereador e não aparecem aqui.` : `Exercício ${exercicio.ano} · cota de ${brl(exercicio.cota_por_vereador)} por vereador · mínimo de ${exercicio.percentual_saude_min}% na Saúde`}
      />
      <TopoDaArea>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <LegendaSituacoes />
          {alcance.tudo && <span className="ml-auto">
          <MenuExportar
            opcoes={[
              { rotulo: "PDF para apresentação", detalhe: "Só os gráficos e indicadores, para projetar ou mostrar", href: `/emendas/vereadores/exportar?ano=${exercicio.ano}&formato=pdf&tabela=0` },
              { rotulo: "PDF completo", detalhe: "Gráficos, indicadores e tabela comparativa", href: `/emendas/vereadores/exportar?ano=${exercicio.ano}&formato=pdf` },
              { rotulo: "Excel (.xlsx)", detalhe: "Tabela comparativa para trabalhar", href: `/emendas/vereadores/exportar?ano=${exercicio.ano}&formato=xlsx` },
            ]}
          />
          </span>}
        </div>
      </TopoDaArea>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {linhas.map((l) => {
          const ok = cumpreSaude(l.saude, exercicio.cota_por_vereador, exercicio.percentual_saude_min);
          const dele = ativas.filter((e) => e.vereador_id === l.vereadorId);
          return (
            <CartaoAgrupado
              key={l.vereadorId}
              d={{
                chave: l.vereadorId,
                href: `/emendas/vereadores/${l.vereadorId}?ano=${exercicio.ano}`,
                sobretitulo: `nº ${numeroVereador(l.numero)}`,
                titulo: l.nome,
                selo: alcance.tudo ? { texto: `Saúde ${pct(l.saude / exercicio.cota_por_vereador, 0)}`, tom: ok ? "ok" : "alerta" } : undefined,
                base: l.base,
                quantidade: l.quantidade,
                classes: classesDoGrupo(dele),
                rodapeExtra: l.base.impedidas ? `${l.base.impedidas} impedida${l.base.impedidas > 1 ? "s" : ""}` : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
