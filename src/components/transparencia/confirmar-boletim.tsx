"use client";

import * as React from "react";
import Link from "next/link";

import { cancelarBoletim, confirmarBoletim, salvarPreferenciasBoletim } from "@/lib/emendas/actions-boletim";

import { EscolhaDoBoletim, faltaNaEscolha, preferenciasDe, type Escolha } from "./boletim";

type Resultado = { ok: boolean; mensagem: string } | null;

function Cartao({ titulo, children, largo }: { titulo: string; children: React.ReactNode; largo?: boolean }) {
  return (
    <main className="portal-raiz pt-pagina-boletim">
      <div className={largo ? "largo" : undefined}>
        <p className="kick">Prefeitura de Cataguases · Portal da Transparência</p>
        <h1>{titulo}</h1>
        {children}
        <Link href="/transparencia/emendas" className="pt-link">
          Ir para o portal das emendas
        </Link>
      </div>
    </main>
  );
}

/** O GET só mostra o botão: antivírus e prévias de e-mail abrem o link sozinhos e não podem confirmar nem cancelar por ninguém. */
export function ConfirmarBoletim({ acao, token }: { acao: "confirmar" | "cancelar"; token: string }) {
  const [resultado, setResultado] = React.useState<Resultado>(null);
  const [pendente, iniciar] = React.useTransition();
  const confirmar = acao === "confirmar";
  return (
    <Cartao titulo={resultado?.ok ? "Pronto" : confirmar ? "Confirmar o cadastro" : "Cancelar o recebimento"}>
      <p className="texto" role={resultado ? "status" : undefined}>
        {resultado?.mensagem ?? (confirmar ? "Toque no botão para começar a receber. A primeira edição chega em seguida." : "Toque no botão para não receber mais o boletim das emendas.")}
      </p>
      {!resultado?.ok && (
        <button type="button" disabled={pendente || !token} onClick={() => iniciar(async () => setResultado(await (confirmar ? confirmarBoletim(token) : cancelarBoletim(token))))} className="pt-botao grande">
          {pendente ? "Um instante…" : confirmar ? "Confirmar meu cadastro" : "Cancelar o recebimento"}
        </button>
      )}
    </Cartao>
  );
}

export function PreferenciasBoletim({ token, inicial, vereadores, secretarias, numeros, ano }: { token: string; inicial: Escolha | null; vereadores: string[]; secretarias: string[]; numeros: number[]; ano: number }) {
  const [escolha, setEscolha] = React.useState<Escolha | null>(inicial);
  const [resultado, setResultado] = React.useState<Resultado>(null);
  const [pendente, iniciar] = React.useTransition();
  if (!escolha)
    return (
      <Cartao titulo="Cadastro não encontrado">
        <p className="texto">Este link não vale mais, ou o recebimento foi cancelado. Para voltar a receber, faça o cadastro de novo no portal.</p>
      </Cartao>
    );
  return (
    <Cartao titulo="O que você recebe" largo>
      <form
        className="pt-boletim"
        onSubmit={(e) => {
          e.preventDefault();
          const falta = faltaNaEscolha(escolha, numeros);
          if (falta) return setResultado({ ok: false, mensagem: falta });
          iniciar(async () => setResultado(await salvarPreferenciasBoletim(token, preferenciasDe(escolha, ano))));
        }}
      >
        <EscolhaDoBoletim valor={escolha} aoMudar={(e) => (setEscolha(e), setResultado(null))} vereadores={vereadores} secretarias={secretarias} ano={ano} />
        {resultado && (
          <p role={resultado.ok ? "status" : "alert"} className={resultado.ok ? "certo" : "erro"}>
            {resultado.mensagem}
          </p>
        )}
        <button type="submit" disabled={pendente} className="pt-botao grande">
          {pendente ? "Salvando…" : "Salvar"}
        </button>
        <Link href={`/transparencia/emendas/boletim?acao=cancelar&t=${token}`} className="pt-link">
          Cancelar o recebimento
        </Link>
      </form>
    </Cartao>
  );
}
