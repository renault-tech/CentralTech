import { describe, expect, it } from "vitest";

import { cruzar, remanejamentoDaLinha, type LinhaDevolutiva } from "@/lib/emendas/ciclo/cruzamento";
import { aplicarEntendimentos, impedimentoParaVigorar, REGRAS_DISPENSAVEIS, type Entendimento } from "@/lib/emendas/ciclo/entendimentos";
import { beneficiariosAusentes, conferirMontagem, linhasProntas } from "@/lib/emendas/ciclo/montagem";
import { normasDeReferencia, RASCUNHOS_DE_ENTENDIMENTO } from "@/lib/emendas/ciclo/normas-referencia";
import { agruparPorArea, estadoDoPrazo, modeloDePrazos, prazoMaisUrgente, prazosARemarcar } from "@/lib/emendas/ciclo/prazos";
import { cnpjsDoTexto, preAvaliar, REGRAS_PRE, temFinalidade, tipoDaLinha, type ContextoPre, type LinhaRemessa } from "@/lib/emendas/ciclo/pre-avaliacao";
import { antesDaExecucao, exercicioPadrao, inicioDaExecucao, limiteDoEmpenho, regrasDoExercicio, regrasPadrao, regrasParaGravar } from "@/lib/emendas/ciclo/regras-ano";
import { ASSUNTO_DA_REGRA } from "@/lib/emendas/pendencias";

const linha = (p: Partial<LinhaRemessa> = {}): LinhaRemessa => ({
  numero: 1, numero_vereador: 1, vereador_numero: 1, vereador_nome: "Ana", objeto: "Compra de cadeiras", descricao: "Aquisição de cadeiras para a escola do bairro", valor: 1000,
  beneficiario: "Escola Municipal Sol", unidade_codigo: "02.10", unidade_nome: "Educação", saude: false, funcional: null, natureza: "4.4.90.52", dotacao_texto: null, ficha: null, ...p,
});
const ctx = (p: Partial<ContextoPre> = {}): ContextoPre => ({
  ano: 2027, cotaPorVereador: 10_000, cotaConfirmada: true, saudeMinPct: 50, teto: 20_000,
  vereadores: [{ numero: 1, nome: "Ana", ativo: true }, { numero: 2, nome: "Beto", ativo: false }],
  unidades: [{ codigo: "02.10", nome: "Educação", secretaria_id: "edu", saude: false }, { codigo: "02.09", nome: "Fundo de Saúde", secretaria_id: "sau", saude: true }],
  beneficiarios: [], historico: new Map(), ...p,
});
const regrasDe = (l: LinhaRemessa, c = ctx()) => preAvaliar([l], c).linhas[0].apontamentos.map((a) => a.regra);

describe("regras do ano", () => {
  it("mantém o que valia em 2026 e exige mais de 2027 em diante", () => {
    expect(regrasPadrao(2026)).toMatchObject({ exige_parecer_secretaria: false, exige_notas_atesto: false });
    expect(regrasPadrao(2027)).toMatchObject({ exige_parecer_secretaria: true, exige_notas_atesto: true });
    expect(inicioDaExecucao({ ano: 2026 })).toBe("2026-02-26");
    expect(limiteDoEmpenho({ ano: 2026 })).toBe("2026-12-31");
  });
  it("conta da publicação da LOA quando ela é informada, e a data configurada vence", () => {
    expect(inicioDaExecucao({ ano: 2027, loa_publicada_em: "2027-02-10" })).toBe("2027-04-11");
    expect(inicioDaExecucao({ ano: 2027, loa_publicada_em: "2027-02-10", regras: { inicio_execucao: "2027-03-01" } })).toBe("2027-03-01");
  });
  it("ignora valor inválido e só grava o que difere do padrão", () => {
    expect(regrasDoExercicio({ ano: 2027, regras: { dias_analise: -4 as number, limite_empenho: "amanhã" } })).toEqual(regrasPadrao(2027));
    expect(regrasParaGravar(2027, { ...regrasPadrao(2027), dias_analise: 45 })).toEqual({ dias_analise: 45 });
  });
});

