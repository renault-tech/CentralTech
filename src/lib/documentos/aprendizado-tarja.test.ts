import { describe, expect, it } from "vitest";
import { aplicarAprendizado, chaveDeAprendizado, decisaoAprendida, registrarDecisao, type Memoria } from "./aprendizado-tarja";
import type { Tarja } from "./tarja";

const t = (texto: string, tipo: Tarja["tipo"] = "texto"): Tarja => ({ id: "x", pagina: 1, caixa: { x: 0, y: 0, w: 0.1, h: 0.1 }, tipo, texto, ativa: false, revisar: true });

describe("aprendizado de tarja", () => {
  it("só decide sozinha depois de duas decisões no mesmo sentido", () => {
    const k = chaveDeAprendizado(t("Maria Souza"))!;
    let m: Memoria = {};
    expect(decisaoAprendida(m, k)).toBeNull();
    m = registrarDecisao(m, k, false);
    expect(decisaoAprendida(m, k)).toBeNull();
    m = registrarDecisao(m, k, false);
    expect(decisaoAprendida(m, k)).toBe("ignorar");
  });
  it("decisões divididas continuam perguntando", () => {
    const k = chaveDeAprendizado(t("Maria Souza"))!;
    let m: Memoria = {};
    m = registrarDecisao(registrarDecisao(m, k, true), k, false);
    expect(decisaoAprendida(m, k)).toBeNull();
  });
  it("a chave ignora acento, caixa e pontuação", () => {
    expect(chaveDeAprendizado(t("JOSÉ  da Silva."))).toBe(chaveDeAprendizado(t("jose da silva")));
  });
  it("aplica o aprendido às sugestões novas e marca como aprendidas", () => {
    const k = chaveDeAprendizado(t("(32) 3421-0000", "telefone"))!;
    let m: Memoria = {};
    m = registrarDecisao(registrarDecisao(m, k, false), k, false);
    const [a, b] = aplicarAprendizado(m, [t("(32) 3421-0000", "telefone"), t("(32) 99999-0000", "telefone")]);
    expect(a).toMatchObject({ ativa: false, revisar: false, aprendida: "ignorar" });
    expect(b.revisar).toBe(true);
  });
  it("tarja aprendida entra aplicada", () => {
    const k = chaveDeAprendizado(t("123.456.789-09", "cpf"))!;
    const m = registrarDecisao(registrarDecisao({}, k, true), k, true);
    expect(aplicarAprendizado(m, [t("123.456.789-09", "cpf")])[0]).toMatchObject({ ativa: true, revisar: false, aprendida: "tarjar" });
  });
});
