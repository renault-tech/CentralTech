import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import { cruzar, type LinhaDevolutiva } from "@/lib/emendas/ciclo/cruzamento";
import { avaliacoesARefazer, marcaDaPlanilha, planilhaDaMarca, planilhasEmUso } from "@/lib/emendas/ciclo/planilha-em-uso";
import type { LinhaRemessa } from "@/lib/emendas/ciclo/pre-avaliacao";
import { lerPlanilha } from "@/lib/emendas/importacao/planilha";

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", DEV = "33333333-3333-4333-8333-333333333333";
const camara = (id: string, situacao: "vigente" | "substituida") => ({ id, origem: "camara" as const, situacao, camara_id: null });
const devolutiva = (camara_id: string, id = DEV) => ({ id, origem: "devolutiva" as const, situacao: "vigente" as const, camara_id });

describe("troca da planilha da Câmara", () => {
  it("a devolutiva vale enquanto a planilha com que foi comparada for a vigente", () => {
    const antes = planilhasEmUso([devolutiva(A), camara(A, "vigente")]);
    expect(antes).toMatchObject({ camara: { id: A }, devolutiva: { id: DEV }, devolutivaAnterior: null, trocada: false });
    const depois = planilhasEmUso([camara(B, "vigente"), devolutiva(A), camara(A, "substituida")]);
    expect(depois).toMatchObject({ camara: { id: B }, devolutiva: null, devolutivaAnterior: { id: DEV }, trocada: true });
    const refeita = planilhasEmUso([devolutiva(B), camara(B, "vigente"), camara(A, "substituida")]);
    expect(refeita).toMatchObject({ devolutiva: { camara_id: B }, devolutivaAnterior: null });
  });
  it("sem planilha da Câmara não há devolutiva em uso, e a que não diz de onde veio não vale", () => {
    expect(planilhasEmUso([devolutiva(A)]).devolutiva).toBeNull();
    expect(planilhasEmUso([camara(A, "vigente"), { ...devolutiva(A), camara_id: null }]).devolutiva).toBeNull();
  });
  it("das avaliações antigas, mostra a última de cada área que ainda não foi refeita e só de emenda que continua na planilha", () => {
    const av = (numero: number, area: "secretarias" | "procuradoria", avaliado_em: string) => ({ numero, area, avaliado_em });
    const antigas = [av(1, "procuradoria", "2027-01-02"), av(1, "procuradoria", "2027-01-05"), av(1, "secretarias", "2027-01-02"), av(9, "secretarias", "2027-01-02")];
    expect(avaliacoesARefazer([{ numero: 1, area: "secretarias" }], antigas, new Set([1, 2]))).toEqual([av(1, "procuradoria", "2027-01-05")]);
  });
  it("o caso do alerta: valor e impedimento antigos não passam por cima da planilha nova", () => {
    const linha = (x: Partial<LinhaDevolutiva>) => ({ numero: 1, numero_vereador: 1, vereador_numero: 1, vereador_nome: "Ana", objeto: "Obra", descricao: "Obra", valor: 1000, beneficiario: "Escola", unidade_codigo: "02.01", unidade_nome: "Educação", saude: false, funcional: null, natureza: null, dotacao_texto: null, ficha: null, ...x }) as LinhaDevolutiva & LinhaRemessa;
    const daDevolutivaAntiga = [linha({ valor: 800, impedimento: true, justificativa: "Objeto vedado por lei" })];
    const nova = [linha({ valor: 2000 })];
    // como era: a devolutiva antiga vencia
    expect(cruzar(nova, daDevolutivaAntiga).linhas[0]).toMatchObject({ situacao: "impedida", final: { valor: 800 } });
    // como é: só entra o que pertence à planilha vigente
    const uso = planilhasEmUso([camara(B, "vigente"), devolutiva(A), camara(A, "substituida")]);
    expect(cruzar(nova, uso.devolutiva ? daDevolutivaAntiga : null, []).linhas[0]).toMatchObject({ situacao: "mantida", impedimento: null, final: { valor: 2000 } });
  });
  it("a planilha baixada leva a marca de onde saiu e ela volta na leitura; arquivo sem marca segue sem conferência", async () => {
    const wb = new ExcelJS.Workbook();
    wb.keywords = marcaDaPlanilha(A);
    const ws = wb.addWorksheet("Devolutiva");
    ws.addRow(["Emenda", "ID", "Vereador", "Descrição", "Valor", "Destinação", "Dotação a acrescentar", "Secretaria", "Saúde"]);
    const lida = await lerPlanilha((await wb.xlsx.writeBuffer()) as ArrayBuffer);
    expect(planilhaDaMarca(lida.marca)).toBe(A);
    expect(planilhaDaMarca(null)).toBeNull();
    expect(planilhaDaMarca("orçamento; saúde")).toBeNull();
  });
});
