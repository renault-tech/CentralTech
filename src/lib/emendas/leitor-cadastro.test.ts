import { describe, expect, it } from "vitest";

import { contaDoTexto, declaraAlteracaoDeVigencia, gestoresDoTexto, lerCadastro, mesmaConta, vigenciaDoTexto } from "@/lib/emendas/leitor-cadastro";

describe("leitor de cadastro", () => {
  it("lê a conta quando é única", () => {
    expect(contaDoTexto("A OSC abrirá conta específica na Caixa Econômica Federal, Agência 0108, Conta Corrente nº 568634733-2, para os recursos.")).toBe("Caixa Econômica Federal, Agência 0108, Conta Corrente nº 568634733-2");
  });
  it("não devolve conta ambígua", () => {
    expect(contaDoTexto("Banco Sicredi agência 0101 conta corrente 123456-7. Caixa Econômica Federal agência 0108 conta corrente 568634733-2.")).toBeNull();
  });
  it("lê a vigência com as duas datas", () => {
    expect(vigenciaDoTexto("A vigência da parceria será de 01/07/2026 a 30/06/2027.")).toEqual({ inicio: "2026-07-01", fim: "2027-06-30" });
    expect(vigenciaDoTexto("vigência de 1º de julho de 2026 até 30 de junho de 2027")).toEqual({ inicio: "2026-07-01", fim: "2027-06-30" });
  });
  it("ignora vigência sem as duas datas ou invertida", () => {
    expect(vigenciaDoTexto("vigência de 12 meses a partir da assinatura")).toBeNull();
    expect(vigenciaDoTexto("vigência de 30/06/2027 a 01/07/2026")).toBeNull();
  });
  it("separa gestor da Prefeitura e da entidade pelo papel", () => {
    const t = "Gestor da parceria pela administração pública: Daniel Maciel da Silva, matrícula 123. Gestor da organização da sociedade civil: Rosemary Mendonça Dias da Cruz Prata, CPF 000.";
    expect(gestoresDoTexto(t)).toEqual({ pmc: "Daniel Maciel da Silva", osc: "Rosemary Mendonça Dias da Cruz Prata" });
  });
  it("lê o gestor escrito como \"pela entidade o Sr. Nome, brasileiro\" (termo da emenda 180)", () => {
    const t =
      "3.1 - A presente parceria terá como gestor pela Administração Municipal o Sr. Lorran Gouvea Lessa, Gestor Financeiro e Orçamentário da Secretaria, conforme Portaria nº 386/2026. " +
      "3.2 - A presente parceria terá como gestor pela entidade o Sr. José Miguel de Castro de Barros, brasileiro, portador do RG n.º inscrito no CPF sob o n.º , conforme declaração anexada.";
    expect(gestoresDoTexto(t)).toEqual({ pmc: "Lorran Gouvea Lessa", osc: "José Miguel de Castro de Barros" });
  });
  it("não adivinha o papel do gestor", () => {
    expect(gestoresDoTexto("Gestor: Fulano de Tal, designado.")).toEqual({ pmc: null, osc: null });
  });
  it("extrato só traz a data de publicação", () => {
    const l = lerCadastro("Extrato do termo de fomento nº 070/2026. Jornal Cataguases, edição de 22 de novembro de 2026. Conta Caixa Econômica Federal agência 0108 conta 111111-1", "extrato");
    expect(l.dataPublicacaoExtrato).toBe("2026-11-22");
    expect(l.contaBancaria).toBeNull();
  });
  it("aditivo não propõe nº do termo", () => {
    expect(lerCadastro("Termo de fomento nº 070/2026. Caixa Econômica Federal, Agência 0108, Conta Corrente nº 568634733-2.", "termo_aditivo").numeroTermo).toBeNull();
  });
  it("compara contas pelos dígitos, ignorando zeros à esquerda e formato", () => {
    expect(mesmaConta("Caixa Econômica Federal, Agência: 0108 e Conta Corrente nº 000563063033-0", "Caixa Econômica Federal, Agência 0108, Conta Corrente nº 563063033-0")).toBe(true);
    expect(mesmaConta("Sicredi ag 0101 conta 123456-7", "Caixa Econômica Federal, Agência 0108, Conta Corrente nº 568634733-2")).toBe(false);
  });
});

describe("declaraAlteracaoDeVigencia", () => {
  it("reconhece prorrogação e alteração expressas", () => {
    expect(declaraAlteracaoDeVigencia("CLÁUSULA PRIMEIRA – Fica prorrogada a vigência do Termo de Fomento até 31/12/2027.")).toBe(true);
    expect(declaraAlteracaoDeVigencia("O presente aditivo altera o prazo de vigência para 18 meses.")).toBe(true);
    expect(declaraAlteracaoDeVigencia("A parceria passa a vigorar até 30/06/2028.")).toBe(true);
  });
  it("documento saneador que só repete a vigência não altera", () => {
    expect(declaraAlteracaoDeVigencia("Vigência: 01/09/2026 a 01/09/2027. Conta corrente no Banco do Brasil, ag. 1234.")).toBe(false);
    expect(declaraAlteracaoDeVigencia("O presente termo aditivo altera a conta bancária da parceria. Vigência de 12 meses.")).toBe(false);
  });
});