describe("prazos por área", () => {
  it("sem a LOA publicada ninguém fica sem prazo: conta da data estimada, que leva ao início padrão da execução", () => {
    const m = modeloDePrazos({ ano: 2027 });
    expect(m).toHaveLength(9);
    expect(m.find((p) => p.chave === "comunicar_camara")?.fim).toBe("2027-02-26");
    expect(inicioDaExecucao({ ano: 2027 })).toBe("2027-02-26");
  });
  it("quando a LOA sai, os prazos que ninguém mexeu são refeitos; ajustado à mão e concluído ficam", () => {
    const antes = { ano: 2027 };
    const depois = { ano: 2027, loa_publicada_em: "2027-01-10" };
    const atuais = modeloDePrazos(antes).map((p) => ({ id: p.chave, chave: p.chave, inicio: p.inicio, fim: p.fim, concluido_em: p.chave === "analise_controle" ? "2027-01-05" : null as string | null }));
    atuais.find((p) => p.chave === "remanejamento")!.fim = "2027-04-01";
    const r = prazosARemarcar(antes, depois, atuais);
    expect(r.find((p) => p.id === "comunicar_camara")).toEqual({ id: "comunicar_camara", inicio: "2027-01-10", fim: "2027-03-11" });
    expect(r.map((p) => p.id)).not.toEqual(expect.arrayContaining(["remanejamento"]));
    expect(r.some((p) => ["remanejamento", "analise_controle", "empenho"].includes(p.id))).toBe(false);
    expect(prazosARemarcar(depois, depois, atuais)).toEqual([]);
  });
  it("com a LOA, as áreas terminam antes do prazo legal de comunicar a Câmara", () => {
    const m = modeloDePrazos({ ano: 2027, loa_publicada_em: "2027-02-10" });
    const de = (c: string) => m.find((p) => p.chave === c)!;
    expect(de("comunicar_camara").fim).toBe("2027-04-11");
    expect(de("remanejamento").fim).toBe("2027-05-11");
    for (const c of ["analise_secretarias", "analise_controle", "analise_procuradoria"]) expect(de(c).fim < de("comunicar_camara").fim).toBe(true);
    expect(agruparPorArea(m).map((g) => g.area)).toContain("camara");
  });
  it("diz a situação do prazo", () => {
    const p = { inicio: "2027-01-01", fim: "2027-01-20", concluido_em: null };
    expect(estadoDoPrazo(p, "2027-01-21")).toMatchObject({ estado: "vencido", texto: "Vencido há 1 dia" });
    expect(estadoDoPrazo(p, "2027-01-20").estado).toBe("hoje");
    expect(estadoDoPrazo(p, "2027-01-12").estado).toBe("proximo");
    expect(estadoDoPrazo(p, "2026-12-01").estado).toBe("futuro");
    expect(estadoDoPrazo({ ...p, concluido_em: "2027-01-22" }, "2027-02-01").texto).toBe("Concluído com atraso");
    expect(prazoMaisUrgente([{ ...p, fim: "2027-03-01" }, p], "2027-01-10")).toBe(p);
  });
});

