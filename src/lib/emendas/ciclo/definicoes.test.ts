import { describe, expect, it } from "vitest";

import { contarDefinicoes, cotaConfirmada, definicoesDoExercicio, vigiarDefinicoes } from "@/lib/emendas/ciclo/definicoes";
import { lerDefinicoes } from "@/lib/emendas/ciclo/leitor-leis";
import { normasDeReferencia } from "@/lib/emendas/ciclo/normas-referencia";
import { textoDoPdf } from "@/lib/emendas/ciclo/texto-pdf";
import type { Exercicio, TipoNorma } from "@/types/emendas";

const lidos = (t: string, tipo: TipoNorma = "lom") => Object.fromEntries(lerDefinicoes(t, tipo).map((a) => [a.chave, a.valor]));

describe("leitura das leis", () => {
  it("Lei Orgânica: percentual das emendas, metade da saúde e restos a pagar, com o artigo", () => {
    const t = `Art. 98. O projeto de lei orçamentária será apreciado pela Câmara.
      § 9º As emendas individuais ao projeto de lei orçamentária serão aprovadas no limite de 1,55% (um inteiro e cinquenta e cinco centésimos por cento) da receita corrente
      líquida do exercício anterior ao do encaminhamento do projeto, observado que a metade desse percentual será destinada a ações e serviços públicos de saúde.
      § 15. Os restos a pagar provenientes das programações orçamentárias poderão ser considerados até o limite de 0,5% (cinco décimos por cento) da receita corrente líquida realizada no exercício anterior.
      Art. 99. A despesa com pessoal não excederá 54% da receita corrente líquida.`;
    expect(lidos(t)).toEqual({ percentual_rcl: 1.55, saude_min: 50, restos_pct: 0.5 });
    expect(lerDefinicoes(t, "lom").find((a) => a.chave === "percentual_rcl")?.referencia).toBe("Art. 98, § 9");
  });
  it("LDO: separa o prazo de analisar do prazo de remanejar, em incisos ou na mesma frase", () => {
    const t = `Art. 49. § 3º Serão adotadas as seguintes medidas: I - até 45 (quarenta e cinco) dias após a publicação da lei orçamentária, o Poder Executivo enviará ao Poder Legislativo as justificativas do impedimento;
      II - até 20 (vinte) dias após o término do prazo previsto no inciso I, o Poder Legislativo indicará ao Poder Executivo o remanejamento da programação cujo impedimento seja insuperável;`;
    expect(lidos(t, "ldo")).toEqual({ dias_analise: 45, dias_remanejamento: 20 });
    expect(lidos("Contado da publicação da LOA: 60 dias para o Executivo comunicar os impedimentos e 30 dias para a indicação dos remanejamentos.", "ldo")).toEqual({ dias_analise: 60, dias_remanejamento: 30 });
  });
  it("LOA: número, data, valor aprovado e cota; decreto: último dia para empenhar", () => {
    const t = `PREFEITURA MUNICIPAL. LEI Nº 5.230, DE 29 DE DEZEMBRO DE 2026. Estima a receita e fixa a despesa. Art. 5º As emendas individuais somam R$ 5.500.000,00, cabendo R$ 366.666,66 a cada vereador.`;
    expect(lidos(t, "loa")).toEqual({ loa_numero: "Lei 5.230/2026", loa_publicacao: "2026-12-29", aprovado: 5_500_000, cota: 366_666.66 });
    expect(lidos("Art. 2º Fica vedada a emissão de empenhos, que somente serão aceitos até 30 de novembro de 2027.", "decreto")).toEqual({ limite_empenho: "2027-11-30" });
  });
  it("lê o PDF de verdade: gera uma lei, extrai o texto e acha os pontos, mesmo com a frase quebrada entre linhas", async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    const lei = "LEI Nº 5.230, DE 29 DE DEZEMBRO DE 2026. Art. 48. As emendas individuais serão aprovadas no limite de 1,55% (um inteiro e cinquenta e cinco centésimos por cento) da receita corrente líquida, e metade desse percentual será destinada a ações e serviços públicos de saúde. Art. 49. Até 45 (quarenta e cinco) dias após a publicação da lei orçamentária, o Executivo comunicará os impedimentos.";
    doc.text(doc.splitTextToSize(lei, 120), 15, 20);
    const texto = await textoDoPdf(new Uint8Array(doc.output("arraybuffer")), 10);
    expect(lidos(texto, "loa")).toEqual({ loa_numero: "Lei 5.230/2026", loa_publicacao: "2026-12-29", percentual_rcl: 1.55, saude_min: 50, dias_analise: 45 });
  });
  it("não inventa: percentual de pessoal, prazo de outro assunto e valor solto ficam de fora", () => {
    expect(lidos("A despesa com pessoal não passa de 54% da receita corrente líquida. O recurso será julgado em 30 dias. O Município aplicará 15% da receita de impostos em saúde. O crédito é de R$ 10.000,00.")).toEqual({});
  });
});

