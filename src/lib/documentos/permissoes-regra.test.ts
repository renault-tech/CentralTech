import { describe, expect, it } from "vitest";

import { padraoDoPerfil, resolverPermissoes } from "@/lib/documentos/permissoes-regra";

describe("permissões de documentos", () => {
  it("padrão por perfil", () => {
    expect(padraoDoPerfil("gestor")).toEqual({ enviar: true, analisar: true, excluir: false });
    expect(padraoDoPerfil("operador")).toEqual({ enviar: true, analisar: false, excluir: false });
    expect(padraoDoPerfil("consulta")).toEqual({ enviar: false, analisar: false, excluir: false });
    expect(padraoDoPerfil(null)).toEqual({ enviar: false, analisar: false, excluir: false });
  });
  it("ajuste por pessoa vence o padrão", () => {
    expect(resolverPermissoes("operador", { pode_enviar: false, pode_analisar: true })).toEqual({ enviar: false, analisar: true, excluir: false });
    expect(resolverPermissoes("gestor", { pode_enviar: null, pode_analisar: false })).toEqual({ enviar: true, analisar: false, excluir: false });
  });
  it("administrador nunca perde", () => {
    expect(resolverPermissoes("admin", { pode_enviar: false, pode_analisar: false })).toEqual({ enviar: true, analisar: true, excluir: true });
  });
});
