"use client";

import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import * as React from "react";
import { CheckCircle2, FolderOpen, HardDrive, Plug, ShieldCheck } from "lucide-react";

import { ImportarBackup, TrocaDeConta } from "@/components/hub/troca-de-conta";
import { useDialogos } from "@/components/ui/dialogos";
import { escolherPastaNoGoogle } from "@/components/hub/seletor-pasta-google";
import { apontarPasta, definirPermissaoDocumentos, desconectarDrive, dadosDoSeletor, prepararPastas, prepararPastasDosDocumentos, renomearPasta, testarConexao } from "@/lib/documentos/actions";
import type { PastaStatus, StatusArmazenamento } from "@/lib/documentos/config";
import type { LinhaPermissaoDocumentos } from "@/lib/dados/documentos-config";
import { AvisoOk } from "@/components/ui/toaster";

const BOTAO = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-cataguases-marinho px-3.5 py-1 text-sm font-medium text-white hover:brightness-125 disabled:opacity-50";
const BOTAO_2 = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1 text-sm text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";
const CARTAO = "rounded-xl border border-slate-200 bg-white p-4 sm:p-5";

const ERROS: Record<string, string> = {
  sem_credenciais: "Faltam as chaves do Google neste ambiente (veja o passo a passo).",
  negado: "A autorização foi negada no Google.",
  state: "A volta do Google não bateu com o pedido. Tente conectar de novo.",
  codigo: "O Google não devolveu o código. Tente conectar de novo.",
  sem_refresh: "O Google não deu a autorização permanente. Retire o acesso do app em myaccount.google.com/permissions e conecte de novo.",
  escolher_troca: "Você tentou trocar de conta, mas há documentos enviados. Escolha antes “Manter os dados” ou “Conta nova” em “Trocar de conta do Google”.",
  backup_pendente: "Você escolheu manter os dados, mas o backup ainda não foi feito. Faça o backup (ZIP) e conecte a nova conta de novo.",
  sem_escopo: "A permissão de usar o Drive não foi concedida. Na tela do Google, deixe MARCADA a caixa do Drive (“ver, editar, criar e excluir apenas os arquivos do Google Drive específicos que você usa com este app”) e conecte de novo. Se não aparecer, retire o acesso do app em myaccount.google.com/permissions antes.",
  segredo: "O Google recusou o segredo do aplicativo (GOOGLE_OAUTH_CLIENT_SECRET na Vercel está errado ou é de outro app). Copie o segredo atual no Google Cloud, grave na Vercel e faça um novo deploy.",
  falha: "Não foi possível concluir a conexão. Tente de novo.",
};

const ROTULO_PERFIL: Record<string, string> = { admin: "Administrador", gestor: "Gestor", admin_secretaria: "Secretaria (admin)", operador: "Secretaria", consulta: "Consulta" };

