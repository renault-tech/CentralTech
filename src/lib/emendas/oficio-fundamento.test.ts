import { describe, expect, it } from "vitest";

import { montarFundamento, nomeDaSecretaria, numeroDeDocumento, respostaDoTexto, type FatosDoOficio } from "./oficio-fundamento";

const base: FatosDoOficio = { tipo: "legal", secretaria: "Agricultura e Meio Ambiente", entidade: "Associação X", justificativa: "Entidade não respondeu dentro do prazo de acordo com o oficio em anexo.", motivoNaoRegularizado: "Entidade não entregou documentação necessária exigida no prazo legal", diligencias: [], documento: { data: "2026-12-11", numero: "241/2026", rotulo: "Memorando" }, parecer: { data: "2026-12-16", numero: null }, resposta: "sem_resposta" };

describe("fundamento do ofício", () => {
  it("falta de resposta só é afirmada quando consta", () => {
    expect(montarFundamento(base)).toBe("Conforme o Memorando nº 241/2026, datado de 11/12/2026, da Secretaria de Agricultura e Meio Ambiente, a entidade Associação X foi notificada a apresentar a documentação exigida e não respondeu no prazo concedido. A Procuradoria-Geral do Município manifestou-se em 16/12/2026.");
    const sem = montarFundamento({ ...base, resposta: null, justificativa: "Manifestação da Entidade" });
    expect(sem).toContain("não consta dos autos manifestação da entidade");
    expect(sem).not.toContain("não respondeu");
  });
  it("recusa e técnico", () => {
    expect(montarFundamento({ ...base, tipo: "recusa", resposta: "recusa", documento: { data: "2026-12-08" } })).toBe("Conforme o documento, datado de 08/12/2026, a entidade Associação X manifestou formalmente a recusa da emenda, no âmbito da Secretaria de Agricultura e Meio Ambiente. A Procuradoria-Geral do Município manifestou-se em 16/12/2026.");
    const t = montarFundamento({ ...base, tipo: "tecnico", resposta: null, justificativa: "Impossibilidade de cumprimento, processo de licitação frustrada.", motivoNaoRegularizado: "Não há prazo para regularização." });
    expect(t).toContain("impedimento de ordem técnica: impossibilidade de cumprimento, processo de licitação frustrada.");
    expect(t).not.toContain("Não há prazo");
  });
  it("caixa alta vira minúscula e diligências entram", () => {
    const t = montarFundamento({ ...base, tipo: "tecnico", resposta: null, justificativa: "IMPOSSIBILIDADE DE CUMPRIMENTO, LICITAÇÃO FRUSTRADA", motivoNaoRegularizado: null, diligencias: [{ data: "2026-11-20", descricao: "reunião com a entidade." }] });
    expect(t).toContain("impedimento de ordem técnica: impossibilidade de cumprimento, licitação frustrada.");
    expect(t).toContain("em 20/11/2026, reunião com a entidade.");
  });
  it("lê número de documento e resposta", () => {
    expect(numeroDeDocumento("Ofício nº 136/2026 - Emenda", ["oficio"])).toEqual({ rotulo: "Ofício", numero: "136/2026" });
    expect(numeroDeDocumento("MEMORANDO Nº 241/2026", ["memorando", "oficio"])?.numero).toBe("241/2026");
    expect(numeroDeDocumento("Parecer 12/2026", ["oficio"])).toBeNull();
    expect(respostaDoTexto("A entidade não respondeu ao ofício")).toBe("sem_resposta");
    expect(respostaDoTexto("houve desistência da entidade")).toBe("desistencia");
    expect(respostaDoTexto("texto qualquer")).toBeNull();
  });
  it("justificativa que só cita um documento não vira motivo", () => {
    expect(numeroDeDocumento("CONFORME OFICIO DE N. 136/2026 - EMENDA IMPOSITIVA 70/2026.", ["oficio"])?.numero).toBe("136/2026");
    const t = montarFundamento({ ...base, resposta: null, justificativa: "CONFORME OFICIO DE N. 136/2026 - EMENDA IMPOSITIVA 70/2026.", documento: { data: "2026-12-11", numero: "136/2026", rotulo: "Ofício" } });
    expect(t).toBe("Conforme o Ofício nº 136/2026, datado de 11/12/2026, da Secretaria de Agricultura e Meio Ambiente, foi constatado impedimento de ordem legal à execução da emenda pela entidade Associação X, e não consta dos autos manifestação da entidade capaz de sanar a pendência. A Procuradoria-Geral do Município manifestou-se em 16/12/2026.");
  });
  it("nome da secretaria", () => {
    expect(nomeDaSecretaria("Saúde")).toBe("Secretaria de Saúde");
    expect(nomeDaSecretaria("Gabinete")).toBe("Gabinete");
  });
});
