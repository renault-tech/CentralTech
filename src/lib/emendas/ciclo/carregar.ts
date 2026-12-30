import "server-only";

import { cruzar, type Cruzamento } from "@/lib/emendas/ciclo/cruzamento";
import { contextoDaPreAvaliacao, listarAvaliacoes, listarEntendimentosVigentes, listarNormas, remessaVigente, type RemessaCompleta } from "@/lib/emendas/ciclo/dados";
import { basesPorRegra, montarLinhasPreparacao, type LinhaPreparacao } from "@/lib/emendas/ciclo/linhas";
import { conferirMontagem, type Conferencia } from "@/lib/emendas/ciclo/montagem";
import { preAvaliar, type PreAvaliacao } from "@/lib/emendas/ciclo/pre-avaliacao";
import { listarSecretarias } from "@/lib/emendas/dados";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Exercicio } from "@/types/emendas";

export type Preparacao = { camara: RemessaCompleta; devolutiva: RemessaCompleta | null; pre: PreAvaliacao; cruzamento: Cruzamento; linhas: LinhaPreparacao[]; conferencia: Conferencia };

/** Planilhas do exercício já avaliadas e cruzadas, sob a RLS de quem pede. Nulo = ainda não há planilha da Câmara. */
export async function carregarPreparacao(ex: Exercicio): Promise<Preparacao | null> {
  const [camara, devolutiva] = await Promise.all([remessaVigente(ex.ano, "camara"), remessaVigente(ex.ano, "devolutiva")]);
  if (!camara) return null;
  const [ctx, avaliacoes, entendimentos, normas, secretarias] = await Promise.all([contextoDaPreAvaliacao(ex), listarAvaliacoes(ex.ano), listarEntendimentosVigentes(ex.ano), listarNormas(ex.ano), listarSecretarias()]);
  const pre = preAvaliar(camara.linhas, ctx);
  const cruzamento = cruzar(camara.linhas, devolutiva?.linhas ?? null, avaliacoes);
  const autores = [...new Set(avaliacoes.map((a) => a.autor))];
  const nomes: Record<string, string> = {};
  if (autores.length) {
    const hub = await criarClienteServidor();
    const { data } = await hub.from("usuarios").select("id,nome").in("id", autores);
    for (const u of data ?? []) nomes[u.id] = u.nome;
  }
  return { camara, devolutiva, pre, cruzamento, linhas: montarLinhasPreparacao({ pre, cruzamento, avaliacoes, secretarias, entendimentos, bases: basesPorRegra(normas), nomes }), conferencia: conferirMontagem(cruzamento, ctx) };
}