describe("pré-avaliação", () => {
  it("não aponta nada numa emenda completa", () => {
    expect(regrasDe(linha())).toEqual([]);
  });
  it("aponta ente público em dotação de entidade como impedimento provável", () => {
    const a = preAvaliar([linha({ beneficiario: "IEF", natureza: "4.4.50.42", descricao: "Repasse ao Instituto Estadual de Florestas, CNPJ 18.746.164/0001-28, para aquisição de equipamentos" })], ctx()).linhas[0];
    expect(a.pior).toBe("alta");
    expect(a.apontamentos[0].regra).toBe("ente_publico_como_osc");
    expect(a.tipo).toBe("ente");
  });
  it("“União dos Amigos” é associação, não a União", () => {
    expect(regrasDe(linha({ beneficiario: "Folia de Reis - União dos Amigos", natureza: "3.3.50.43", descricao: "Custeio de vestimentas, CNPJ 19.529.478/0001-31" }))).toEqual([]);
  });
  it("lê CNPJ digitado com o separador errado e recusa o que não passa nos dígitos", () => {
    expect(cnpjsDoTexto("CNPJ 19.529.478\\0001-31, situado").valido).toBe("19.529.478/0001-31");
    expect(cnpjsDoTexto("CNPJ 24.060.184/0001-31")).toEqual({ valido: null, escrito: "24.060.184/0001-31" });
    expect(regrasDe(linha({ beneficiario: "Conselho Comunitário", natureza: "3.3.50.43", descricao: "Custeio de oficinas, CNPJ 24.060.184/0001-31" }))).toContain("cnpj");
  });
  it("reforço de dotação sem dizer para quê não tem finalidade", () => {
    expect(temFinalidade("Reforço da dotação orçamentária para a Secretaria Municipal de Esportes", "Secretaria de Esportes")).toBe(false);
    expect(temFinalidade("Reforço da dotação orçamentária para a Secretaria de Esportes, cujo intuito será de aquisição de uniformes")).toBe(true);
  });
  it("pessoal na saúde, saúde fora da saúde, autor afastado e unidade desconhecida", () => {
    expect(regrasDe(linha({ saude: true, natureza: "3.1.90.11", unidade_codigo: "02.09" }))).toContain("pessoal_na_saude");
    expect(regrasDe(linha({ saude: true }))).toContain("saude_fora_do_fundo");
    expect(regrasDe(linha({ vereador_numero: 2 }))).toContain("vereador_fora");
    expect(regrasDe(linha({ unidade_codigo: "02.99" }))).toContain("unidade_desconhecida");
  });
  it("traz o histórico da entidade do ano anterior", () => {
    const historico = new Map([["clube azul", [{ ano: 2026, numero: 9, tipo: "prestacao_atrasada" as const }]]]);
    const a = preAvaliar([linha({ beneficiario: "Clube Azul", natureza: "3.3.50.43", descricao: "Custeio de uniformes, CNPJ 19.529.478/0001-31" })], ctx({ historico })).linhas[0];
    expect(a.pior).toBe("alta");
    expect(a.apontamentos.map((x) => x.regra)).toContain("historico_entidade");
  });
  it("confere cota, saúde, teto e quem não mandou emenda", () => {
    const p = preAvaliar([linha({ valor: 11_000 }), linha({ numero: 2, valor: 12_000, descricao: "Aquisição de livros para a biblioteca" })], ctx());
    const g = Object.fromEntries(p.gerais.map((x) => [x.chave, x.ok]));
    expect(g).toEqual({ teto: false, saude: false, cota: false, vereadores_sem_emenda: true });
    expect(p.porVereador[0].saldo).toBe(-13_000);
  });
  it("mesmo destino e mesma finalidade em duas emendas", () => {
    const p = preAvaliar([linha(), linha({ numero: 2, vereador_numero: 1 })], ctx());
    expect(p.linhas.every((l) => l.apontamentos.some((a) => a.regra === "fracionamento"))).toBe(true);
  });
  it("deduz o tipo de execução", () => {
    expect(tipoDaLinha(linha(), [])).toBe("direta");
    expect(tipoDaLinha(linha({ natureza: "3.3.50.43", beneficiario: "Clube Azul" }), [])).toBe("osc");
    expect(tipoDaLinha(linha({ natureza: "3.3.50.43", beneficiario: "Hospital Central" }), [])).toBe("ente");
  });
});

