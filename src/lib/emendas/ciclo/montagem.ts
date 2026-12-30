import type { Cruzamento, LinhaCruzada } from "@/lib/emendas/ciclo/cruzamento";
import { categoriaDoDestino, cnpjsDoTexto, normalizarNome, type ContextoPre, type LinhaRemessa } from "@/lib/emendas/ciclo/pre-avaliacao";
import { tipoDaCategoria, type CategoriaBeneficiario } from "@/lib/emendas/categorias";

/**
 * Passagem da planilha para o cadastro do exercício: o que impede (e o banco recusaria) e quais beneficiários precisam nascer antes.
 * Puro e testado; quem grava é `montarExercicio`.
 */
export type NovoBeneficiario = { nome: string; cnpj: string | null; categoria: CategoriaBeneficiario; tipo: "entidade" | "orgao_publico" | "pessoa_fisica" };
/** Nome novo na planilha com o CNPJ de quem já está no cadastro: é a mesma entidade escrita de outro jeito, não um cadastro novo. */
export type MesmaEntidade = { nome: string; noCadastro: string; numeros: number[] };
export type Conferencia = { bloqueios: { numeros: number[]; motivo: string }[]; novosBeneficiarios: NovoBeneficiario[]; peloCnpj: MesmaEntidade[] };

/** Beneficiários que não estão no cadastro. Entidade sem CNPJ válido volta em `semCnpj`: o banco não aceita. */
export function beneficiariosAusentes(linhas: LinhaRemessa[], cadastro: ContextoPre["beneficiarios"]): { novos: NovoBeneficiario[]; semCnpj: { nome: string; numeros: number[] }[]; peloCnpj: MesmaEntidade[] } {
  const existentes = new Set(cadastro.map((b) => normalizarNome(b.nome)));
  const porCnpj = new Map(cadastro.filter((b) => b.cnpj).map((b) => [b.cnpj!.replace(/\D/g, ""), b.nome]));
  const porNome = new Map<string, LinhaRemessa[]>();
  for (const l of linhas) {
    const k = normalizarNome(l.beneficiario);
    if (k && !existentes.has(k)) porNome.set(k, [...(porNome.get(k) ?? []), l]);
  }
  const novos: NovoBeneficiario[] = [];
  const semCnpj: { nome: string; numeros: number[] }[] = [];
  const peloCnpj: MesmaEntidade[] = [];
  for (const grupo of porNome.values()) {
    const nome = grupo[0].beneficiario.trim();
    // Na execução direta o destino é da própria Prefeitura (escola, posto, praça), mesmo com um nome que ela não reconhece.
    const direta = grupo.every((l) => /^\d\.\d\.9[0-9]\./.test(l.natureza ?? ""));
    const categoria: CategoriaBeneficiario = categoriaDoDestino(nome, cadastro) ?? (direta ? "orgao_municipal" : "osc");
    const tipo = tipoDaCategoria(categoria);
    const cnpj = grupo.map((l) => cnpjsDoTexto(l.descricao).valido).find(Boolean) ?? null;
    const jaExiste = cnpj ? porCnpj.get(cnpj.replace(/\D/g, "")) : undefined;
    if (jaExiste) peloCnpj.push({ nome, noCadastro: jaExiste, numeros: grupo.map((l) => l.numero) });
    else if (tipo === "entidade" && !cnpj) semCnpj.push({ nome, numeros: grupo.map((l) => l.numero) });
    else novos.push({ nome, cnpj, categoria, tipo });
  }
  return { novos, semCnpj, peloCnpj };
}

export function linhasParaMontar(c: Cruzamento): LinhaCruzada[] {
  return c.linhas.filter((l) => l.situacao !== "retirada");
}

export function conferirMontagem(c: Cruzamento, ctx: ContextoPre): Conferencia {
  const linhas = linhasParaMontar(c);
  const finais = linhas.map((l) => l.final);
  const bloqueios: Conferencia["bloqueios"] = [];
  const add = (motivo: string, numeros: number[]) => numeros.length && bloqueios.push({ numeros, motivo });

  if (!(ctx.cotaPorVereador > 0)) bloqueios.push({ numeros: [], motivo: "Informe a cota por vereador do exercício." });
  else
    for (const v of c.porVereador)
      if (v.final > ctx.cotaPorVereador + 0.005)
        add(`${v.nome} passa da cota do exercício. O cadastro não aceita acima dela.`, finais.filter((l) => l.vereador_numero === v.numero).map((l) => l.numero));

  const semVereador = finais.filter((l) => !ctx.vereadores.some((v) => v.numero === l.vereador_numero));
  add("Vereador não cadastrado.", semVereador.map((l) => l.numero));
  const semUnidade = finais.filter((l) => !ctx.unidades.some((u) => u.codigo === l.unidade_codigo));
  add("Unidade orçamentária não cadastrada.", semUnidade.map((l) => l.numero));
  const vistos = new Set<number>();
  add("Número de emenda repetido.", finais.filter((l) => (vistos.has(l.numero) ? true : (vistos.add(l.numero), false))).map((l) => l.numero));

  const { novos, semCnpj, peloCnpj } = beneficiariosAusentes(finais, ctx.beneficiarios);
  for (const s of semCnpj) add(`${s.nome} não tem CNPJ na emenda nem está no cadastro. Cadastre a entidade em Configurações, Beneficiários.`, s.numeros);
  return { bloqueios, novosBeneficiarios: novos, peloCnpj };
}
