"use client";

import Link from "next/link";

import { CaixaInfo, CaixaLinhas, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import type { ResumoPrazoEmpenho } from "@/lib/emendas/prazo-empenho";

const brl0 = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/**
 * Aviso do prazo de empenho (31/12) como SELO no cabeçalho, ao lado do exercício: não ocupa altura nem cobre nada.
 * Mostra só "Nd · empenho"; os detalhes abrem numa caixa (mouse/foco) e o clique leva às pendências. Alerta, não pendência.
 * Texto + ícone (a cor nunca é o único sinal); branco sobre vermelho/âmbar escuro (contraste ≥ 4,5:1).
 */
export function FaixaPrazoEmpenho({ resumo, ano }: { resumo: ResumoPrazoEmpenho; ano: number; hoje: string }) {
  const urgente = resumo.nivel === "urgente";
  const curto = resumo.dias === 0 ? "Hoje" : `${resumo.dias}d`;
  const dias = resumo.dias === 0 ? "Hoje é o último dia" : resumo.dias === 1 ? "Falta 1 dia" : `Faltam ${resumo.dias} dias`;
  const rotulo = `${dias} para o prazo de empenho (31/12/${ano}): ${resumo.semEmpenho} sem empenho, ${resumo.parcial} com empenho parcial.`;
  const href = resumo.semEmpenho > 0 ? "/emendas/pendencias?r=sem_empenho" : "/emendas/pendencias?r=empenho_parcial";
  return (
    <CaixaInfo
      as="span"
      largura={280}
      conteudo={
        <>
          <CaixaTitulo rotulo={`Prazo de empenho · 31/12/${ano}`} valor={dias} />
          <CaixaLinhas
            linhas={[
              { rotulo: "Sem empenho", valor: String(resumo.semEmpenho) },
              { rotulo: "Com empenho parcial", valor: String(resumo.parcial) },
              { rotulo: "A empenhar", valor: brl0(resumo.valorFalta) },
            ]}
          />
          <CaixaNota>Clique para ver as emendas em Pendências.</CaixaNota>
        </>
      }
    >
      <Link
        href={href}
        aria-label={rotulo}
        className={`inline-flex min-h-6 items-center gap-1 rounded-full px-2 text-[0.75rem] font-semibold leading-none text-white print:hidden ${urgente ? "bg-red-600" : "bg-amber-700"}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        {curto}
        <span className="hidden sm:inline font-medium">· empenho</span>
      </Link>
    </CaixaInfo>
  );
}