describe("cruzamento da devolutiva", () => {
  const camara = [linha(), linha({ numero: 2 }), linha({ numero: 3 }), linha({ numero: 4 })];
  const dev: LinhaDevolutiva[] = [linha(), linha({ numero: 2, valor: 1500, beneficiario: "" }), linha({ numero: 3, impedimento: true, justificativa: "Imóvel particular" } as Partial<LinhaDevolutiva>), linha({ numero: 9 })];
  it("separa mantida, remanejada, impedida, incluída e retirada", () => {
    const c = cruzar(camara, dev);
    expect(c.linhas.map((l) => [l.numero, l.situacao])).toEqual([[1, "mantida"], [2, "remanejada"], [3, "impedida"], [4, "retirada"], [9, "incluida"]]);
    expect(c.totalCamara).toBe(4000);
    expect(c.totalFinal).toBe(4500);
    expect(c.totalImpedido).toBe(1000);
  });
  it("célula vazia não apaga o que a Câmara mandou e o remanejamento guarda antes e depois", () => {
    const l = cruzar(camara, dev).linhas[1];
    expect(l.final.beneficiario).toBe("Escola Municipal Sol");
    expect(remanejamentoDaLinha(l)).toEqual({ antes: { valor: "R$ 1.000,00" }, depois: { valor: "R$ 1.500,00" } });
  });
  it("sem devolutiva, vale a avaliação das áreas; com ela, a planilha decide e a divergência vira alerta", () => {
    const av = [{ numero: 1, area: "procuradoria" as const, resultado: "impedimento" as const, texto: "Objeto vedado por lei" }];
    expect(cruzar(camara, null, av).linhas[0]).toMatchObject({ situacao: "impedida", impedimento: "Objeto vedado por lei" });
    const c = cruzar(camara, [linha({ impedimento: false } as Partial<LinhaDevolutiva>)], av);
    expect(c.linhas[0].situacao).toBe("mantida");
    expect(c.linhas[0].alerta).toMatch(/uma área registrou impedimento/i);
  });
});

describe("montagem do exercício", () => {
  it("deixa para depois só o que o banco recusaria; o resto entra", () => {
    const c = cruzar([linha({ valor: 11_000 }), linha({ numero: 2, vereador_numero: 7 }), linha({ numero: 3, beneficiario: "Clube Azul", natureza: "3.3.50.43" })], null);
    const conf = conferirMontagem(c, ctx());
    const motivos = conf.adiadas.map((b) => b.motivo).join(" ");
    const com4 = cruzar([linha({ valor: 11_000 }), linha({ numero: 4, vereador_numero: 2 })], null);
    expect(linhasProntas(com4, conferirMontagem(com4, ctx())).map((l) => l.numero)).toEqual([4]);
    expect(motivos).toMatch(/cota/);
    expect(motivos).toMatch(/Vereador não cadastrado/);
    expect(motivos).toMatch(/Clube Azul não tem CNPJ/);
  });
  it("cota ainda não confirmada não segura emenda: vale a maior soma da planilha até a LOA dizer", () => {
    const c = cruzar([linha({ valor: 11_000.5 }), linha({ numero: 2, vereador_numero: 2, valor: 900 })], null);
    const conf = conferirMontagem(c, ctx({ cotaConfirmada: false }));
    expect(conf.adiadas).toEqual([]);
    expect(conf.cotaProvisoria).toEqual({ de: 10_000, para: 11_000.5, vereadores: ["Ana"] });
    expect(conferirMontagem(c, ctx()).cotaProvisoria).toBeNull();
    expect(preAvaliar([linha({ valor: 11_000 })], ctx({ cotaConfirmada: false })).gerais.find((g) => g.chave === "cota")).toMatchObject({ ok: null });
  });
  it("destino de execução direta desconhecido é da Prefeitura; o que já existe não entra de novo", () => {
    const r = beneficiariosAusentes([linha({ beneficiario: "Escadão do Bairro" }), linha({ beneficiario: "associacao boa" })], [{ nome: "Associação Boa", cnpj: null, categoria: "osc" }]);
    expect(r.novos).toEqual([{ nome: "Escadão do Bairro", cnpj: null, categoria: "orgao_municipal", tipo: "orgao_publico" }]);
    expect(r.semCnpj).toEqual([]);
  });
  it("nome diferente com o CNPJ de quem já está no cadastro é a mesma entidade: não duplica", () => {
    const cad = [{ nome: "Esporte Clube São José", cnpj: "10.730.435/0001-45", categoria: "osc" as const }];
    const l = linha({ beneficiario: "E. C. São José do Bairro", descricao: "Repasse de recursos ao clube, CNPJ 10.730.435/0001-45, para aquisição de uniformes", natureza: "3.3.50.43" });
    const r = beneficiariosAusentes([l], cad);
    expect(r).toMatchObject({ novos: [], semCnpj: [], peloCnpj: [{ noCadastro: "Esporte Clube São José", numeros: [l.numero] }] });
  });
});

