import { describe, expect, it } from "vitest";

import { autorDoDocumento, conclusaoDoParecer, incisosDaLdo, montarFundamento, motivosDoOficio, nomeDaSecretaria, numeroDeDocumento, pedidoDeDesistencia, respostaDoTexto, type FatosDoOficio } from "./oficio-fundamento";

// Trechos reais (OCR do Drive) dos documentos das emendas 70, 67 e 62.
const OFICIO_70 = `CATAGUASES\n\nPREFEITURA\n\nSECRETARIA DE\n\nAGRICULTURA E MEIO AMBIENTE\n\nCataguases, 11 de dezembro 2026\n\nOFÍCIO N° 136/2026\n\nAo Gabinete da Prefeitura\n\nAo adotar as providências necessárias à execução da emenda, verificou-se que o repasse não pode ser realizado na forma aprovada, pelos seguintes motivos:\n\na) Incompatibilidade jurídica do beneficiário: o Instituto Estadual de Florestas (IEF) é autarquia da Administração Pública Estadual. Por isso, não se enquadra no conceito de Organização da Sociedade Civil do art. 2º, I, da Lei Federal n.º 13.019/2014 e não pode celebrar termo de fomento ou de colaboração com o Município;\n\nb) Incompatibilidade da classificação orçamentária: a emenda foi aprovada no elemento 4.4.50.42, cuja modalidade de aplicação (50) se destina exclusivamente a transferências a instituições privadas sem fins lucrativos. Trata-se de impedimento de ordem técnica previsto no art. 48, § 2º, VI, da LDO 2026;\n\nc) Manifestação do beneficiário: consultados, os representantes do IEF no Município informaram que a autarquia não recebe repasses financeiros dessa natureza;\n\nd) Ausência de alternativa no exercício: executar o objeto por outro meio exigiria mudar o objeto. Além disso, o tempo que resta não permitiria concluir a execução em 2026 (art. 48, § 2º, VIII).\n\nAssim, nos termos do art. 48, caput e §§ 1° e 2°, VI e VIII, da Lei de Diretrizes Orçamentárias de 2026, fica caracterizado impedimento.`;
const OFICIO_67 = `CATAGUASES PREFEITURA\n\nOFICIO N° 768/2026\n\nSECRETARIA DE ADMINISTRAÇÃO\n\nÀ Entidade Colinas Esporte Clube\n\nCataguases-MG 02 de dezembro de 2026.\n\nvimos solicitar a essa entidade que encaminhe a esta Secretaria documento formalizando a desistência do recurso, conforme informado anteriormente de forma verbal.\n\nDiante do exposto, solicitamos que seja encaminhado, no prazo de até 48 (quarenta e oito) horas, o respectivo oficio de desistência.`;
const PARECER_70 = `PARECER JURÍDICO N° 878/2026\n\nEMENTA: ... DESISTÊNCIA ...\n\n3. CONCLUSÃO\n\nd) Pelo reconhecimento de impedimento de ordem técnica insuperável, nos termos do art. 48 da Lei Municipal nº 5.138/2025 e do art. 211, § 1º, da Lei Orgânica Municipal;`;
const PARECER_67 = `PARECER JURÍDICO N° 863/2026\n\nConforme anexo ao ofício, não houve resposta da OSC às solicitações enviadas pela Administração.\n\n3. CONCLUSÃO\n\nI - É juridicamente possível reconhecer a desistência do Colinas Esporte Clube.`;

const base: FatosDoOficio = { tipo: "legal", secretaria: "Esporte", entidade: "Colinas Esporte Clube", justificativa: "Entidade não respondeu dentro do prazo.", motivoNaoRegularizado: null, diligencias: [], documento: { data: "2026-12-02", numero: "768/2026", rotulo: "Ofício" }, parecer: { data: "2026-12-14", numero: "863/2026" }, resposta: "sem_resposta" };

