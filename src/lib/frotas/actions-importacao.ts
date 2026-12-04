"use server";

import { revalidarCaminho as revalidatePath } from "@/lib/frotas/invalidar";
import { z } from "zod";

import { dataNoFuso } from "@/lib/fuso";
import { obterContextoFrotas } from "@/lib/frotas/dados";
import { consultarPreco, ErroFipe, listarAnos, listarMarcas, listarModelos } from "@/lib/frotas/fipe";
import { candidatosModelo, escolherAno, escolherMarca, tipoFipeSugerido, type ItemFipe } from "@/lib/frotas/fipe-parse";
import { chaveTexto } from "@/lib/frotas/importacao/normalizar";
import { chaveVeiculo, type ResultadoLeitura } from "@/lib/frotas/importacao/planilha";
import { lerPlanilhaVeiculos } from "@/lib/frotas/importacao/xlsx";
import { criarClienteFrotas } from "@/lib/supabase/frotas-cliente";
import type { TipoFipe } from "@/types/frotas";

/**
 * Importação da planilha de veículos e consulta à FIPE. Só o Setor de Frotas
 * (gestor). A planilha é lida de novo no servidor na hora de gravar: nada que o
 * navegador mande como "linhas já interpretadas" é confiado.
 */

type Falha = { sucesso: false; erro: string };
const falha = (erro: string): Falha => ({ sucesso: false, erro });

async function exigirGestor() {
  const ctx = await obterContextoFrotas();
  return ctx.situacao === "ok" && ctx.gestor ? ctx : null;
}

const LIMITE_ARQUIVO = 5 * 1024 * 1024;

async function lerArquivo(formData: FormData): Promise<{ leitura: ResultadoLeitura } | Falha> {
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return falha("Escolha o arquivo da planilha (.xlsx).");
  if (!/\.xlsx$/i.test(arquivo.name)) return falha("O arquivo precisa ser uma planilha do Excel (.xlsx).");
  if (arquivo.size > LIMITE_ARQUIVO) return falha("O arquivo passa de 5 MB.");
  try {
    return { leitura: await lerPlanilhaVeiculos(await arquivo.arrayBuffer()) };
  } catch (e) {
    console.error("[importacao] leitura do xlsx:", e);
    return falha("Não foi possível ler a planilha. Confira se o arquivo é um .xlsx válido.");
  }
}

export type PreviaImportacao = {
  abas: ResultadoLeitura["abas"];
  lidos: number;
  novos: number;
  jaExistem: number;
  secretariasNovas: string[];
  locadorasNovas: string[];
  avisos: string[];
  amostra: { placa: string | null; modelo: string; secretaria: string; vinculo: string; situacao: string }[];
};

type Existentes = { chaves: Set<string>; secretarias: Map<string, string>; locadoras: Map<string, string> };

async function lerExistentes(): Promise<Existentes | Falha> {
  const frotas = await criarClienteFrotas();
  const [veiculos, secretarias, locadoras] = await Promise.all([
    frotas.from("veiculos").select("vinculo,placa,patrimonio,modelo,ano_modelo").limit(5000),
    frotas.from("secretarias").select("id,nome"),
    frotas.from("fornecedores").select("id,nome").eq("tipo", "locadora"),
  ]);
  if (veiculos.error || secretarias.error || locadoras.error) {
    console.error("[importacao] leitura do que já existe:", veiculos.error ?? secretarias.error ?? locadoras.error);
    return falha("Não foi possível ler o cadastro atual. Tente novamente.");
  }
  return {
    chaves: new Set(veiculos.data.map((v) => chaveVeiculo({ vinculo: v.vinculo, placa: v.placa, patrimonio: v.patrimonio, modelo: v.modelo, ano_modelo: v.ano_modelo }))),
    secretarias: new Map(secretarias.data.map((s) => [chaveTexto(s.nome), s.id])),
    locadoras: new Map(locadoras.data.map((l) => [chaveTexto(l.nome), l.id])),
  };
}