export function PainelDocumentos({
  status,
  linhas,
  redirectUri,
  seletorDisponivel,
  erro,
  conectado,
}: {
  status: StatusArmazenamento;
  linhas: LinhaPermissaoDocumentos[];
  redirectUri: string;
  seletorDisponivel: boolean;
  erro?: string;
  conectado?: boolean;
}) {
  const { confirmar } = useDialogos();
  const [pendente, iniciar] = React.useTransition();
  const [aviso, setAviso] = React.useState<{ tipo: "ok" | "erro"; texto: string } | null>(
    erro ? { tipo: "erro", texto: ERROS[erro] ?? ERROS.falha } : conectado ? { tipo: "ok", texto: "Drive conectado. Agora escolha a pasta." } : null
  );
  const [nomeNova, setNomeNova] = React.useState("Documentos da plataforma");
  // O aviso mora no topo da página: ao clicar num botão mais abaixo, o resultado precisa vir para a vista.
  const refAviso = React.useRef<HTMLParagraphElement>(null);
  React.useEffect(() => {
    if (aviso) refAviso.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [aviso]);

  const rodar = (acao: () => Promise<{ sucesso: boolean; erro?: string; mensagem?: string }>) =>
    iniciar(async () => {
      const r = await acao();
      setAviso(r.sucesso ? { tipo: "ok", texto: r.mensagem ?? "Feito." } : { tipo: "erro", texto: r.erro ?? "Não foi possível concluir." });
    });

  const escolher = () =>
    iniciar(async () => {
      const d = await dadosDoSeletor();
      if (!d.sucesso) return setAviso({ tipo: "erro", texto: d.erro });
      try {
        const pasta = await escolherPastaNoGoogle(d);
        if (!pasta) return;
        const r = await prepararPastas({ pastaId: pasta.id, nomeNovaPasta: nomeNova });
        setAviso(r.sucesso ? { tipo: "ok", texto: `Estrutura criada dentro de “${pasta.nome}”.` } : { tipo: "erro", texto: r.erro });
      } catch (e) {
        setAviso({ tipo: "erro", texto: e instanceof Error ? e.message : "Não foi possível abrir o seletor." });
      }
    });

  return (
    <div className="flex flex-col gap-4">
      {aviso && aviso.tipo === "ok" && <AvisoOk>{aviso.texto}</AvisoOk>}
      {aviso && aviso.tipo !== "ok" && (
        <p ref={refAviso} role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {aviso.texto}
        </p>
      )}

      <section className={CARTAO}>
        <h2 className="flex items-center gap-2 text-sm font-semibold text-cataguases-marinho">
          <Plug className="h-4 w-4" aria-hidden /> 1. Conta do Google Drive
        </h2>
        {!status.configuradoNoServidor ? (
          <div className="mt-2 text-sm text-slate-700">
            <p>Falta configurar o Google neste ambiente. É feito uma vez, no Google Cloud, com a conta da instituição.</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-600">
              <li>Em console.cloud.google.com, crie um projeto e ative a <b>Google Drive API</b>.</li>
              <li>Em “Tela de consentimento OAuth”, tipo <b>Externo</b>, e publique o app (“Em produção”). O escopo usado é só <code>drive.file</code>.</li>
              <li>Em “Credenciais”, crie um <b>ID do cliente OAuth</b> (aplicativo da Web) com este endereço de retorno:
                <code className="mt-1 block break-all rounded bg-slate-100 px-2 py-1 text-xs">{redirectUri}</code>
              </li>
              <li>Na Vercel, grave <code>GOOGLE_OAUTH_CLIENT_ID</code>, <code>GOOGLE_OAUTH_CLIENT_SECRET</code> e <code>DOCUMENTOS_CHAVE_CRIPTO</code> (um texto longo e aleatório).</li>
              <li>Opcional, para escolher uma pasta já existente: crie uma <b>chave de API</b> e grave <code>GOOGLE_PICKER_API_KEY</code> e <code>GOOGLE_PROJECT_NUMBER</code>.</li>
            </ol>
          </div>
        ) : status.conectado ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 text-emerald-800">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Conectado como <b>{status.email ?? "conta do Google"}</b>
            </span>
            {status.totalEnvios === 0 && <a href="/api/documentos/google/conectar" className={BOTAO_2}>Trocar conta</a>}
            <button
              type="button"
              className="text-xs text-slate-500 hover:text-red-700 hover:underline"
              onClick={async () => {
                if (await confirmar({ titulo: "Desconectar o Drive?", mensagem: "Os arquivos continuam no Drive. Os envios param até conectar de novo.", rotuloConfirmar: "Desconectar", tom: "perigo" })) rodar(desconectarDrive);
              }}
            >
              Desconectar
            </button>
            {status.ultimoErro && <p className="basis-full rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900">{status.ultimoErro}</p>}
            {status.totalEnvios > 0 && <div className="basis-full"><TrocaDeConta status={status} /></div>}
          </div>
        ) : (
          <div className="mt-2 flex flex-col items-start gap-2 text-sm text-slate-700">
            <p>Conecte a conta onde os documentos serão guardados. Use a conta da instituição.</p>
            <a href="/api/documentos/google/conectar" className={BOTAO}>
              <HardDrive className="h-4 w-4" aria-hidden /> Conectar Google Drive
            </a>
            {status.totalEnvios > 0 && <TrocaDeConta status={status} />}
          </div>
        )}
      </section>

      <section className={CARTAO}>
        <h2 className="flex items-center gap-2 text-sm font-semibold text-cataguases-marinho">
          <FolderOpen className="h-4 w-4" aria-hidden /> 2. Pasta dos documentos
        </h2>
        {!status.conectado ? (
          <p className="mt-2 text-sm text-slate-500">Conecte o Drive primeiro.</p>
        ) : (
          <div className="mt-2 flex flex-col gap-3 text-sm text-slate-700">
            {status.pastasProntas ? (
              <p className="inline-flex flex-wrap items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden /> Estrutura pronta em <b>{status.pastaRaiz}</b>. Cada módulo tem a própria pasta; renomeie ou troque abaixo.
              </p>
            ) : (
              <p>Escolha uma pasta. A plataforma cria dentro dela uma pasta para cada módulo (<b>Emendas</b>, <b>Frotas</b>, <b>Imóveis</b>) e, no Emendas, as subpastas <b>Originais (privada)</b>, <b>Publicada</b> e <b>Internos</b>.</p>
            )}
            {status.pastasProntas && <ArvorePastas pastas={status.pastas} raiz={status.pastaRaiz} seletorDisponivel={seletorDisponivel} pendente={pendente} rodar={rodar} setAviso={setAviso} iniciar={iniciar} />}
            <div className="flex flex-wrap items-end gap-2">
              {seletorDisponivel && (
                <button type="button" className={BOTAO} disabled={pendente} onClick={escolher}>
                  {status.pastasProntas ? "Trocar pasta raiz" : "Escolher pasta no Drive"}
                </button>
              )}
              <label className="flex flex-col gap-1 text-xs text-slate-500">
                {seletorDisponivel ? "Ou criar uma pasta nova" : "Nome da pasta nova (na raiz do Drive)"}
                <input value={nomeNova} onChange={(e) => setNomeNova(e.target.value)} maxLength={80} className="h-9 w-64 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-800" />
              </label>
              <button type="button" className={BOTAO_2} disabled={pendente || nomeNova.trim().length < 2} onClick={() => rodar(() => prepararPastas({ pastaId: null, nomeNovaPasta: nomeNova }))}>
                Criar pasta nova
              </button>
              {status.pastasProntas && (
                <button type="button" className={BOTAO_2} disabled={pendente} onClick={() => rodar(prepararPastasDosDocumentos)} title="Cria Publicada/<ano>/<secretaria> para os documentos já ligados, antes de movê-los do Legado">
                  Criar pastas por secretaria
                </button>
              )}
              {status.pastasProntas && (
                <button type="button" className={BOTAO_2} disabled={pendente} onClick={() => rodar(testarConexao)}>
                  <ShieldCheck className="h-4 w-4" aria-hidden /> Testar conexão
                </button>
              )}
            </div>
            <ImportarBackup status={status} />
            {!seletorDisponivel && <p className="text-xs text-slate-500">Para usar uma pasta que já existe, falta a chave do seletor do Google (veja o passo a passo acima).</p>}
          </div>
        )}
      </section>

      <section className={CARTAO}>
        <h2 className="text-sm font-semibold text-cataguases-marinho">3. Quem pode enviar, analisar e excluir</h2>
        <p className="mt-0.5 text-xs text-slate-500">“Padrão” segue o perfil. Quem não edita a emenda não envia, mesmo com “Sim”. Excluir só vale para quem é gestor do módulo.</p>
        <TabelaAdaptavel ate="media" className="mt-3 rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Pessoa</th>
                <th className="px-3 py-2 font-medium">Perfil</th>
                <th className="px-3 py-2 font-medium">Enviar</th>
                <th className="px-3 py-2 font-medium">Analisar e aprovar</th>
                <th className="px-3 py-2 font-medium">Excluir documento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {linhas.map((l) => (
                <tr key={l.usuarioId}>
                  <td className="px-3 py-2">
                    <p className="font-medium text-slate-800">{l.nome}</p>
                    <p className="text-xs text-slate-500">{l.secretaria ?? l.email}</p>
                  </td>
                  <td className="px-3 py-2 text-slate-600">{ROTULO_PERFIL[l.perfil] ?? l.perfil}</td>
                  <td className="px-3 py-2"><SeletorPermissao linha={l} campo="pode_enviar" valor={l.ajusteEnviar} efetivo={l.enviar} desabilitado={l.perfil === "admin"} rodar={rodar} /></td>
                  <td className="px-3 py-2"><SeletorPermissao linha={l} campo="pode_analisar" valor={l.ajusteAnalisar} efetivo={l.analisar} desabilitado={l.perfil === "admin"} rodar={rodar} /></td>
                  <td className="px-3 py-2"><SeletorPermissao linha={l} campo="pode_excluir" valor={l.ajusteExcluir} efetivo={l.excluir} desabilitado={l.perfil === "admin"} rodar={rodar} /></td>
                </tr>
              ))}
              {linhas.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-4 text-center text-slate-500">Nenhuma pessoa com acesso ao Emendas.</td></tr>
              )}
            </tbody>
          </table>
        </TabelaAdaptavel>
      </section>
    </div>
  );
}