describe("leitura dos documentos reais", () => {
  it("números, autor, motivos, pedido, conclusão e incisos", () => {
    expect(numeroDeDocumento(OFICIO_70, ["oficio"])).toEqual({ rotulo: "Ofício", numero: "136/2026" });
    expect(numeroDeDocumento(OFICIO_67, ["oficio"])?.numero).toBe("768/2026");
    expect(numeroDeDocumento(PARECER_70, ["parecer"])).toEqual({ rotulo: "Parecer", numero: "878/2026" });
    expect(autorDoDocumento(OFICIO_70)).toBe("Secretaria de Agricultura e Meio Ambiente");
    expect(autorDoDocumento(OFICIO_67)).toBe("Secretaria de Administração");
    const m = motivosDoOficio(OFICIO_70);
    expect(m.map((x) => x.titulo)).toEqual(["incompatibilidade jurídica do beneficiário", "incompatibilidade da classificação orçamentária", "manifestação do beneficiário", "ausência de alternativa no exercício"]);
    expect(m[0].frase).toContain("é autarquia da Administração Pública Estadual");
    expect(motivosDoOficio(OFICIO_67)).toEqual([]);
    expect(pedidoDeDesistencia(OFICIO_67)).toEqual({ prazo: "48 (quarenta e oito) horas" });
    expect(pedidoDeDesistencia(OFICIO_70)).toBeNull();
    expect(conclusaoDoParecer(PARECER_70)).toBe("impedimento_tecnico");
    expect(conclusaoDoParecer(PARECER_67)).toBe("desistencia");
    expect(incisosDaLdo(OFICIO_70)).toBe("VI e VIII");
    expect(incisosDaLdo("nos termos do art. 48, caput e §§ 1° e 2°, VI e VIII, da LDO")).toBe("VI e VIII");
    expect(respostaDoTexto(PARECER_67)).toBe("sem_resposta");
  });
});

describe("fundamento do ofício", () => {
  it("emenda 67: pedido de desistência sem resposta, parecer reconhece a desistência", () => {
    const t = montarFundamento({ ...base, autor: "Secretaria de Administração", pediuDesistencia: { prazo: "48 (quarenta e oito) horas" }, conclusaoParecer: "desistencia" });
    expect(t).toBe("Conforme o Ofício nº 768/2026, datado de 02/12/2026, da Secretaria de Administração, solicitou-se à entidade Colinas Esporte Clube, no prazo de 48 (quarenta e oito) horas, a formalização da desistência do recurso. Não houve resposta da entidade Colinas Esporte Clube no prazo concedido. A Procuradoria-Geral do Município, no Parecer Jurídico nº 863/2026, de 14/12/2026, opinou pelo reconhecimento da desistência da entidade.");
  });
  it("emenda 70: usa os obstáculos do ofício da secretaria", () => {
    const t = montarFundamento({ ...base, entidade: "Instituto Estadual de Florestas", resposta: null, documento: { data: "2026-12-11", numero: "136/2026", rotulo: "Ofício" }, parecer: { data: "2026-12-16", numero: "878/2026" }, autor: "Secretaria de Agricultura e Meio Ambiente", motivos: motivosDoOficio(OFICIO_70), conclusaoParecer: "impedimento_tecnico" });
    expect(t).toContain("Conforme o Ofício nº 136/2026, datado de 11/12/2026, da Secretaria de Agricultura e Meio Ambiente, foram apontados os seguintes obstáculos à execução da emenda: incompatibilidade jurídica do beneficiário (o Instituto Estadual de Florestas (IEF) é autarquia");
    expect(t).toContain("A Procuradoria-Geral do Município, no Parecer Jurídico nº 878/2026, de 16/12/2026, reconheceu o impedimento de ordem técnica insuperável.");
    expect(t).not.toContain("Não houve resposta");
  });
  it("sem leitura dos documentos, usa só o cadastro e não inventa", () => {
    const t = montarFundamento({ ...base, resposta: null, justificativa: "Manifestação da Entidade", tipo: "recusa", documento: { data: "2026-12-08" }, parecer: null });
    expect(t).toBe("Conforme o documento, datado de 08/12/2026, a entidade Colinas Esporte Clube manifestou formalmente a recusa da emenda.");
    const l = montarFundamento({ ...base, resposta: null, justificativa: "CONFORME OFICIO DE N. 136/2026 - EMENDA IMPOSITIVA 70/2026.", parecer: null });
    expect(l).toContain("não consta dos autos manifestação da entidade capaz de sanar a pendência");
  });
  it("caixa alta vira minúscula e diligências entram", () => {
    const t = montarFundamento({ ...base, tipo: "tecnico", resposta: null, justificativa: "IMPOSSIBILIDADE DE CUMPRIMENTO, LICITAÇÃO FRUSTRADA", diligencias: [{ data: "2026-11-20", descricao: "reunião com a entidade." }], parecer: null });
    expect(t).toContain("impedimento de ordem técnica: impossibilidade de cumprimento, licitação frustrada.");
    expect(t).toContain("em 20/11/2026, reunião com a entidade.");
  });
  it("nome da secretaria", () => {
    expect(nomeDaSecretaria("Saúde")).toBe("Secretaria de Saúde");
    expect(nomeDaSecretaria("Gabinete")).toBe("Gabinete");
  });
});
