import { TituloTela } from "@/components/modulo/titulo-tela";
import { TopoDaArea } from "@/components/emendas/topo-da-area";
import { MenuExportar } from "@/components/emendas/menu-exportar";
import { CartaoAgrupado, LegendaSituacoes } from "@/components/emendas/cartao-agrupado";
import { Vazio } from "@/components/emendas/ui";
import { listarEmendasEmCache, obterContextoEmendas, podeEditarSecretaria, resolverExercicio } from "@/lib/emendas/dados";
import { classesDoGrupo } from "@/lib/emendas/painel-lista";
import { porSecretaria } from "@/lib/emendas/regras";

export const dynamic = "force-dynamic";

export default async function PaginaSecretarias({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const [{ exercicio }, ctx] = await Promise.all([resolverExercicio(ano), obterContextoEmendas()]);
  if (!exercicio || ctx.situacao !== "ok") return <Vazio>Nenhum exercício cadastrado ainda.</Vazio>;

  const todas = await listarEmendasEmCache(exercicio.ano);
  const emendas = todas.filter((e) => e.situacao !== "cancelada");
  const linhas = porSecretaria(emendas);

  return (
    <div className="flex flex-col gap-2.5">
      <TituloTela
        titulo="Secretarias"
        subtitulo={`Exercício ${exercicio.ano}`}
      />
      <TopoDaArea>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <LegendaSituacoes />
          <span className="ml-auto">
          <MenuExportar
            opcoes={[
              { rotulo: "PDF para apresentação", detalhe: "Só os gráficos e indicadores, para projetar ou mostrar", href: `/emendas/secretarias/exportar?ano=${exercicio.ano}&formato=pdf&tabela=0` },
              { rotulo: "PDF completo", detalhe: "Gráficos, indicadores e tabela comparativa", href: `/emendas/secretarias/exportar?ano=${exercicio.ano}&formato=pdf` },
              { rotulo: "Excel (.xlsx)", detalhe: "Tabela comparativa para trabalhar", href: `/emendas/secretarias/exportar?ano=${exercicio.ano}&formato=xlsx` },
            ]}
          />
          </span>
        </div>
      </TopoDaArea>
      {linhas.length === 0 && <Vazio>Nenhuma emenda visível para você neste exercício.</Vazio>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {linhas.map((l) => {
          const daSec = emendas.filter((e) => e.secretaria_id === l.secretariaId);
          const impedidas = daSec.filter((e) => e.situacao === "impedida").length;
          const edita = podeEditarSecretaria(ctx, l.secretariaId);
          return (
            <CartaoAgrupado
              key={l.secretariaId}
              d={{
                chave: l.secretariaId,
                href: `/emendas/secretarias/${l.secretariaId}?ano=${exercicio.ano}`,
                titulo: l.nome,
                selo: { texto: edita ? "você edita" : "só leitura", tom: "neutro" },
                total: l.total,
                pago: l.pago,
                empenhado: daSec.reduce((t, e) => t + e.empenhado, 0),
                quantidade: l.quantidade,
                classes: classesDoGrupo(daSec),
                rodapeExtra: impedidas ? `${impedidas} impedida${impedidas > 1 ? "s" : ""}` : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