function SeletorPermissao({
  linha,
  campo,
  valor,
  efetivo,
  desabilitado,
  rodar,
}: {
  linha: LinhaPermissaoDocumentos;
  campo: "pode_enviar" | "pode_analisar" | "pode_excluir";
  valor: boolean | null;
  efetivo: boolean;
  desabilitado: boolean;
  rodar: (acao: () => Promise<{ sucesso: boolean; erro?: string; mensagem?: string }>) => void;
}) {
  const atual = valor === null ? "padrao" : valor ? "sim" : "nao";
  return (
    <select
      aria-label={`${campo === "pode_enviar" ? "Enviar" : campo === "pode_excluir" ? "Excluir" : "Analisar"} — ${linha.nome}`}
      value={atual}
      disabled={desabilitado}
      onChange={(e) => {
        const v = e.target.value === "padrao" ? null : e.target.value === "sim";
        rodar(() => definirPermissaoDocumentos({ usuarioId: linha.usuarioId, campo, valor: v }));
      }}
      className="h-9 w-40 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-800 disabled:bg-slate-50"
    >
      <option value="padrao">Padrão ({efetivo && valor === null ? "sim" : valor === null ? "não" : "—"})</option>
      <option value="sim">Sim</option>
      <option value="nao">Não</option>
    </select>
  );
}

