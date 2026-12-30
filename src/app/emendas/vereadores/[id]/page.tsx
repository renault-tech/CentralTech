import { notFound } from "next/navigation";

import { FichaGrupo, type Medidor } from "@/components/emendas/ficha-grupo";
import { COR_DINHEIRO } from "@/lib/emendas/cores-financeiras";
import { listarEmendasEmCache, listarVereadores, obterAlcance, obterCatalogoEtapas, resolverExercicio } from "@/lib/emendas/dados";
import { baseDeExecucao } from "@/lib/emendas/estado-financeiro";
import { brl, cumpreSaude, numeroVereador, pct, porSecretaria } from "@/lib/emendas/regras";
import { qtd } from "@/lib/plural";

export const dynamic = "force-dynamic";

export default async function PaginaVereador({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ano?: string }> }) {
  const [{ id }, { ano }] = await Promise.all([params, searchParams]);
  const { exercicio } = await resolverExercicio(ano);
  if (!exercicio) notFound();
  const [emendas, vereadores, catalogo, alcance] = await Promise.all([listarEmendasEmCache(exercicio.ano), listarVereadores(), obterCatalogoEtapas(), obterAlcance()]);
  const vereador = vereadores.find((v) => v.id === id);
  if (!vereador) notFound();

  const dele = emendas.filter((e) => e.vereador_id === id).sort((a, b) => a.numero_vereador - b.numero_vereador);
  const validas = dele.filter((e) => e.situacao !== "cancelada");
  const cota = exercicio.cota_por_vereador;
  const minimo = exercicio.percentual_saude_min;
  const total = validas.reduce((t, e) => t + e.valor, 0);
  const saude = validas.filter((e) => e.saude).reduce((t, e) => t + e.valor, 0);
  const b = baseDeExecucao(validas);
  const okSaude = cumpreSaude(saude, cota, minimo);

  // Cota e mínimo da Saúde são da indicação inteira: quem só vê algumas secretarias não recebe um percentual errado.
  const daIndicacao: Medidor[] = !alcance.tudo
    ? []
    : [
        { rotulo: "Cota utilizada", valor: pct(total / cota), de: brl(total), w: total / cota, cor: COR_DINHEIRO.indicado, apoio: total >= cota - 0.01 ? "cota totalmente indicada" : `saldo de ${brl(cota - total)} sem indicação` },
        { rotulo: `Saúde (mínimo ${minimo}%)`, valor: pct(saude / cota), de: brl(saude), w: saude / cota, cor: okSaude ? "#16A34A" : "#D97706", apoio: okSaude ? "mínimo atendido" : `faltam ${brl(cota * (minimo / 100) - saude)}`, marca: minimo / 100 },
      ];
  const medidores: Medidor[] = [
    ...daIndicacao,
    { rotulo: "A executar", valor: brl(b.valor), w: total ? b.valor / total : 0, cor: COR_DINHEIRO.indicado, apoio: b.impedidas ? `indicado menos ${brl(b.impedido)} de ${qtd(b.impedidas, "impedida")}` : "todo o valor indicado" },
    { rotulo: "Empenhado", valor: pct(b.pctEmpenhado), de: brl(b.empenhado), w: b.pctEmpenhado, cor: COR_DINHEIRO.empenhado, apoio: "do valor a executar" },
    { rotulo: "Pago", valor: pct(b.pctPago), de: brl(b.pago), w: b.pctPago, cor: COR_DINHEIRO.pago, apoio: `${validas.filter((e) => e.pago > 0).length} de ${qtd(validas.length, "emenda")} com pagamento` },
  ];

  return (
    <FichaGrupo
      titulo={vereador.nome}
      selo={`nº ${numeroVereador(vereador.numero)}`}
      voltar={{ href: `/emendas/vereadores?ano=${exercicio.ano}`, rotulo: "Todos os vereadores" }}
      resumo={`${qtd(dele.length, "emenda")} em ${exercicio.ano}${alcance.tudo ? ` · cota de ${brl(cota)}` : ` · só ${alcance.nomes.join(", ")}`}`}
      ano={exercicio.ano}
      filtro={`v=${id}`}
      medidores={medidores}
      divisao={{ titulo: alcance.tudo ? "Para onde vai a cota" : "Por secretaria", itens: porSecretaria(validas).map((d) => ({ chave: d.secretariaId, nome: d.nome, total: d.total })) }}
      emendas={dele}
      outraColuna={{ rotulo: "Secretaria", valor: (e) => e.secretaria_nome }}
      catalogo={catalogo}
      vazio={alcance.tudo ? `Nenhuma emenda deste vereador em ${exercicio.ano}.` : "Nenhuma emenda deste vereador nas secretarias que você acompanha."}
    />
  );
}