/** Mostra o que a importação faria, sem gravar nada. */
export async function previaImportacao(formData: FormData): Promise<{ sucesso: true; previa: PreviaImportacao } | Falha> {
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas importa a planilha.");
  const lido = await lerArquivo(formData);
  if ("sucesso" in lido) return lido;
  const existentes = await lerExistentes();
  if ("sucesso" in existentes) return existentes;
  const { leitura } = lido;

  const novos = leitura.veiculos.filter((v) => !existentes.chaves.has(chaveVeiculo(v)));
  const locadoras = new Set(leitura.veiculos.map((v) => v.locadora).filter((l): l is string => !!l));
  return {
    sucesso: true,
    previa: {
      abas: leitura.abas,
      lidos: leitura.veiculos.length,
      novos: novos.length,
      jaExistem: leitura.veiculos.length - novos.length,
      secretariasNovas: leitura.secretariasNovas.filter((s) => !existentes.secretarias.has(chaveTexto(s))),
      locadorasNovas: [...locadoras].filter((l) => !existentes.locadoras.has(chaveTexto(l))),
      avisos: leitura.avisos,
      amostra: novos.slice(0, 8).map((v) => ({ placa: v.placa, modelo: v.modelo, secretaria: v.secretaria, vinculo: v.vinculo, situacao: v.situacao })),
    },
  };
}

export type ResultadoImportacao = { criados: number; jaExistiam: number; ignorados: number };

/** Grava só os veículos que ainda não existem: reimportar a mesma planilha não duplica nem sobrescreve nada. */
export async function importarVeiculos(formData: FormData): Promise<{ sucesso: true; resultado: ResultadoImportacao } | Falha> {
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas importa a planilha.");
  const lido = await lerArquivo(formData);
  if ("sucesso" in lido) return lido;
  const existentes = await lerExistentes();
  if ("sucesso" in existentes) return existentes;
  const frotas = await criarClienteFrotas();
  const { leitura } = lido;

  const novos = leitura.veiculos.filter((v) => !existentes.chaves.has(chaveVeiculo(v)));
  if (novos.length === 0) return { sucesso: true, resultado: { criados: 0, jaExistiam: leitura.veiculos.length, ignorados: 0 } };

  // Secretarias e locadoras que ainda não existem.
  const secretarias = existentes.secretarias;
  for (const nome of new Set(novos.map((v) => v.secretaria))) {
    if (secretarias.has(chaveTexto(nome))) continue;
    const { data, error } = await frotas.from("secretarias").insert({ nome }).select("id").single();
    if (error) return falha(`Não foi possível criar a secretaria “${nome}”.`);
    secretarias.set(chaveTexto(nome), data.id);
  }
  const locadoras = existentes.locadoras;
  for (const nome of new Set(novos.map((v) => v.locadora).filter((l): l is string => !!l))) {
    if (locadoras.has(chaveTexto(nome))) continue;
    const { data, error } = await frotas.from("fornecedores").insert({ tipo: "locadora", nome }).select("id").single();
    if (error) return falha(`Não foi possível criar a locadora “${nome}”.`);
    locadoras.set(chaveTexto(nome), data.id);
  }

  let ignorados = 0;
  const linhas = novos.flatMap((v) => {
    const locadoraId = v.locadora ? (locadoras.get(chaveTexto(v.locadora)) ?? null) : null;
    if (v.vinculo === "alugado" && !locadoraId) {
      ignorados += 1; // o banco exige a locadora do veículo alugado
      return [];
    }
    return [
      {
        placa: v.placa,
        modelo: v.modelo,
        marca: v.marca,
        ano_fabricacao: v.ano_fabricacao,
        ano_modelo: v.ano_modelo,
        combustivel: v.combustivel,
        classificacao: v.classificacao,
        patrimonio: v.patrimonio,
        vinculo: v.vinculo,
        secretaria_id: secretarias.get(chaveTexto(v.secretaria))!,
        setor: v.setor,
        situacao: v.situacao,
        motivo_situacao: v.motivo_situacao,
        finalidade: v.finalidade,
        locadora_id: v.vinculo === "alugado" ? locadoraId : null,
        origem: v.origem,
      },
    ];
  });

  let criados = 0;
  for (let i = 0; i < linhas.length; i += 100) {
    const lote = linhas.slice(i, i + 100);
    const { error } = await frotas.from("veiculos").insert(lote);
    if (error) {
      console.error("[importarVeiculos] lote", i, error);
      revalidatePath("/frotas", "layout");
      return falha(`A importação parou depois de ${criados} veículos (${error.message}). Rode de novo: o que já entrou não é repetido.`);
    }
    criados += lote.length;
  }
  revalidatePath("/frotas", "layout");
  return { sucesso: true, resultado: { criados, jaExistiam: leitura.veiculos.length - novos.length, ignorados } };
}

