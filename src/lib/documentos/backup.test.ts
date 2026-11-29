import { describe, expect, it } from "vitest";

import { caminhoNoZip, lerManifesto, montarManifesto, planoDeImportacao } from "@/lib/documentos/backup";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base = (n: number) => ({
  id: id(n),
  emendaId: id(100 + n),
  emendaNumero: 20,
  ano: 2026,
  secretaria: "Saúde",
  tipo: "nota_fiscal",
  nome: `E020 - NOTA FISCAL ${n}.pdf`,
  pasta: "internos" as const,
  status: "aprovado",
  tamanho: 1000,
  enviadoEm: "2026-11-29T10:00:00Z",
});
const manifesto = () => montarManifesto({ geradoEm: "2026-11-29T12:00:00Z", contaOrigem: "a@x.com", arquivos: [base(1), base(2), base(3)], linksExternos: [] });

describe("manifesto do backup", () => {
  it("vai e volta pelo JSON", () => {
    const r = lerManifesto(JSON.stringify(manifesto()));
    expect(r.ok && r.manifesto.arquivos).toHaveLength(3);
    expect(r.ok && r.manifesto.arquivos[0].arquivo).toBe(caminhoNoZip(id(1)));
  });
  it("recusa lixo, formato errado, caminho forjado e id repetido", () => {
    expect(lerManifesto("não é json").ok).toBe(false);
    expect(lerManifesto(JSON.stringify({ formato: "outro" })).ok).toBe(false);
    const forjado = manifesto();
    forjado.arquivos[0].arquivo = "../../etc/passwd";
    expect(lerManifesto(JSON.stringify(forjado)).ok).toBe(false);
    const repetido = manifesto();
    repetido.arquivos[1] = { ...repetido.arquivos[0] };
    expect(lerManifesto(JSON.stringify(repetido)).ok).toBe(false);
  });
});

describe("plano de importação", () => {
  it("separa o que sobe, o que já está, o que faltou e o que não existe mais", () => {
    const m = manifesto();
    const noZip = new Set([m.arquivos[0].arquivo, m.arquivos[1].arquivo]);
    const pendentes = new Set([id(1), id(3)]);
    const existentes = new Set([id(1), id(2), id(3)]);
    const p = planoDeImportacao(m, noZip, pendentes, existentes);
    expect(p.importar.map((i) => i.id)).toEqual([id(1)]);
    expect(p.jaNaConta.map((i) => i.id)).toEqual([id(2)]);
    expect(p.semArquivo.map((i) => i.id)).toEqual([id(3)]);
    const apagado = planoDeImportacao(m, noZip, pendentes, new Set([id(1)]));
    expect(apagado.desconhecidos).toHaveLength(2);
  });
  it("reimportar o mesmo backup não sobe nada de novo", () => {
    const m = manifesto();
    const p = planoDeImportacao(m, new Set(m.arquivos.map((a) => a.arquivo)), new Set(), new Set(m.arquivos.map((a) => a.id)));
    expect(p.importar).toHaveLength(0);
    expect(p.jaNaConta).toHaveLength(3);
  });
});
