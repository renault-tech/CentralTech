import "server-only";

import { beneficiariosAusentes } from "@/lib/emendas/ciclo/montagem";
import { normalizarNome, type LinhaRemessa } from "@/lib/emendas/ciclo/pre-avaliacao";
import { listarBeneficiarios } from "@/lib/emendas/dados";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

/**
 * Cadastra os beneficiários que a planilha cita e que ainda não existem, ANTES de `emendas.importar`: aquela rotina do banco cria
 * entidade sem CNPJ, e a regra do cadastro (CNPJ obrigatório para entidade) faria a importação inteira falhar.
 */
export async function garantirBeneficiarios(linhas: LinhaRemessa[]): Promise<{ erro: string | null; criados: number; nome: (n: string) => string }> {
  const cadastro = await listarBeneficiarios();
  // O banco compara o nome letra a letra: devolve o nome COMO ESTÁ no cadastro ("Associacao X" da planilha → "Associação X").
  const oficial = new Map(cadastro.map((b) => [normalizarNome(b.nome), b.nome]));
  const nome = (n: string) => oficial.get(normalizarNome(n)) ?? n;
  const { novos, semCnpj, peloCnpj } = beneficiariosAusentes(linhas, cadastro.map((b) => ({ nome: b.nome, cnpj: b.cnpj, categoria: b.categoria })));
  for (const m of peloCnpj) oficial.set(normalizarNome(m.nome), m.noCadastro);
  if (semCnpj.length) {
    const lista = semCnpj.slice(0, 6).map((s) => `${s.nome} (emenda ${s.numeros.slice(0, 4).join(", ")})`).join("; ");
    return { erro: `Falta o CNPJ de ${semCnpj.length === 1 ? "uma entidade" : `${semCnpj.length} entidades`}: ${lista}${semCnpj.length > 6 ? "; e outras" : ""}. Cadastre em Configurações, Beneficiários, e tente de novo.`, criados: 0, nome };
  }
  if (!novos.length) return { erro: null, criados: 0, nome };
  const db = await criarClienteEmendas();
  const { error } = await db.from("beneficiarios").insert(novos);
  if (error) {
    console.error("[garantirBeneficiarios]", error);
    return { erro: "Não foi possível cadastrar os beneficiários novos da planilha.", criados: 0, nome };
  }
  for (const n of novos) oficial.set(normalizarNome(n.nome), n.nome);
  return { erro: null, criados: novos.length, nome };
}
