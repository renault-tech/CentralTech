import ExcelJS from "exceljs";
import { zipSync, strToU8 } from "fflate";
import { describe, expect, it } from "vitest";

import { lerCsv, lerXlsx, listarZip, nomeDoCabecalho, tipoDoArquivo } from "@/lib/modulo/previa-arquivo";

describe("previa-arquivo", () => {
  it("tipo e nome do arquivo", () => {
    expect(tipoDoArquivo("a.XLSX")).toBe("xlsx");
    expect(tipoDoArquivo("x", "application/pdf")).toBe("pdf");
    expect(nomeDoCabecalho('attachment; filename="emendas-2026.xlsx"', "x")).toBe("emendas-2026.xlsx");
    expect(nomeDoCabecalho("inline; filename*=UTF-8''atesto%20E001.pdf", "x")).toBe("atesto E001.pdf");
    expect(nomeDoCabecalho(null, "padrao.csv")).toBe("padrao.csv");
  });

  it("lê o CSV da plataforma", () => {
    const t = '﻿Nome;Valor\r\n"A; B";"diz ""oi"""\r\nC;1,5\r\n';
    expect(lerCsv(t)).toEqual([["Nome", "Valor"], ["A; B", 'diz "oi"'], ["C", "1,5"]]);
  });

  it("lê um .xlsx gerado pelo ExcelJS (textos, números e várias abas)", async () => {
    const wb = new ExcelJS.Workbook();
    const a = wb.addWorksheet("Emendas");
    a.addRow(["Nº", "Objeto", "Valor"]);
    a.addRow([1, "Compra & venda <ok>", 1234.5]);
    wb.addWorksheet("Resumo").addRow(["Total", 2]);
    const bytes = new Uint8Array(await wb.xlsx.writeBuffer());
    const abas = lerXlsx(bytes);
    expect(abas.map((x) => x.nome)).toEqual(["Emendas", "Resumo"]);
    expect(abas[0].linhas).toEqual([["Nº", "Objeto", "Valor"], ["1", "Compra & venda <ok>", "1234.5"]]);
    expect(abas[0].totalLinhas).toBe(2);
    expect(abas[1].linhas).toEqual([["Total", "2"]]);
  });

  it("lista o conteúdo de um .zip", () => {
    const z = zipSync({ "feedback.md": strToU8("oi"), "anexos/1.png": new Uint8Array(5) });
    expect(listarZip(z).sort((x, y) => x.nome.localeCompare(y.nome))).toEqual([{ nome: "anexos/1.png", tamanho: 5 }, { nome: "feedback.md", tamanho: 2 }]);
  });
});