type Aviso = { tipo: "ok" | "erro"; texto: string } | null;

/** Estrutura <raiz>/<módulo>/<categoria> com renomear (no Drive) e trocar por outra pasta existente. */
function ArvorePastas({
  pastas,
  raiz,
  seletorDisponivel,
  pendente,
  rodar,
  setAviso,
  iniciar,
}: {
  pastas: PastaStatus[];
  raiz: string | null;
  seletorDisponivel: boolean;
  pendente: boolean;
  rodar: (acao: () => Promise<{ sucesso: boolean; erro?: string; mensagem?: string }>) => void;
  setAviso: (a: Aviso) => void;
  iniciar: React.TransitionStartFunction;
}) {
  const [editando, setEditando] = React.useState<string | null>(null);
  const [texto, setTexto] = React.useState("");
  const chave = (p: PastaStatus) => `${p.modulo}|${p.categoria}`;

  const trocar = (p: PastaStatus) =>
    iniciar(async () => {
      const d = await dadosDoSeletor();
      if (!d.sucesso) return setAviso({ tipo: "erro", texto: d.erro });
      try {
        const pasta = await escolherPastaNoGoogle(d);
        if (!pasta) return;
        const r = await apontarPasta({ modulo: p.modulo, categoria: p.categoria, pastaId: pasta.id });
        setAviso(r.sucesso ? { tipo: "ok", texto: `“${p.nome}” agora aponta para “${pasta.nome}”. Arquivos já enviados não foram movidos.` } : { tipo: "erro", texto: r.erro });
      } catch (e) {
        setAviso({ tipo: "erro", texto: e instanceof Error ? e.message : "Não foi possível abrir o seletor." });
      }
    });

  return (
    <ul className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-sm" aria-label="Estrutura de pastas">
      <li className="flex items-center gap-1.5 font-medium text-cataguases-marinho">
        <FolderOpen className="h-4 w-4" aria-hidden /> {raiz ?? "Pasta raiz"}
      </li>
      {pastas.map((p) => {
        const modulo = p.categoria === "";
        const emEdicao = editando === chave(p);
        return (
          <li key={chave(p)} className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 ${modulo ? "pl-5" : "pl-10"}`}>
            <FolderOpen className={`h-4 w-4 shrink-0 ${modulo ? "text-cataguases-marinho" : "text-slate-400"}`} aria-hidden />
            {emEdicao ? (
              <form
                className="flex flex-wrap items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  rodar(async () => {
                    const r = await renomearPasta({ modulo: p.modulo, categoria: p.categoria, nome: texto });
                    if (r.sucesso) setEditando(null);
                    return r;
                  });
                }}
              >
                <input autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={80} aria-label={`Novo nome da pasta ${p.nome}`} className="h-8 w-56 max-w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-800" />
                <button type="submit" className={BOTAO_2} disabled={pendente || texto.trim().length < 2}>Salvar</button>
                <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => setEditando(null)}>Cancelar</button>
              </form>
            ) : (
              <>
                <span className={modulo ? "font-medium text-slate-800" : "text-slate-700"}>{p.nome}</span>
                {modulo && p.nome !== p.nomeModulo && <span className="text-xs text-slate-400">({p.nomeModulo})</span>}
                <button type="button" className="text-xs text-slate-500 hover:text-cataguases-marinho hover:underline" disabled={pendente} onClick={() => { setEditando(chave(p)); setTexto(p.nome); }}>Renomear</button>
                {seletorDisponivel && <button type="button" className="text-xs text-slate-500 hover:text-cataguases-marinho hover:underline" disabled={pendente} onClick={() => trocar(p)}>Trocar</button>}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
