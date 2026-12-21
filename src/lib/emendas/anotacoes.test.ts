import { describe, expect, it } from "vitest";

import { ativaHoje, avisosPendentes, cienciaVale, complementoLido, contarPorEmenda, notaEmDia, partirCitacoesDeEmenda, notasDaTela, podeConcluirNota, podeVerCiencias, rotuloContagemNotas, ultimaAtividade, type AnotacaoVista } from "./anotacoes";

function nota(p: Partial<AnotacaoVista> = {}): AnotacaoVista {
  return {
    id: "n1", autorId: "eu", autorNome: "Eu", emendaId: null, emendaNumero: null, extras: [], texto: "t", cor: "amarelo", visibilidade: "todos",
    fixada: false, avisoEntrada: false, validade: null, criadaEm: "2026-12-10T10:00:00Z", concluidaEm: null, concluidaPorNome: null,
    complementos: [], ciencias: [], euLi: false, principalLida: false, souAutor: true, podeConcluir: true, veCiencias: true, ...p,
  };
}

describe("ciência", () => {
  it("vale quando é igual ou posterior à última atividade", () => {
    const n = { criadaEm: "2026-12-10T10:00:00Z", complementos: [{ criadoEm: "2026-12-11T10:00:00Z" }] };
    expect(ultimaAtividade(n)).toBe("2026-12-11T10:00:00Z");
    expect(cienciaVale(n, "2026-12-11T10:00:00Z")).toBe(true);
    expect(cienciaVale(n, "2026-12-10T12:00:00Z")).toBe(false); // complemento novo: o aviso volta
    expect(cienciaVale(n, null)).toBe(false);
  });
});

describe("validade", () => {
  it("sem validade vale sempre; com validade, até o fim do dia", () => {
    expect(ativaHoje(null, "2026-12-13")).toBe(true);
    expect(ativaHoje("2026-12-13", "2026-12-13")).toBe(true);
    expect(ativaHoje("2026-12-12", "2026-12-13")).toBe(false);
  });
});

describe("permissões da tela", () => {
  it("só o autor ou o administrador concluem", () => {
    expect(podeConcluirNota("a", "a", false)).toBe(true);
    expect(podeConcluirNota("a", "b", false)).toBe(false);
    expect(podeConcluirNota("a", "b", true)).toBe(true);
  });
  it("lista de ciências: autor e gestores", () => {
    expect(podeVerCiencias("a", "a", false)).toBe(true);
    expect(podeVerCiencias("a", "b", true)).toBe(true);
    expect(podeVerCiencias("a", "b", false)).toBe(false);
  });
});

describe("o que aparece sobre a tela", () => {
  const hoje = "2026-12-13";
  it("fixadas do autor em qualquer tela e as da emenda aberta; concluídas e vencidas ficam de fora", () => {
    const lista = [
      nota({ id: "fixa", fixada: true }),
      nota({ id: "alheia-fixa", fixada: true, autorId: "outro" }),
      nota({ id: "da-emenda", emendaId: "e1" }),
      nota({ id: "outra-emenda", emendaId: "e2" }),
      nota({ id: "concluida", emendaId: "e1", concluidaEm: "2026-12-12T00:00:00Z" }),
      nota({ id: "vencida", emendaId: "e1", validade: "2026-12-01" }),
    ];
    expect(notasDaTela(lista, "eu", "e1", hoje).map((n) => n.id).sort()).toEqual(["da-emenda", "fixa"]);
    expect(notasDaTela(lista, "eu", null, hoje).map((n) => n.id)).toEqual(["fixa"]);
  });
  it("avisos pendentes: só os sem ciência válida, dentro da validade", () => {
    const lista = [nota({ id: "a", avisoEntrada: true }), nota({ id: "b", avisoEntrada: true, euLi: true }), nota({ id: "c", avisoEntrada: true, validade: "2026-12-01" }), nota({ id: "d" })];
    expect(avisosPendentes(lista, hoje).map((n) => n.id)).toEqual(["a"]);
  });
  it("contagem por emenda ignora concluídas, vencidas e notas gerais", () => {
    const c = contarPorEmenda([
      { emendaId: "e1", concluidaEm: null, validade: null }, { emendaId: "e1", concluidaEm: null, validade: "2026-12-20" },
      { emendaId: "e1", concluidaEm: "x", validade: null }, { emendaId: null, concluidaEm: null, validade: null }, { emendaId: "e2", concluidaEm: null, validade: "2026-01-01" },
    ], hoje);
    expect(c).toEqual({ e1: 2 });
    expect(rotuloContagemNotas(1)).toBe("1 nota");
    expect(rotuloContagemNotas(2)).toBe("2 notas");
  });
});

describe("citações de emenda no texto", () => {
  const numeros = (t: string) => partirCitacoesDeEmenda(t).filter((p) => p.numero).map((p) => p.numero);
  it("reconhece emenda 18, Emendas nº 18, emenda n.º 18 e E18", () => {
    expect(numeros("ver emenda 18 e a E19; Emendas nº 20, emenda n.º 21")).toEqual([18, 19, 20, 21]);
  });
  it("não vira link: conjunção 'e 18', palavra terminada em E, número grande", () => {
    expect(numeros("itens e 18 e PRAZE18 e emenda 12345")).toEqual([]);
  });
  it("preserva o texto ao redor", () => {
    expect(partirCitacoesDeEmenda("cf. emenda 7.").map((p) => p.texto).join("")).toBe("cf. emenda 7.");
  });
});

describe("nota ligada a várias emendas", () => {
  it("aparece na tela e conta em cada emenda ligada", () => {
    const n = nota({ emendaId: "a", extras: [{ id: "b", numero: 2 }], autorId: "outro" });
    expect(notasDaTela([n], "eu", "b", "2026-12-21")).toHaveLength(1);
    expect(notasDaTela([n], "eu", "c", "2026-12-21")).toHaveLength(0);
    expect(contarPorEmenda([{ emendaId: "a", extras: ["b"], concluidaEm: null, validade: null }], "2026-12-21")).toEqual({ a: 1, b: 1 });
  });
});

describe("leitura individual das mensagens", () => {
  const c = { autorId: "outro", criadoEm: "2026-12-11T10:00:00Z" };
  it("lida quando é minha, quando marquei ou quando a ciência da nota veio depois dela", () => {
    // mensagem própria: só vale marcada (checklist), mesmo com ciência posterior
    expect(complementoLido({ ...c, autorId: "eu" }, "eu", false, "2026-12-12T00:00:00Z")).toBe(false);
    expect(complementoLido({ ...c, autorId: "eu" }, "eu", true, null)).toBe(true);
    expect(complementoLido(c, "eu", true, null)).toBe(true);
    expect(complementoLido(c, "eu", false, "2026-12-12T00:00:00Z")).toBe(true);
    expect(complementoLido(c, "eu", false, "2026-12-10T00:00:00Z")).toBe(false);
  });
  it("a nota só está em dia com a ciência dada e todas as mensagens lidas", () => {
    const n = { criadaEm: "2026-12-10T10:00:00Z", complementos: [{ lido: true }, { lido: false }] };
    expect(notaEmDia(n, "2026-12-10T11:00:00Z")).toBe(false);
    expect(notaEmDia({ ...n, complementos: [{ lido: true }] }, "2026-12-10T11:00:00Z")).toBe(true);
    expect(notaEmDia({ ...n, complementos: [] }, null)).toBe(false);
  });
});