// ------------------------------------------------------------- FIPE

const esquemaBusca = z.object({ veiculoId: z.uuid(), tipo: z.enum(["carros", "motos", "caminhoes"]).optional() });

export type BuscaFipe = {
  tipo: TipoFipe;
  marca: ItemFipe | null;
  candidatos: (ItemFipe & { pontos: number })[];
  /** Quando a marca não foi achada sozinha: todas, para a pessoa escolher. */
  marcas: ItemFipe[];
};

/** Procura o veículo na FIPE: marca e os modelos mais parecidos com o cadastro. */
export async function buscarModelosFipe(dados: z.input<typeof esquemaBusca>): Promise<{ sucesso: true; busca: BuscaFipe } | Falha> {
  const a = esquemaBusca.safeParse(dados);
  if (!a.success) return falha("Dados inválidos");
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas consulta a FIPE.");
  const frotas = await criarClienteFrotas();
  const { data: v, error } = await frotas.from("veiculos").select("marca,modelo,classificacao").eq("id", a.data.veiculoId).single();
  if (error) return falha("Veículo não encontrado.");
  const tipo = a.data.tipo ?? tipoFipeSugerido(v);
  if (!tipo) return falha("A tabela FIPE não cobre máquinas. Informe o valor de referência na mão.");
  try {
    const marcas = await listarMarcas(tipo);
    const marca = escolherMarca(marcas, v.marca);
    const candidatos = marca ? candidatosModelo(await listarModelos(tipo, marca.codigo), v.modelo) : [];
    return { sucesso: true, busca: { tipo, marca, candidatos, marcas: marca ? [] : marcas } };
  } catch (e) {
    return falha(e instanceof ErroFipe ? e.message : "Não foi possível consultar a FIPE.");
  }
}

const esquemaCodigo = z.string().regex(/^[0-9A-Za-z._-]{1,24}$/);
const esquemaModelos = z.object({ tipo: z.enum(["carros", "motos", "caminhoes"]), marcaId: esquemaCodigo, veiculoId: z.uuid() });

/** Modelos de uma marca escolhida na mão (quando a marca não foi achada sozinha). */
export async function modelosDaMarcaFipe(dados: z.input<typeof esquemaModelos>): Promise<{ sucesso: true; candidatos: (ItemFipe & { pontos: number })[] } | Falha> {
  const a = esquemaModelos.safeParse(dados);
  if (!a.success) return falha("Dados inválidos");
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas consulta a FIPE.");
  const frotas = await criarClienteFrotas();
  const { data: v, error } = await frotas.from("veiculos").select("modelo").eq("id", a.data.veiculoId).single();
  if (error) return falha("Veículo não encontrado.");
  try {
    const modelos = await listarModelos(a.data.tipo, a.data.marcaId);
    const candidatos = candidatosModelo(modelos, v.modelo);
    return { sucesso: true, candidatos: candidatos.length ? candidatos : modelos.slice(0, 30).map((m) => ({ ...m, pontos: 0 })) };
  } catch (e) {
    return falha(e instanceof ErroFipe ? e.message : "Não foi possível consultar a FIPE.");
  }
}

const esquemaAnos = z.object({ tipo: z.enum(["carros", "motos", "caminhoes"]), marcaId: esquemaCodigo, modeloId: esquemaCodigo, veiculoId: z.uuid() });

export async function anosDoModeloFipe(dados: z.input<typeof esquemaAnos>): Promise<{ sucesso: true; anos: ItemFipe[]; sugerido: string | null } | Falha> {
  const a = esquemaAnos.safeParse(dados);
  if (!a.success) return falha("Dados inválidos");
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas consulta a FIPE.");
  const frotas = await criarClienteFrotas();
  const { data: v, error } = await frotas.from("veiculos").select("ano_modelo,ano_fabricacao,combustivel").eq("id", a.data.veiculoId).single();
  if (error) return falha("Veículo não encontrado.");
  try {
    const anos = await listarAnos(a.data.tipo, a.data.marcaId, a.data.modeloId);
    return { sucesso: true, anos, sugerido: escolherAno(anos, v.ano_modelo ?? v.ano_fabricacao, v.combustivel)?.codigo ?? null };
  } catch (e) {
    return falha(e instanceof ErroFipe ? e.message : "Não foi possível consultar a FIPE.");
  }
}