describe("entendimentos", () => {
  const e = (p: Partial<Entendimento>): Entendimento => ({ id: "x", ano: 2027, origem: "procuradoria", titulo: "T", texto: "Texto", efeito: "informativo", regra: "vigencia", escopo_tipo: null, gravidade: null, documento_numero: "10/2027", documento_data: null, drive_file_id: null, arquivo_nome: null, situacao: "vigente", copiado_de: null, criado_em: "", ...p });
  const cob = [{ regra: "vigencia:encerrada", gravidade: "alta" as const }, { regra: "pago_maior", gravidade: "alta" as const }];
  it("rascunho não faz nada; informativo acompanha; gravidade muda; dispensa tira da lista", () => {
    expect(aplicarEntendimentos(cob, [e({ situacao: "rascunho", efeito: "dispensa" })], "osc").cobrancas).toEqual(cob);
    expect(aplicarEntendimentos(cob, [e({})], "osc").cobrancas[0].entendimentos?.[0].documento).toBe("10/2027");
    expect(aplicarEntendimentos(cob, [e({ efeito: "gravidade", gravidade: "baixa" })], "osc").cobrancas[0].gravidade).toBe("baixa");
    const d = aplicarEntendimentos(cob, [e({ efeito: "dispensa" })], "osc");
    expect(d.cobrancas.map((c) => c.regra)).toEqual(["pago_maior"]);
    expect(d.dispensadas).toHaveLength(1);
  });
  it("respeita o tipo de emenda e nunca dispensa o que é limite legal", () => {
    expect(aplicarEntendimentos(cob, [e({ efeito: "dispensa", escopo_tipo: "direta" })], "osc").cobrancas).toHaveLength(2);
    expect(aplicarEntendimentos(cob, [e({ efeito: "dispensa", regra: "pago_maior" })], "osc").cobrancas).toHaveLength(2);
    expect(impedimentoParaVigorar(e({ efeito: "dispensa", regra: "pago_maior" }))).toMatch(/não pode ser dispensada/);
    expect(impedimentoParaVigorar(e({ efeito: "dispensa", documento_numero: null }))).toMatch(/número do parecer/);
    expect(impedimentoParaVigorar(e({ efeito: "dispensa" }))).toBeNull();
  });
});

describe("coerência dos catálogos", () => {
  const conhecidas = new Set([...Object.keys(ASSUNTO_DA_REGRA), ...Object.keys(REGRAS_PRE)]);
  it("toda regra citada em norma, rascunho ou dispensa existe", () => {
    for (const ano of [2026, 2027]) for (const n of normasDeReferencia(ano)) for (const d of n.dispositivos) for (const r of d.regras) expect(conhecidas.has(r), r).toBe(true);
    for (const r of RASCUNHOS_DE_ENTENDIMENTO) expect(conhecidas.has(r.regra!), r.regra!).toBe(true);
    for (const r of REGRAS_DISPENSAVEIS) expect(conhecidas.has(r), r).toBe(true);
  });
});

describe("calendário do exercício", () => {
  const anos = [{ ano: 2026, situacao: "aberto" }, { ano: 2027, situacao: "aberto" }];
  it("abre no ano corrente: preparar 2027 em dezembro não tira ninguém de 2026", () => {
    expect(exercicioPadrao(anos, "2026-12-30")?.ano).toBe(2026);
    expect(exercicioPadrao(anos, "2027-01-01")?.ano).toBe(2027);
    expect(exercicioPadrao([{ ano: 2025, situacao: "encerrado" }, { ano: 2026, situacao: "aberto" }], "2027-02-01")?.ano).toBe(2026);
    expect(exercicioPadrao([], "2027-02-01")).toBeNull();
  });
  it("a execução começa depois da análise contada da publicação da LOA", () => {
    const ex = { ano: 2027, loa_publicada_em: "2026-12-29", regras: {} };
    expect(antesDaExecucao(ex, "2027-02-26")).toBe(true);
    expect(antesDaExecucao(ex, "2027-02-27")).toBe(false);
    expect(antesDaExecucao({ ano: 2026, regras: {} }, "2026-12-30")).toBe(false);
  });
});
