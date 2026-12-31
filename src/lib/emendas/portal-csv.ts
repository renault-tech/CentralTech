import { arquivosPublicos } from "@/lib/emendas/portal-documentos";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";

/** CSV de dados abertos (UTF-8 com BOM, separador `;`, decimais com vírgula — abre direto no Excel brasileiro). */
export function paraCsv(linhas: LinhaPortal[], nomeEtapa: (chave: string) => string, origem = ""): string {
  const cab = ["Ano","Emenda","Vereador","Partido","Unidade parlamentar","Lei da LOA","Município","CNPJ do Município","Objeto","Descrição","Localidade","Valor","Saúde","Tipo de execução","Secretaria","Unidade orçamentária","Funcional programática","Natureza da despesa","GND","Categoria","Beneficiário/recebedor","CNPJ do recebedor","Fase","Situação","Empenhado","Pago","A pagar","Ainda não empenhado","Não utilizado","Datas de disponibilização","Termo","Processo","Contrato","Início previsto","Término previsto","Vigência início","Vigência fim","Extrato publicado em","Banco e conta","Gestor na Prefeitura","Gestor na entidade","Anuência do SUS","Identificador contábil","Fonte de recurso","Finalidade e metas","Outras fontes (R$)","Documentos publicados (links)","Impedimento"];
  const num = (v: number) => v.toFixed(2).replace(".", ",");
  const cel = (v: string | number | null) => {
    const t = v === null ? "" : /^[=+\-@\t\r]/.test(String(v)) && !/^-?\d+(,\d+)?$/.test(String(v)) ? `'${v}` : String(v);
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const nomeTipo = { direta: "Execução direta", osc: "Repasse a OSC", ente: "Entes e conveniadas" } as const;
  const nomeMov = { empenho: "Empenho", liquidacao: "Liquidação", pagamento: "Pagamento", anulacao: "Anulação" } as const;
  const sus = { sim: "Sim", nao: "Não", nao_se_aplica: "Não se aplica" } as const;
  const corpo = linhas.map((l) =>
    [
      l.ano, l.numero, l.vereador, l.partido, l.unidadeParlamentar, l.leiLoa, l.municipio, l.municipioCnpj, l.objeto, l.descricao, l.localidade, num(l.valor), l.saude ? "Sim" : "Não",
      nomeTipo[l.tipo], l.secretaria, l.unidade, l.funcional, l.natureza, l.gnd, l.categoria, l.beneficiario, l.cnpj, nomeEtapa(l.etapa), l.situacao === "impedida" ? "Impedida" : "Normal",
      num(l.empenhado), num(l.pago), num(l.aPagar), num(l.aEmpenhar), num(l.naoUtilizado),
      l.movimentos.map((m) => `${nomeMov[m.tipo]} ${m.data ?? "sem data"}${m.numero ? ` (${m.numero})` : ""}`).join(" | "),
      l.termo, l.processo, l.contrato, l.inicioPrevisto, l.terminoPrevisto, l.vigenciaInicio, l.vigenciaFim, l.extratoPublicadoEm, l.conta, l.gestorPrefeitura, l.gestorEntidade,
      l.anuenciaSus ? sus[l.anuenciaSus] : null, l.identificadorContabil, l.fonteRecurso, l.planoMetas, l.planoOutrasFontes != null ? num(l.planoOutrasFontes) : null,
      arquivosPublicos(l).map((d) => `${d.nome}${d.competencia ? ` ${d.competencia}` : ""}: ${d.url.startsWith("/") ? origem : ""}${d.url}`).join(" | "),
      l.impedimento,
    ].map(cel).join(";")
  );
  return "﻿" + [cab.join(";"), ...corpo].join("\r\n");
}