const esquemaAplicar = z.object({
  veiculoId: z.uuid(),
  tipo: z.enum(["carros", "motos", "caminhoes"]),
  marcaId: esquemaCodigo,
  modeloId: esquemaCodigo,
  anoId: esquemaCodigo,
});

/** Guarda o vínculo com a FIPE e o valor do mês no cadastro do veículo. */
export async function aplicarFipe(dados: z.input<typeof esquemaAplicar>): Promise<{ sucesso: true; valor: number; referencia: string } | Falha> {
  const a = esquemaAplicar.safeParse(dados);
  if (!a.success) return falha("Dados inválidos");
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas consulta a FIPE.");
  try {
    const preco = await consultarPreco(a.data.tipo, a.data.marcaId, a.data.modeloId, a.data.anoId);
    const frotas = await criarClienteFrotas();
    const { error } = await frotas
      .from("veiculos")
      .update({
        fipe_tipo: a.data.tipo,
        fipe_marca_id: a.data.marcaId,
        fipe_modelo_id: a.data.modeloId,
        fipe_ano_id: a.data.anoId,
        fipe_codigo: preco.codigoFipe,
        fipe_referencia: preco.referencia || null,
        valor_referencia: preco.valor,
        valor_fonte: "fipe",
        valor_referencia_em: dataNoFuso(new Date()),
      })
      .eq("id", a.data.veiculoId);
    if (error) return falha("O valor foi consultado, mas não foi possível gravar no cadastro.");
    revalidatePath("/frotas", "layout");
    return { sucesso: true, valor: preco.valor, referencia: preco.referencia };
  } catch (e) {
    return falha(e instanceof ErroFipe ? e.message : "Não foi possível consultar a FIPE.");
  }
}

const POR_RODADA = 8;
const EM_PARALELO = 4;

export type ResultadoRodadaFipe = {
  sucesso: true;
  atualizados: number;
  falhas: number;
  restantes: number;
  /** Primeiro motivo de falha, para a tela mostrar o que de fato aconteceu. */
  motivo: string | null;
  /** Parar de insistir (limite diário da FIPE atingido). */
  parar: boolean;
};

/**
 * Atualiza o valor dos veículos já vinculados à FIPE (os de valor mais antigo primeiro).
 * Rodadas pequenas e em paralelo: a função serverless tem tempo limitado e a FIPE responde em 1–3 s por
 * consulta; a tela repete as rodadas sozinha até acabar. Veículos com o mesmo modelo/ano dividem 1 consulta.
 */
