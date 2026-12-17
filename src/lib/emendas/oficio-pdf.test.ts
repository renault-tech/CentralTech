import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { enquadramentoPadrao, montarOficioCamara, type DadosOficioCamara } from "./oficio-camara";
import { gerarPdfOficioCamara } from "./oficio-camara-pdf";
import { montarFundamento, motivosDoOficio } from "./oficio-fundamento";

const base: DadosOficioCamara = {
  numero: 7,
  ano: 2026,
  emitidoEm: "2026-12-17",
  vereador: "Giovanni Gropo Toledo",
  vereadora: false,
  emenda: { numero: 70, ano: 2026, valor: 11000, objeto: "Reforço da dotação para equipamentos e material permanente para o Horto Florestal.", beneficiario: "Instituto Estadual de Florestas – IEF" },
  fundamento: "O IEF é autarquia estadual: não é organização da sociedade civil (Lei nº 13.019/2014, art. 2º, I) e não pode firmar termo de fomento. Impedimento apurado em 11/12/2026 (Ofício nº 136/2026 – SAMA) e reconhecido pela Procuradoria-Geral do Município (Parecer nº 878/2026)",
  enquadramento: "Lei Orgânica, art. 211, § 1º, I e XIV; LDO 2026, art. 48, § 2º, VI e VIII",
};

describe("ofício final do impedimento (à Câmara)", () => {
  it("monta o texto do modelo aprovado, sem tratar de remanejamento", () => {
    const c = montarOficioCamara(base);
    expect(c.numero).toBe("007/2026");
    expect(c.data).toBe("Cataguases, 17 de dezembro de 2026.");
    expect(c.destinatario).toEqual(["À CÂMARA MUNICIPAL DE CATAGUASES", "Ao Excelentíssimo Senhor Vereador Giovanni Gropo Toledo"]);
    expect(c.assunto).toBe("Assunto: Emenda Impositiva nº 70/2026 — impedimento de ordem técnica insuperável.");
    expect(c.paragrafos[0].replace(/\u00a0/g, " ")).toContain("(Vereador Giovanni Gropo Toledo; R$ 11.000,00; Reforço da dotação para equipamentos e material permanente para o Horto Florestal, a favor de Instituto Estadual de Florestas – IEF)");
    expect(c.paragrafos[1].endsWith(".")).toBe(true);
    expect(c.paragrafos[2]).toBe("Enquadramento: Lei Orgânica, art. 211, § 1º, I e XIV; LDO 2026, art. 48, § 2º, VI e VIII. Não há prazo para o empenho até 31/12/2026. A programação deixa de ser de execução obrigatória (Lei Orgânica, art. 98, § 13).");
    expect(c.paragrafos.join(" ").toLowerCase()).not.toContain("remaneja");
    expect(c.manifestacao.vereador).toBe("Giovanni Gropo Toledo");
    expect(c.manifestacao.texto).toContain("Emenda Impositiva nº 70/2026");
  });
  it("usa o tratamento no feminino quando for vereadora", () => {
    const c = montarOficioCamara({ ...base, vereadora: true, vereador: "Ana Exemplo" });
    expect(c.destinatario[1]).toBe("À Excelentíssima Senhora Vereadora Ana Exemplo");
    expect(c.paragrafos[0]).toContain("(Vereadora Ana Exemplo;");
  });
  it("sugere o enquadramento por tipo", () => {
    expect(enquadramentoPadrao("legal", 2026)).toBe("Lei Orgânica, art. 211, § 1º, XII e XIV; LDO 2026, art. 48, § 2º, VIII.");
    expect(enquadramentoPadrao("tecnico", 2026)).toBe("Lei Orgânica, art. 211, § 1º, XIV; LDO 2026, art. 48, § 2º, VIII.");
  });
  it("gera PDF de uma página com a ciência do vereador (e amostra quando PDF_AMOSTRA está definido)", () => {
    const pdf = gerarPdfOficioCamara(montarOficioCamara(base));
    expect(String.fromCharCode(...pdf.slice(0, 4))).toBe("%PDF");
    const paginas = (Buffer.from(pdf).toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    expect(paginas).toBe(1);
    if (process.env.PDF_AMOSTRA) writeFileSync(`${process.env.PDF_AMOSTRA}/oficio-camara.pdf`, pdf);
  });
  it("o fundamento automático também cabe em uma página", () => {
    const fundamento = montarFundamento({ tipo: "legal", secretaria: "Agricultura e Meio Ambiente", entidade: "Instituto Estadual de Florestas – IEF", justificativa: "Entidade não respondeu dentro do prazo.", motivoNaoRegularizado: null, diligencias: [{ data: "2026-11-20", descricao: "reunião com a entidade para esclarecer as exigências da documentação" }, { data: "2026-11-27", descricao: "novo prazo de dez dias concedido por ofício" }], documento: { data: "2026-12-11", numero: "136/2026", rotulo: "Ofício" }, parecer: { data: "2026-12-16", numero: "878/2026" }, resposta: "sem_resposta" });
    const pdf = gerarPdfOficioCamara(montarOficioCamara({ ...base, fundamento }));
    expect((Buffer.from(pdf).toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
  });
  it("fundamento com os quatro obstáculos do ofício real da emenda 70 cabe em uma página", () => {
    const itens = "a) Incompatibilidade jurídica do beneficiário: o Instituto Estadual de Florestas (IEF) é autarquia da Administração Pública Estadual. Por isso, não se enquadra no conceito de OSC;\nb) Incompatibilidade da classificação orçamentária: a emenda foi aprovada no elemento 4.4.50.42, cuja modalidade de aplicação (50) se destina exclusivamente a transferências a instituições privadas sem fins lucrativos;\nc) Manifestação do beneficiário: consultados, os representantes do IEF no Município informaram que a autarquia não recebe repasses financeiros dessa natureza;\nd) Ausência de alternativa no exercício: executar o objeto por outro meio exigiria mudar o objeto e a classificação da despesa.";
    const fundamento = montarFundamento({ tipo: "legal", secretaria: null, entidade: "Instituto Estadual de Florestas – IEF", justificativa: "x", motivoNaoRegularizado: null, diligencias: [], documento: { data: "2026-12-11", numero: "136/2026", rotulo: "Ofício" }, parecer: { data: "2026-12-16", numero: "878/2026" }, resposta: null, autor: "Secretaria de Agricultura e Meio Ambiente", motivos: motivosDoOficio(itens), conclusaoParecer: "impedimento_tecnico" });
    const pdf = gerarPdfOficioCamara(montarOficioCamara({ ...base, fundamento }));
    expect((Buffer.from(pdf).toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
    if (process.env.PDF_AMOSTRA) writeFileSync(`${process.env.PDF_AMOSTRA}/oficio-70-real.pdf`, pdf);
  });
});