const ex = (p: Partial<Exercicio> = {}): Exercicio =>
  ({ ano: 2027, cota_por_vereador: 343_832.67, percentual_saude_min: 50, rcl: null, rcl_restos: null, percentual_rcl: 2, restos_teto_pct: 0.5, restos_teto_valor: null, aprovado_loa_valor: null, situacao: "aberto", data_aprovacao_loa: null, numero_lei_loa: null, prazo_exequibilidade: null, parecer_juridico_data: null, regras: {}, loa_publicada_em: null, ...p }) as Exercicio;
const norma = (tipo: TipoNorma, texto?: string, conferida = false) => ({ tipo, titulo: tipo.toUpperCase(), numero: null, conferida_em: conferida ? "2027-01-05" : null, dispositivos: texto ? [{ referencia: "Art. 1º", texto }] : [] });
const chaves = (p: Partial<Parameters<typeof definicoesDoExercicio>[0]> = {}) => definicoesDoExercicio({ ex: ex(), normas: [], entendimentos: [], hoje: "2027-01-10", ...p }).flatMap((g) => g.itens.map((i) => i.chave));

describe("o que lei e parecer ainda podem definir", () => {
  it("sem documento nenhum, lista tudo com o valor em uso e não exige nada", () => {
    const g = definicoesDoExercicio({ ex: ex(), normas: [], entendimentos: [], hoje: "2027-01-10" });
    expect(g.map((x) => x.documento)).toEqual(["loa", "ldo", "lom", "ppa", "contabilidade", "procuradoria", "controle_interno"]);
    const todos = g.flatMap((x) => x.itens);
    expect(todos.every((i) => (i.valendo ?? i.semValor).length > 0 && i.efeito.length > 0)).toBe(true);
    expect(todos.find((i) => i.chave === "dias_analise")?.valendo).toBe("60 dias");
    expect(todos.find((i) => i.chave === "loa_publicacao")?.valendo).toBe("28/12/2026 (estimada)");
    expect(contarDefinicoes(g).diferentes).toBe(0);
  });
  it("norma conferida, valor confirmado ou artigo que diz o mesmo tiram o ponto da lista", () => {
    expect(chaves({ normas: [norma("lom", undefined, true)] })).not.toContain("percentual_rcl");
    expect(chaves({ ex: ex({ regras: { confirmado: { cota: "2027-01-02" } } }) })).not.toContain("cota");
    expect(chaves({ normas: [norma("ldo", "60 dias para comunicar os impedimentos à Câmara")] })).not.toContain("dias_analise");
    expect(chaves({ ex: ex({ loa_publicada_em: "2026-12-29", numero_lei_loa: "Lei 1/2026" }) })).not.toContain("loa_publicacao");
  });
  it("artigo que diz outro valor fica em destaque, mesmo com a norma já conferida, até alguém decidir", () => {
    const normas = [norma("lom", "As emendas individuais têm limite de 1,55% da receita corrente líquida.", true)];
    const i = definicoesDoExercicio({ ex: ex(), normas, entendimentos: [], hoje: "2027-01-10" }).flatMap((g) => g.itens).find((x) => x.chave === "percentual_rcl");
    expect(i).toMatchObject({ valendo: "2%", lidos: [{ valor: 1.55, texto: "1,55%" }] });
    expect(chaves({ normas, ex: ex({ regras: { confirmado: { percentual_rcl: "2027-01-02" } } }) })).not.toContain("percentual_rcl");
  });
  it("diz quantas emendas dependem de cada entendimento e avisa do parecer parado em rascunho", () => {
    const itens = definicoesDoExercicio({ ex: ex(), normas: [], hoje: "2027-01-10", porRegra: { obra: 7 }, entendimentos: [{ origem: "controle_interno", titulo: "Cumprimento pelo valor da emenda", situacao: "rascunho", regra: "obra", drive_file_id: "x" }] }).flatMap((g) => g.itens);
    expect(itens.find((i) => i.titulo === "Cumprimento pelo valor da emenda")).toMatchObject({ semValor: "parecer anexado, ainda em rascunho", efeito: "7 emendas da planilha dependem disso." });
    expect(itens.filter((i) => i.titulo === "Cumprimento pelo valor da emenda")).toHaveLength(1);
  });
  it("decreto de encerramento e parecer só aparecem na época deles; perto do fim o Painel para de lembrar", () => {
    expect(chaves()).not.toContain("limite_empenho");
    expect(chaves({ hoje: "2027-10-02" })).toEqual(expect.arrayContaining(["limite_empenho", "parecer"]));
    expect(vigiarDefinicoes(ex(), "2027-03-01")).toBe(true);
    expect(vigiarDefinicoes(ex({ ano: 2026 }), "2026-12-30")).toBe(false);
  });
  it("as normas de referência não contradizem o que está em uso", () => {
    const g = definicoesDoExercicio({ ex: ex({ ano: 2026 }), normas: normasDeReferencia(2026).map((n) => ({ ...n, conferida_em: null })), entendimentos: [], hoje: "2026-03-01" });
    expect(contarDefinicoes(g).diferentes).toBe(0);
  });
  it("cota só é limite depois de confirmada", () => {
    expect(cotaConfirmada(ex(), [])).toBe(false);
    expect(cotaConfirmada(ex({ regras: { confirmado: { cota: "x" } } }), [])).toBe(true);
    expect(cotaConfirmada(ex(), [norma("loa", undefined, true)])).toBe(true);
  });
});