export async function atualizarValoresFipe(): Promise<ResultadoRodadaFipe | Falha> {
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas consulta a FIPE.");
  const frotas = await criarClienteFrotas();
  const hoje = dataNoFuso(new Date());
  const { data, error } = await frotas
    .from("veiculos")
    .select("id,fipe_tipo,fipe_marca_id,fipe_modelo_id,fipe_ano_id,valor_referencia_em")
    .not("fipe_ano_id", "is", null)
    .or(`valor_referencia_em.is.null,valor_referencia_em.lt.${hoje.slice(0, 8)}01`)
    .order("valor_referencia_em", { ascending: true, nullsFirst: true })
    .limit(POR_RODADA + 1);
  if (error) return falha("Não foi possível ler os veículos vinculados à FIPE.");

  if (data.length === 0) {
    const { count } = await frotas.from("veiculos").select("id", { count: "exact", head: true }).not("fipe_ano_id", "is", null);
    if (!count) {
      return {
        sucesso: true,
        atualizados: 0,
        falhas: 0,
        restantes: 0,
        motivo: "Nenhum veículo está ligado à tabela FIPE ainda. Use \"Ligar veículos à FIPE\" (ou, em cada veículo, \"Procurar na FIPE\") antes de atualizar.",
        parar: true,
      };
    }
  }

  const fila = data.slice(0, POR_RODADA).filter((v) => v.fipe_tipo && v.fipe_marca_id && v.fipe_modelo_id && v.fipe_ano_id);
  const consultas = new Map<string, Promise<Awaited<ReturnType<typeof consultarPreco>>>>();
  let atualizados = 0;
  let falhas = 0;
  let motivo: string | null = null;
  let parar = false;

  async function uma(v: (typeof fila)[number]) {
    const chave = `${v.fipe_tipo}|${v.fipe_marca_id}|${v.fipe_modelo_id}|${v.fipe_ano_id}`;
    try {
      let consulta = consultas.get(chave);
      if (!consulta) {
        consulta = consultarPreco(v.fipe_tipo!, v.fipe_marca_id!, v.fipe_modelo_id!, v.fipe_ano_id!);
        consultas.set(chave, consulta);
      }
      const preco = await consulta;
      const { error: erroGravar } = await frotas
        .from("veiculos")
        .update({ valor_referencia: preco.valor, valor_fonte: "fipe", valor_referencia_em: hoje, fipe_referencia: preco.referencia || null })
        .eq("id", v.id);
      if (erroGravar) {
        falhas += 1;
        motivo ??= "Consultou a FIPE, mas não conseguiu gravar o valor no cadastro.";
      } else atualizados += 1;
    } catch (e) {
      falhas += 1;
      const msg = e instanceof ErroFipe ? e.message : "Falha inesperada ao consultar a FIPE.";
      motivo ??= msg;
      if (e instanceof ErroFipe && /limite/i.test(e.message)) parar = true;
    }
  }

  for (let i = 0; i < fila.length && !parar; i += EM_PARALELO) {
    await Promise.all(fila.slice(i, i + EM_PARALELO).map(uma));
  }
  revalidatePath("/frotas", "layout");
  return { sucesso: true, atualizados, falhas, restantes: Math.max(0, data.length - POR_RODADA), motivo, parar };
}


// ------------------------------------------------------------- ligar à FIPE em lote

const LIGAR_POR_RODADA = 5;
/**
 * Liga sozinho quando o modelo do cadastro aparece no nome do modelo da FIPE. Cadastro curto ("Spin", "Gol")
 * casa com várias versões da FIPE; nesse empate escolhe a de nome mais curto (a versão-base) e marca como
 * APROXIMADO para a pessoa conferir. Abaixo do mínimo, vai para "escolher na mão".
 */
const MIN_PONTOS = 0.6;
const MARGEM = 0.15;

const esquemaLigar = z.object({ ignorar: z.array(z.uuid()).max(500).default([]) });

export type RodadaLigarFipe = {
  sucesso: true;
  ligados: number;
  /** Veículos que a rodada não conseguiu ligar sozinha, com o motivo. */
  semLigacao: { id: string; placa: string | null; modelo: string; motivo: string }[];
  /** Ligados por aproximação (várias versões da FIPE serviam): conferir se a versão escolhida é a certa. */
  aproximados: { id: string; placa: string | null; modelo: string; escolhido: string; valor: number }[];
  restantes: number;
  parar: boolean;
  motivo: string | null;
};

/**
 * Liga à FIPE os veículos ainda sem vínculo (marca, modelo e ano do cadastro → marca, modelo e ano da
 * FIPE) e grava o valor. Só aceita o modelo claramente mais parecido; dúvida vira "escolher na mão".
 * Rodadas pequenas, repetidas pela tela. Máquinas, alugados e valores digitados na mão ficam de fora.
 */
