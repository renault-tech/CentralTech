import { identificacao, mudancas, nomeDaTabela, nomeDoCampo, ROTULO_ACAO, ROTULO_ORIGEM, textoDoValor } from "@/lib/auditoria/diff";
import { NOME_MODULO_AUDITORIA, type FiltrosAuditoria, type RegistroAuditoria } from "@/lib/auditoria/tipos";

/** Mesmo formato de tabela usado pelas exportações de Frotas/Emendas (Excel, PDF e CSV). */
export type TabelaAuditoria = { titulo: string; aba?: string; colunas: string[]; linhas: (string | number)[][]; monetarias: number[] };

const FUSO = "America/Sao_Paulo";

function dataHoraBr(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** Quem fez: o nome, ou a rotina que agiu quando não há pessoa. */
export function autorDoRegistro(r: Pick<RegistroAuditoria, "usuarioNome" | "origem">): string {
  return r.usuarioNome ?? (r.origem === "agendador" ? "Rotina automática" : r.origem === "sql" ? "Manutenção no banco" : "Sem autor registrado");
}

/** "campo: antes → depois; campo: …" (uma célula só, para o relatório). */
export function resumoDasMudancas(r: RegistroAuditoria): string {
  const lista = mudancas(r.acao, r.antes, r.depois);
  if (lista.length === 0) return "Sem diferença nos campos (só datas de controle)";
  return lista
    .map((m) => {
      const nome = nomeDoCampo(m.campo);
      if (r.acao === "INSERT") return `${nome}: ${textoDoValor(m.depois)}`;
      if (r.acao === "DELETE") return `${nome}: ${textoDoValor(m.antes)}`;
      return `${nome}: ${textoDoValor(m.antes)} → ${textoDoValor(m.depois)}`;
    })
    .join("; ");
}

/** Texto dos filtros aplicados, para o cabeçalho do relatório. */
export function textoDosFiltros(f: FiltrosAuditoria, nomePessoa?: string): string {
  const partes: string[] = [];
  if (f.modulo) partes.push(`Módulo: ${NOME_MODULO_AUDITORIA[f.modulo] ?? f.modulo}`);
  if (f.acao) partes.push(`Ação: ${ROTULO_ACAO[f.acao] ?? f.acao}`);
  if (f.usuario) partes.push(`Pessoa: ${nomePessoa ?? f.usuario}`);
  if (f.origem) partes.push(`Origem: ${f.origem === "sem" ? "sem origem (antigos)" : (ROTULO_ORIGEM[f.origem] ?? f.origem)}`);
  if (f.tabela) partes.push(`Tabela: ${nomeDaTabela(f.tabela)}`);
  if (f.de) partes.push(`De: ${f.de.split("-").reverse().join("/")}`);
  if (f.ate) partes.push(`Até: ${f.ate.split("-").reverse().join("/")}`);
  return partes.length ? partes.join(" · ") : "Sem filtros (todos os módulos)";
}

/** Uma linha por alteração: quando, quem, módulo, o quê e o que mudou. */
export function tabelaDeAuditoria(registros: RegistroAuditoria[]): TabelaAuditoria {
  return {
    titulo: "Histórico de alterações",
    aba: "Alterações",
    colunas: ["Data e hora", "Pessoa", "Módulo", "Ação", "O que", "Registro", "Origem", "Motivo", "Mudanças"],
    monetarias: [],
    linhas: registros.map((r) => [
      dataHoraBr(r.em),
      autorDoRegistro(r),
      NOME_MODULO_AUDITORIA[r.modulo],
      ROTULO_ACAO[r.acao] ?? r.acao,
      [nomeDaTabela(r.tabela), identificacao(r.antes, r.depois)].filter(Boolean).join(" · "),
      r.registroId ?? "",
      r.origem ? (ROTULO_ORIGEM[r.origem] ?? r.origem) : "Não registrada (antes de 10/12/2026)",
      r.motivo ?? "",
      resumoDasMudancas(r),
    ]),
  };
}
