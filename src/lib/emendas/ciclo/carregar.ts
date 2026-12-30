import "server-only";

import { cruzar, type Cruzamento } from "@/lib/emendas/ciclo/cruzamento";
import { contextoDaPreAvaliacao, listarAvaliacoes, listarEntendimentosVigentes, listarNormas, listarRemessas, remessaVigente, type RemessaCompleta } from "@/lib/emendas/ciclo/dados";
import { basesPorRegra, montarLinhasPreparacao, type LinhaPreparacao } from "@/lib/emendas/ciclo/linhas";
import { conferirMontagem, type Conferencia } from "@/lib/emendas/ciclo/montagem";
import { avaliacoesARefazer, planilhasEmUso } from "@/lib/emendas/ciclo/planilha-em-uso";
import { preAvaliar, type PreAvaliacao } from "@/lib/emendas/ciclo/pre-avaliacao";
import { listarSecretarias } from "@/lib/emendas/dados";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Exercicio, RemessaRow } from "@/types/emendas";

export type Preparacao = {
  camara: RemessaCompleta;
  devolutiva: RemessaCompleta | null;
  pre: PreAvaliacao;
  cruzamento: Cruzamento;
  linhas: LinhaPreparacao[];
  conferencia: Conferencia;
  /** A Câmara já tinha mandado outra planilha neste exercício. */
  trocada: boolean;
  /** O que foi feito sobre a planilha trocada, não vale mais e ainda não foi refeito. */
  aRefazer: { devolutiva: RemessaRow | null; avaliacoes: number };
};

/** Planilhas do exercício já avaliadas e cruzadas, sob a RLS de quem pede. Nulo = ainda não há planilha da Câmara. */
export async function carregarPreparacao(ex: Exercicio): Promise<Preparacao | null> {
  const [camara, devolutiva] = await Promise.all([remessaVigente(ex.ano, "camara"), remessaVigente(ex.ano, "devolutiva")]);
  if (!camara) return null;
  const { devolutivaAnterior, trocada } = planilhasEmUso(await listarRemessas(ex.ano));
  const [ctx, avaliacoes, outras, entendimentos, normas, secretarias] = await Promise.all([contextoDaPreAvaliacao(ex), listarAvaliacoes(ex.ano, camara.id), trocada ? listarAvaliacoes(ex.ano, camara.id, true) : [], listarEntendimentosVigentes(ex.ano), listarNormas(ex.ano), listarSecretarias()]);
  const pre = preAvaliar(camara.linhas, ctx);
  const cruzamento = cruzar(camara.linhas, devolutiva?.linhas ?? null, avaliacoes);
  const anteriores = avaliacoesARefazer(avaliacoes, outras, new Set(camara.linhas.map((l) => l.numero)));
  const autores = [...new Set([...avaliacoes, ...anteriores].map((a) => a.autor))];
  const nomes: Record<string, string> = {};
  if (autores.length) {
    const hub = await criarClienteServidor();
    const { data } = await hub.from("usuarios").select("id,nome").in("id", autores);
    for (const u of data ?? []) nomes[u.id] = u.nome;
  }
  return { camara, devolutiva, pre, cruzamento, linhas: montarLinhasPreparacao({ pre, cruzamento, avaliacoes, anteriores, secretarias, entendimentos, bases: basesPorRegra(normas), nomes }), conferencia: conferirMontagem(cruzamento, ctx), trocada, aRefazer: { devolutiva: devolutivaAnterior, avaliacoes: anteriores.length } };
}