export async function ligarVeiculosFipe(dados: z.input<typeof esquemaLigar>): Promise<RodadaLigarFipe | Falha> {
  const a = esquemaLigar.safeParse(dados);
  if (!a.success) return falha("Dados inválidos");
  if (!(await exigirGestor())) return falha("Só o Setor de Frotas consulta a FIPE.");
  const frotas = await criarClienteFrotas();
  const hoje = dataNoFuso(new Date());

  let consulta = frotas
    .from("veiculos")
    .select("id,placa,marca,modelo,ano_modelo,ano_fabricacao,combustivel,classificacao,vinculo,valor_fonte")
    .is("fipe_ano_id", null)
    .neq("vinculo", "alugado")
    .or("classificacao.is.null,classificacao.neq.maquina")
    .not("marca", "is", null)
    .or("valor_fonte.is.null,valor_fonte.neq.manual")
    .order("criado_em", { ascending: true })
    .limit(LIGAR_POR_RODADA + 1);
  if (a.data.ignorar.length) consulta = consulta.not("id", "in", `(${a.data.ignorar.join(",")})`);
  const { data, error } = await consulta;
  if (error) return falha("Não foi possível ler os veículos sem vínculo com a FIPE.");

  const fila = data.slice(0, LIGAR_POR_RODADA);
  const marcasPorTipo = new Map<TipoFipe, Promise<ItemFipe[]>>();
  const modelosPorMarca = new Map<string, Promise<ItemFipe[]>>();
  let ligados = 0;
  let motivo: string | null = null;
  let parar = false;
  const semLigacao: RodadaLigarFipe["semLigacao"] = [];
  const aproximados: RodadaLigarFipe["aproximados"] = [];

  for (const v of fila) {
    if (parar) break;
    const falhou = (m: string) => semLigacao.push({ id: v.id, placa: v.placa, modelo: v.modelo, motivo: m });
    const tipo = tipoFipeSugerido(v);
    if (!tipo) {
      falhou("Máquina: a FIPE não cobre.");
      continue;
    }
    try {
      let marcasP = marcasPorTipo.get(tipo);
      if (!marcasP) marcasPorTipo.set(tipo, (marcasP = listarMarcas(tipo)));
      const marca = escolherMarca(await marcasP, v.marca);
      if (!marca) {
        falhou(`Marca "${v.marca}" não encontrada na FIPE.`);
        continue;
      }
      const chaveMarca = `${tipo}|${marca.codigo}`;
      let modelosP = modelosPorMarca.get(chaveMarca);
      if (!modelosP) modelosPorMarca.set(chaveMarca, (modelosP = listarModelos(tipo, marca.codigo)));
      const candidatos = candidatosModelo(await modelosP, v.modelo, 3);
      const [melhor, segundo] = candidatos;
      if (!melhor || melhor.pontos < MIN_PONTOS) {
        falhou("Nenhum modelo da FIPE parecido o bastante.");
        continue;
      }
      const aproximado = Boolean(segundo && melhor.pontos - segundo.pontos < MARGEM);
      const anoEscolhido = escolherAno(await listarAnos(tipo, marca.codigo, melhor.codigo), v.ano_modelo ?? v.ano_fabricacao, v.combustivel);
      if (!anoEscolhido) {
        falhou(`Ano ${v.ano_modelo ?? v.ano_fabricacao ?? "?"} não existe na FIPE para "${melhor.nome}".`);
        continue;
      }
      const preco = await consultarPreco(tipo, marca.codigo, melhor.codigo, anoEscolhido.codigo);
      const { error: erroGravar } = await frotas
        .from("veiculos")
        .update({
          fipe_tipo: tipo,
          fipe_marca_id: marca.codigo,
          fipe_modelo_id: melhor.codigo,
          fipe_ano_id: anoEscolhido.codigo,
          fipe_codigo: preco.codigoFipe,
          fipe_referencia: preco.referencia || null,
          valor_referencia: preco.valor,
          valor_fonte: "fipe",
          valor_referencia_em: hoje,
        })
        .eq("id", v.id);
      if (erroGravar) falhou("Consultou a FIPE, mas não conseguiu gravar.");
      else {
        ligados += 1;
        if (aproximado) aproximados.push({ id: v.id, placa: v.placa, modelo: v.modelo, escolhido: melhor.nome, valor: preco.valor });
      }
    } catch (e) {
      const msg = e instanceof ErroFipe ? e.message : "Falha inesperada ao consultar a FIPE.";
      motivo ??= msg;
      if (e instanceof ErroFipe && /limite|recusou/i.test(e.message)) parar = true;
      else falhou(msg);
    }
  }
  revalidatePath("/frotas", "layout");
  return { sucesso: true, ligados, semLigacao, aproximados, restantes: Math.max(0, data.length - LIGAR_POR_RODADA), parar, motivo };
}
