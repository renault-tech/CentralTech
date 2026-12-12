import { describe, expect, it } from "vitest";

import { autorDoRegistro, resumoDasMudancas, tabelaDeAuditoria, textoDosFiltros } from "./relatorio";
import type { RegistroAuditoria } from "@/lib/auditoria/tipos";

const base: RegistroAuditoria = {
  chave: "emendas:1", modulo: "emendas", tabela: "execucao", registroId: "abc", acao: "UPDATE", usuarioId: "u1", usuarioNome: "Maria",
  origem: "tela", motivo: null, em: "2026-12-12T15:30:00Z", antes: { gestor_prefeitura: "A" }, depois: { gestor_prefeitura: "B" },
};

describe("relatório de auditoria", () => {
  it("monta uma linha por alteração com pessoa, módulo e mudança", () => {
    const t = tabelaDeAuditoria([base]);
    expect(t.colunas).toHaveLength(t.linhas[0].length);
    expect(t.linhas[0][1]).toBe("Maria");
    expect(t.linhas[0][2]).toBe("Emendas");
    expect(String(t.linhas[0][8])).toContain("→");
    expect(String(t.linhas[0][0])).toContain("12:30");
  });
  it("nomeia quem agiu quando não há pessoa", () => {
    expect(autorDoRegistro({ usuarioNome: null, origem: "agendador" })).toBe("Rotina automática");
    expect(autorDoRegistro({ usuarioNome: null, origem: null })).toBe("Sem autor registrado");
  });
  it("avisa quando só mudaram datas de controle", () => {
    expect(resumoDasMudancas({ ...base, antes: { atualizado_em: "1" }, depois: { atualizado_em: "2" } })).toContain("Sem diferença");
  });
  it("descreve os filtros", () => {
    expect(textoDosFiltros({})).toContain("Sem filtros");
    expect(textoDosFiltros({ modulo: "frotas", de: "2026-12-01" })).toBe("Módulo: Frotas · De: 01/12/2026");
  });
});
