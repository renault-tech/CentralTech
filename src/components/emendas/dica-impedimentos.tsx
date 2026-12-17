"use client";

import { DicaAjuda } from "@/components/emendas/dica-ajuda";

/** "?" que explica como funcionam os impedimentos de uma emenda. */
export function DicaImpedimentos({ alinhar = "inicio" }: { alinhar?: "inicio" | "centro" | "fim" }) {
  return (
    <DicaAjuda
      rotulo="Como funcionam os impedimentos"
      alinhar={alinhar}
      texto={
        <span className="block space-y-1.5">
          <strong className="block text-slate-900">Como funciona o impedimento</strong>
          <span className="block"><b>3 tipos:</b> técnico (surgiu depois da análise técnica, enviado pela secretaria), legal (documento pendente da entidade ou vedação) e recusa da entidade.</span>
          <span className="block"><b>Documento obrigatório:</b> todo impedimento exige um PDF. A data que vale é a do documento, lida por OCR e confirmada por quem envia.</span>
          <span className="block"><b>1. Regularização:</b> a emenda fica impedida e há um prazo (configurável por tipo) para sanar. Registre as diligências feitas. Se regularizar, a emenda segue.</span>
          <span className="block"><b>2. Ofício:</b> se não for possível regularizar, só o gestor marca “não regularizado” e gera o ofício à Câmara e ao vereador autor (modelo padrão do Setor de Convênios), assinado pelo Prefeito, com a ciência do vereador e o protocolo da Câmara.</span>
          <span className="block"><b>3. Desfecho:</b> o vereador indica o remanejamento, que encerra o impedimento.</span>
        </span>
      }
    />
  );
}
