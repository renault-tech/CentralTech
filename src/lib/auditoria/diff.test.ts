import { describe, expect, it } from "vitest";

import { identificacao, mudancas, textoDoValor } from "./diff";

describe("mudancas", () => {
  it("UPDATE mostra só o que mudou, sem colunas de ruído", () => {
    const m = mudancas("UPDATE", { id: "1", nome: "A", valor: 10, atualizado_em: "x" }, { id: "1", nome: "B", valor: 10, atualizado_em: "y" });
    expect(m).toEqual([{ campo: "nome", antes: "A", depois: "B" }]);
  });
  it("INSERT lista os campos preenchidos e DELETE os que existiam", () => {
    expect(mudancas("INSERT", null, { id: "1", nome: "A", obs: null }).map((x) => x.campo)).toEqual(["nome"]);
    expect(mudancas("DELETE", { id: "1", nome: "A", obs: "" }, null)).toEqual([{ campo: "nome", antes: "A", depois: undefined }]);
  });
  it("compara objetos pelo conteúdo", () => {
    expect(mudancas("UPDATE", { x: { a: 1 } }, { x: { a: 1 } })).toEqual([]);
  });
});

describe("identificacao e textoDoValor", () => {
  it("usa número, placa ou nome do registro", () => {
    expect(identificacao(null, { numero: 38, nome: "x" })).toBe("nº 38");
    expect(identificacao({ placa: "ABC-1234" }, null)).toBe("ABC-1234");
    expect(identificacao({ foo: 1 }, null)).toBeNull();
  });
  it("vazio, sim/não e corte", () => {
    expect(textoDoValor(null)).toBe("vazio");
    expect(textoDoValor(false)).toBe("não");
    expect(textoDoValor("a".repeat(10), 5)).toBe("aaaa…");
  });
});
