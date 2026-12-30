import { notFound } from "next/navigation";

import { FichaGrupo, type Medidor } from "@/components/emendas/ficha-grupo";
import { COR_DINHEIRO } from "@/lib/emendas/cores-financeiras";
import { listarEmendasEmCache, listarSecretarias, obterCatalogoEtapas, resolverExercicio } from "@/lib/emendas/dados";
import { baseDeExecucao } from "@/lib/emendas/estado-financeiro";
import { brl, pct } from "@/lib/emendas/regras";
import { qtd } from "@/lib/plural";

export const dynamic = "force-dynamic";

export default async function PaginaSecretaria({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ano?: string }> }) {
  const [{ id }, { ano }] = await Promise.all([params, searchParams]);
  const { exercicio } = await resolverExercicio(ano);
  if (!exercicio) notFound();
  const [todas, catalogo, secretarias] = await Promise.all([listarEmendasEmCache(exercicio.ano), obterCatalogoEtapas(), listarSecretarias()]);
  const secretaria = secretarias.find((s) => s.id === id);
  if (!secretaria) notFound();

  const dela = todas.filter((e) => e.secretaria_id === id).sort((a, b) => a.numero - b.numero);
  const validas = dela.filter((e) => e.situacao !== "cancelada");
  const total = validas.reduce((t, e) => t + e.valor, 0);
  const b = baseDeExecucao(validas);
  const saude = validas.filter((e) => e.saude).reduce((t, e) => t + e.valor, 0);

  const porVereador = new Map<string, { nome: string; total: number }>();
  for (const e of validas) {
    const atual = porVereador.get(e.vereador_id) ?? { nome: e.vereador_nome, total: 0 };
    atual.total += e.valor;
    porVereador.set(e.vereador_id, atual);
  }

  const medidores: Medidor[] = [
    { rotulo: "A executar", valor: brl(b.valor), w: total ? b.valor / total : 0, cor: COR_DINHEIRO.indicado, apoio: `${b.impedidas ? `indicado ${brl(total)} menos ${qtd(b.impedidas, "impedida")}` : qtd(validas.length, "emenda")}${saude > 0 ? ` · ${brl(saude)} em Saúde` : ""}` },
    { rotulo: "Empenhado", valor: pct(b.pctEmpenhado), de: brl(b.empenhado), w: b.pctEmpenhado, cor: COR_DINHEIRO.empenhado, apoio: "do valor a executar" },
    { rotulo: "Pago", valor: pct(b.pctPago), de: brl(b.pago), w: b.pctPago, cor: COR_DINHEIRO.pago, apoio: `${validas.filter((e) => e.pago > 0).length} de ${qtd(validas.length, "emenda")} com pagamento` },
    { rotulo: "Falta empenhar", valor: pct(b.valor ? b.faltaEmpenhar / b.valor : 0), de: brl(b.faltaEmpenhar), w: b.valor ? b.faltaEmpenhar / b.valor : 0, cor: COR_DINHEIRO.semEmpenhar, apoio: "sem contar as impedidas" },
  ];

  return (
    <FichaGrupo
      titulo={secretaria.nome}
      voltar={{ href: `/emendas/secretarias?ano=${exercicio.ano}`, rotulo: "Todas as secretarias" }}
      resumo={`${qtd(dela.length, "emenda")} em ${exercicio.ano} · ${brl(total)} indicados`}
      ano={exercicio.ano}
      filtro={`s=${id}`}
      medidores={medidores}
      divisao={{ titulo: "Quem indicou", itens: [...porVereador.entries()].map(([chave, v]) => ({ chave, ...v })).sort((x, y) => y.total - x.total) }}
      emendas={dela}
      outraColuna={{ rotulo: "Vereador", valor: (e) => e.vereador_nome }}
      catalogo={catalogo}
      vazio={`Nenhuma emenda desta secretaria em ${exercicio.ano}, ou ela não está entre as que você acompanha.`}
    />
  );
}
