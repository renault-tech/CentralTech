"use client";

import * as React from "react";
import { CheckCircle2, ExternalLink } from "lucide-react";

import { assinarBoletim, type PreferenciasBoletim } from "@/lib/emendas/actions-boletim";

/** O que acompanhar, em forma de formulário. `emenda` guarda o número digitado; o ano é o do exercício aberto. */
export type Escolha = { oque: "todas" | "vereador" | "secretaria" | "emenda"; vereador: string; secretaria: string; emenda: string; frequencia: "diaria" | "semanal" };

export function preferenciasDe(e: Escolha, ano: number): PreferenciasBoletim {
  return {
    vereador: e.oque === "vereador" ? e.vereador : null,
    secretaria: e.oque === "secretaria" ? e.secretaria : null,
    emendaAno: e.oque === "emenda" ? ano : null,
    emendaNumero: e.oque === "emenda" ? Number(e.emenda) : null,
    frequencia: e.frequencia,
  };
}
export function faltaNaEscolha(e: Escolha, numeros: number[]): string | null {
  if (e.oque === "vereador" && !e.vereador) return "Escolha o vereador.";
  if (e.oque === "secretaria" && !e.secretaria) return "Escolha a secretaria.";
  if (e.oque === "emenda" && !numeros.includes(Number(e.emenda))) return e.emenda ? `Não há emenda nº ${e.emenda} neste exercício.` : "Digite o número da emenda.";
  return null;
}

/** Escolha do que acompanhar e da frequência: a mesma no cadastro e na página de preferências. */
export function EscolhaDoBoletim({ valor, aoMudar, vereadores, secretarias, ano }: { valor: Escolha; aoMudar: (e: Escolha) => void; vereadores: string[]; secretarias: string[]; ano: number }) {
  const nome = React.useId();
  const mudar = (m: Partial<Escolha>) => aoMudar({ ...valor, ...m });
  return (
    <>
      <fieldset className="pt-opcoes">
        <legend>O que você quer acompanhar</legend>
        {(
          [
            ["todas", "Todas as emendas", null],
            [
              "vereador",
              "As de um vereador",
              <select key="v" aria-label="Vereador" className="portal-campo" value={valor.vereador} onChange={(e) => mudar({ vereador: e.target.value })}>
                <option value="">Escolha…</option>
                {vereadores.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>,
            ],
            [
              "secretaria",
              "As de uma secretaria",
              <select key="s" aria-label="Secretaria" className="portal-campo" value={valor.secretaria} onChange={(e) => mudar({ secretaria: e.target.value })}>
                <option value="">Escolha…</option>
                {secretarias.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>,
            ],
            [
              "emenda",
              "Uma emenda só",
              <input key="e" aria-label={`Número da emenda de ${ano}`} className="portal-campo" inputMode="numeric" placeholder="Nº da emenda" value={valor.emenda} onChange={(e) => mudar({ emenda: e.target.value.replace(/\D/g, "").slice(0, 4) })} />,
            ],
          ] as const
        ).map(([k, rotulo, campo]) => (
          <div key={k} data-ativo={valor.oque === k ? "1" : "0"}>
            <label>
              <input type="radio" name={nome} checked={valor.oque === k} onChange={() => mudar({ oque: k })} />
              {rotulo}
            </label>
            {valor.oque === k && campo}
          </div>
        ))}
      </fieldset>
      <fieldset className="pt-opcoes lado">
        <legend>Quando receber</legend>
        {(
          [
            ["diaria", "No dia", "Só nos dias em que algo mudar"],
            ["semanal", "Por semana", "Um resumo às segundas-feiras"],
          ] as const
        ).map(([k, rotulo, apoio]) => (
          <div key={k} data-ativo={valor.frequencia === k ? "1" : "0"}>
            <label>
              <input type="radio" name={`${nome}-f`} checked={valor.frequencia === k} onChange={() => mudar({ frequencia: k })} />
              <span>
                {rotulo}
                <small>{apoio}</small>
              </span>
            </label>
          </div>
        ))}
      </fieldset>
    </>
  );
}

/** Cadastro do boletim por e-mail: confirmação dupla, consentimento expresso, cancelamento a qualquer momento. */
export function CadastroBoletim({ vereadores, secretarias, numeros, ano, inicial, previa }: { vereadores: string[]; secretarias: string[]; numeros: number[]; ano: number; inicial: Partial<Escolha>; previa: boolean }) {
  const [email, setEmail] = React.useState("");
  const [escolha, setEscolha] = React.useState<Escolha>({ oque: "todas", vereador: "", secretaria: "", emenda: "", frequencia: "diaria", ...inicial });
  const [aceite, setAceite] = React.useState(false);
  const [resp, setResp] = React.useState<{ ok: boolean; mensagem: string } | null>(null);
  const [pendente, iniciar] = React.useTransition();
  const exemplo = `/transparencia/emendas/boletim/exemplo?${new URLSearchParams({ ano: String(ano), ...(previa ? { previa: "1" } : {}), ...(escolha.oque === "vereador" && escolha.vereador ? { vereador: escolha.vereador } : {}), ...(escolha.oque === "secretaria" && escolha.secretaria ? { secretaria: escolha.secretaria } : {}) })}`;

  if (resp?.ok)
    return (
      <div role="status" className="pt-pronto">
        <CheckCircle2 className="h-9 w-9" aria-hidden />
        <h3>Falta só confirmar</h3>
        <p>{resp.mensagem}</p>
        <p>Assim que você confirmar, chega a primeira edição, com a situação de hoje.</p>
      </div>
    );
  return (
    <form
      className="pt-boletim"
      onSubmit={(e) => {
        e.preventDefault();
        const falta = faltaNaEscolha(escolha, numeros) ?? (aceite ? null : "Marque a caixa de autorização para continuar.");
        if (falta) return setResp({ ok: false, mensagem: falta });
        iniciar(async () => setResp(await assinarBoletim({ email, consentimento: aceite, preferencias: preferenciasDe(escolha, ano) }).catch(() => ({ ok: false, mensagem: "Sem conexão. Tente de novo." }))));
      }}
    >
      <p className="intro">
        Receba um e-mail quando houver empenho, pagamento, documento novo ou impedimento.{" "}
        <a href={exemplo} target="_blank" rel="noopener">
          Ver um exemplo <ExternalLink className="inline h-3.5 w-3.5" aria-hidden />
        </a>
      </p>
      <EscolhaDoBoletim valor={escolha} aoMudar={setEscolha} vereadores={vereadores} secretarias={secretarias} ano={ano} />
      <label className="campo">
        <span>Seu e-mail</span>
        <input type="email" required autoComplete="email" inputMode="email" spellCheck={false} placeholder="nome@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} className="portal-campo" />
      </label>
      <label className="aceite">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
        <span>Autorizo o uso do meu e-mail só para este boletim. Posso cancelar em qualquer mensagem (Lei 13.709/2018).</span>
      </label>
      {resp && !resp.ok && (
        <p role="alert" className="erro">
          {resp.mensagem}
        </p>
      )}
      <button type="submit" disabled={pendente} className="pt-botao grande">
        {pendente ? "Enviando…" : "Receber por e-mail"}
      </button>
    </form>
  );
}
