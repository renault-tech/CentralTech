/**
 * Invariantes entre as saídas do motor de regras (`calcularEmendas`). Se uma delas falha, duas telas contariam a mesma emenda de
 * jeitos diferentes (ex.: Conformidade acusa um item que as Pendências não mostram). Usado nos testes e no verificador com dados
 * reais (`scripts/auditoria/coerencia.audit.test.ts`). Regra nova que cruze dados de duas saídas = uma checagem aqui.
 */
import type { CalculoEmenda } from "@/lib/emendas/resumo";

export function verificarCoerencia(e: { numero: number; situacao: string }, c: CalculoEmenda): string[] {
  const erros: string[] = [];
  const n = `Emenda ${e.numero}`;
  const suspensa = e.situacao === "impedida";

  if (c.suspensa !== suspensa) erros.push(`${n}: "suspensa" (${c.suspensa}) diferente da situação (${e.situacao}).`);

  // 1. Conformidade × Pendências: os itens que faltam são exatamente os motivos da pendência de publicidade.
  const pub = c.pendencias.find((p) => p.regra === "publicidade_incompleta");
  const motivos = new Set((pub?.motivos ?? []).map((m) => m.chave.replace("publicidade_incompleta:", "")));
  const faltas = new Set(c.conformidadeEmFalta);
  // Antes do início da execução, a Conformidade lista o que falta publicar, mas ninguém está em falta ainda.
  if (c.aguardandoInicio) {
    if (pub) erros.push(`${n}: a execução ainda não pode começar, mas a publicidade já é cobrada como pendência.`);
  } else for (const f of faltas) if (!motivos.has(f)) erros.push(`${n}: Conformidade acusa o item ${f}, mas a pendência de publicidade não o cita.`);
  for (const m of motivos) if (!faltas.has(m)) erros.push(`${n}: a pendência de publicidade cita o item ${m}, que a Conformidade dá como cumprido.`);

  // 2. Conformidade × lista de itens: o que falta tem de ser item que se aplica e não está ok.
  const devidos = new Set(c.conformidade.filter((i) => i.aplica && !i.ok).map((i) => i.codigo as string));
  if (!suspensa) for (const f of faltas) if (!devidos.has(f)) erros.push(`${n}: item ${f} em falta sem estar pendente na avaliação.`);

  // 3. Emenda suspensa: nada além do impedimento é cobrado, em nenhuma tela.
  if (suspensa) {
    if (faltas.size) erros.push(`${n}: suspensa, mas a Conformidade ainda cobra ${[...faltas].join(", ")}.`);
    if (c.documentosFaltando.length) erros.push(`${n}: suspensa, mas ainda cobra documentos (${c.documentosFaltando.map((d) => d.tipo).join(", ")}).`);
    const outras = c.pendencias.filter((p) => !p.regra.startsWith("impedimento"));
    if (outras.length) erros.push(`${n}: suspensa, mas tem pendências comuns (${outras.map((p) => p.regra).join(", ")}).`);
  }

  // 4. Pendência repetida (mesma regra duas vezes) faria uma tela contar em dobro.
  const vistas = new Set<string>();
  for (const p of c.pendencias) {
    if (vistas.has(p.regra)) erros.push(`${n}: pendência ${p.regra} repetida.`);
    vistas.add(p.regra);
  }

  // 5. Cumprida não convive com fase de encerramento aberta na execução direta (a faixa verde e o fluxo diriam coisas opostas).
  if (c.cumprida) {
    const conc = c.fases.find((f) => f.fase.chave === "conclusao");
    if (conc && conc.situacao !== "concluida" && conc.situacao !== "nao_se_aplica" && c.fases.some((f) => f.fase.chave === "processo")) erros.push(`${n}: cumprida, mas a fase Encerramento está "${conc.situacao}".`);
  }
  return erros;
}
