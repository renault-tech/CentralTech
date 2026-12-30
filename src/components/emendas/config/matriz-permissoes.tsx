"use client";

import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import * as React from "react";
import { useRouter } from "next/navigation";

import { useDialogos } from "@/components/ui/dialogos";
import { definirAdminPlataforma, definirMaster, definirPermissoes, definirPodeExcluirDocumentos } from "@/lib/emendas/actions-config";
import { DESCRICAO_PERFIL, NOME_PERFIL } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import type { PerfilEfetivo, PerfilEmendas, Secretaria } from "@/types/emendas";
import { AvisoOk } from "@/components/ui/toaster";
import { CLASSE_BOTAO } from "@/components/modulo/ui";
import { qtd } from "@/lib/plural";

export type UsuarioMatriz = {
  id: string;
  nome: string;
  email: string;
  adminHub: boolean;
  /** null = liberado na Central, mas ainda sem perfil no módulo. */
  perfil: PerfilEmendas | null;
  secretariaId: string | null;
  permissoes: Record<string, { ver: boolean; editar: boolean }>;
  /** Pode excluir documentos (padrão do perfil + ajuste da Central). */
  podeExcluirDocumentos: boolean;
};

const CAMPO =
  "h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-cataguases-marinho outline-none focus:border-[#6B4FBB] focus:ring-1 focus:ring-[#6B4FBB] disabled:bg-slate-100";

const COR_PERFIL: Record<PerfilEfetivo, string> = {
  admin: "bg-cataguases-marinho text-white",
  gestor: "bg-violet-100 text-violet-900",
  admin_secretaria: "bg-indigo-100 text-indigo-900",
  operador: "bg-blue-100 text-blue-900",
  consulta: "bg-slate-100 text-slate-700",
};

/** Matriz usuário × secretaria (Ver / Editar), como no mockup aprovado. Só o
 * administrador do Hub e o gestor chegam aqui; o banco
 * (`emendas.definir_acesso`) repete essa regra. */
export function MatrizPermissoes({ usuarios, secretarias, masters = [], souAdmin = false, meuId = "" }: { usuarios: UsuarioMatriz[]; secretarias: Secretaria[]; masters?: string[]; souAdmin?: boolean; meuId?: string }) {
  const router = useRouter();
  const [selId, setSelId] = React.useState<string | null>(usuarios.find((u) => !u.adminHub)?.id ?? usuarios[0]?.id ?? null);
  const sel = usuarios.find((u) => u.id === selId) ?? null;
  const [busca, setBusca] = React.useState("");
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const termos = norm(busca).split(/\s+/).filter(Boolean);
  const visiveis = usuarios.filter((u) => {
    const perfilU = u.adminHub ? "admin" : u.perfil;
    const texto = norm(`${u.nome} ${u.email} ${perfilU ? NOME_PERFIL[perfilU] : "pendente"}`);
    return termos.every((t) => texto.includes(t));
  });

  return (
    <div className="flex flex-wrap items-start gap-5">
      <section className="flex-[1_1_320px] overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="text-[0.9375rem] font-semibold text-cataguases-marinho">Quem acessa o módulo</h2>
          <span className="text-xs text-slate-500">{visiveis.length === usuarios.length ? usuarios.length : `${visiveis.length} de ${usuarios.length}`}</span>
        </div>
        <div className="border-b border-slate-100 px-4 py-2">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, e-mail ou perfil…"
            aria-label="Buscar usuário"
            className={`${CAMPO} h-9 w-full`}
          />
        </div>
        <ul>
          {visiveis.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">Nenhum usuário encontrado.</li>}
          {visiveis.map((u) => {
            const perfil: PerfilEfetivo | null = u.adminHub ? "admin" : u.perfil;
            const nv = Object.values(u.permissoes).filter((p) => p.ver).length;
            const ne = Object.values(u.permissoes).filter((p) => p.editar).length;
            const resumo = !perfil
              ? "Liberado na Central, falta definir o perfil"
              : perfil === "admin" || perfil === "gestor"
                ? "Todas as secretarias"
                : `${ne ? `Edita ${ne} · ` : ""}vê ${nv === secretarias.length ? "todas" : `${qtd(nv, "secretaria")}`}`;
            const ativo = u.id === selId;
            return (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => setSelId(u.id)}
                  aria-current={ativo ? "true" : undefined}
                  className={cn("flex w-full flex-col gap-1 border-t border-slate-100 px-4 py-3 text-left first:border-0 hover:bg-slate-50", ativo && "bg-violet-50/60 shadow-[inset_3px_0_0_#6B4FBB]")}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <strong className="text-sm font-semibold text-cataguases-marinho">{u.nome}</strong>
                    <span className={cn("rounded-full px-2 py-0.5 text-[0.75rem]", perfil ? COR_PERFIL[perfil] : "bg-amber-100 text-amber-900")}>
                      {perfil ? NOME_PERFIL[perfil] : "Pendente"}
                    </span>
                  </span>
                  <span className="text-xs text-slate-600">{resumo}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
          Novas pessoas entram pela Central: Configurações → Usuários e acessos (ou por uma solicitação de acesso).
        </p>
      </section>

      {sel && <Editor key={sel.id} usuario={sel} secretarias={secretarias} aoSalvar={() => router.refresh()} master={masters.includes(sel.id)} haMasters={masters.length > 0} souAdmin={souAdmin} meuId={meuId} />}
    </div>
  );
}

function Editor({ usuario, secretarias, aoSalvar, master, haMasters, souAdmin, meuId }: { usuario: UsuarioMatriz; secretarias: Secretaria[]; aoSalvar: () => void; master: boolean; haMasters: boolean; souAdmin: boolean; meuId: string }) {
  const [perfil, setPerfil] = React.useState<PerfilEmendas>(usuario.perfil ?? "admin_secretaria");
  const [secretariaId, setSecretariaId] = React.useState<string>(usuario.secretariaId ?? "");
  const [mapa, setMapa] = React.useState<Record<string, { ver: boolean; editar: boolean }>>(usuario.permissoes);
  const [salvando, setSalvando] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; texto: string } | null>(null);

  if (usuario.adminHub) {
    return (
      <section className="flex-[999_1_560px] rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-cataguases-marinho">{usuario.nome}</h2>
        <p className="mt-3 rounded-lg border border-violet-200 bg-violet-50 p-4 text-sm text-violet-950">{DESCRICAO_PERFIL.admin} Definido na Central (admin do Hub).</p>
        {souAdmin && <BlocoAdminPlataforma usuarioId={usuario.id} admin souMesmo={usuario.id === meuId} aoSalvar={aoSalvar} />}
      </section>
    );
  }

  const total = perfil === "gestor";
  const consulta = perfil === "consulta";
  const p = (id: string) => mapa[id] ?? { ver: false, editar: false };
  const alterar = (id: string, campo: "ver" | "editar", valor: boolean) =>
    setMapa((m) => {
      const atual = { ...(m[id] ?? { ver: false, editar: false }), [campo]: valor };
      if (campo === "editar" && valor) atual.ver = true;
      if (campo === "ver" && !valor) atual.editar = false;
      return { ...m, [id]: atual };
    });
  const atalho = (tipo: "propria_ve_outras" | "so_propria" | "ve_todas") =>
    setMapa(
      Object.fromEntries(
        secretarias.map((s) => {
          const propria = s.id === secretariaId;
          return [s.id, { ver: tipo !== "so_propria" || propria, editar: tipo !== "ve_todas" && propria && !consulta }];
        })
      )
    );
  const perfisPermitidos: PerfilEmendas[] = ["gestor", "admin_secretaria", "operador", "consulta"];

  async function salvar() {
    setSalvando(true);
    setMsg(null);
    const r = await definirPermissoes({
      usuarioId: usuario.id,
      perfil,
      secretariaId: secretariaId || null,
      permissoes: total ? [] : secretarias.map((s) => ({ secretaria_id: s.id, ver: p(s.id).ver, editar: !consulta && p(s.id).editar })),
    });
    setSalvando(false);
    setMsg(r.sucesso ? { ok: true, texto: "Permissões salvas." } : { ok: false, texto: r.erro });
    if (r.sucesso) aoSalvar();
  }

  return (
    <section className="min-w-0 flex-[999_1_560px] rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-cataguases-marinho">{usuario.nome}</h2>
          <p className="text-[0.8125rem] text-slate-600">{usuario.email}</p>
          <p className="mt-1 max-w-xl text-[0.8125rem] text-slate-600">{DESCRICAO_PERFIL[perfil]}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Perfil
            <select className={CAMPO} value={perfil} onChange={(e) => setPerfil(e.target.value as PerfilEmendas)}>
              {perfisPermitidos.map((k) => (
                <option key={k} value={k}>
                  {NOME_PERFIL[k]}
                </option>
              ))}
            </select>
          </label>
          {!total && (
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
              Secretaria da pessoa
              <select className={CAMPO} value={secretariaId} onChange={(e) => setSecretariaId(e.target.value)}>
                <option value="">{consulta ? "(nenhuma)" : "Escolha…"}</option>
                {secretarias.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {total ? (
        <>
          <p className="mt-5 rounded-lg border border-violet-200 bg-violet-50 p-4 text-sm text-violet-950">
            Gestor: vê e edita todas as secretarias. Para restringir, troque o perfil para Admin de secretaria ou Operador.
          </p>
          {souAdmin && <BlocoAdminPlataforma usuarioId={usuario.id} admin={false} souMesmo={false} aoSalvar={aoSalvar} />}
          {usuario.perfil === "gestor" && <BlocoExcluirDocumentos usuarioId={usuario.id} pode={usuario.podeExcluirDocumentos} souAdmin={souAdmin} aoSalvar={aoSalvar} />}
          {usuario.perfil === "gestor" && <BlocoMaster usuarioId={usuario.id} master={master} haMasters={haMasters} souAdmin={souAdmin} aoSalvar={aoSalvar} />}
        </>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[0.8125rem] text-slate-600">Atalhos:</span>
            {(
              [
                ["propria_ve_outras", "Edita a própria, vê as outras"],
                ["so_propria", "Só a própria"],
                ["ve_todas", "Só visualiza todas"],
              ] as const
            ).map(([k, rotulo]) => (
              <button key={k} type="button" onClick={() => atalho(k)} className="h-8 rounded-full border border-slate-300 bg-white px-3 text-[0.8125rem] text-cataguases-marinho hover:bg-slate-50">
                {rotulo}
              </button>
            ))}
          </div>
          <TabelaAdaptavel ate="estreita" className="mt-3 rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-slate-600">
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Secretaria</th>
                  <th scope="col" className="w-28 px-3.5 py-2.5 text-center font-medium">Visualizar</th>
                  <th scope="col" className="w-28 px-3.5 py-2.5 text-center font-medium">Editar</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">Na prática</th>
                </tr>
              </thead>
              <tbody>
                {secretarias.map((s) => {
                  const x = p(s.id);
                  return (
                    <tr key={s.id} className={cn("border-t border-slate-100", s.id === secretariaId && "bg-indigo-50/40")}>
                      <th scope="row" className="px-3.5 py-2.5 text-left font-medium text-cataguases-marinho">
                        {s.nome}
                        {s.id === secretariaId && <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[0.75rem] font-normal text-indigo-900">secretaria da pessoa</span>}
                      </th>
                      <td className="px-3.5 py-2.5 text-center">
                        <input type="checkbox" className="h-[18px] w-[18px] accent-[#6B4FBB]" aria-label={`Visualizar ${s.nome}`} checked={x.ver} disabled={x.editar} onChange={(e) => alterar(s.id, "ver", e.target.checked)} />
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <input type="checkbox" className="h-[18px] w-[18px] accent-[#6B4FBB]" aria-label={`Editar ${s.nome}`} checked={!consulta && x.editar} disabled={consulta} onChange={(e) => alterar(s.id, "editar", e.target.checked)} />
                      </td>
                      <td className={cn("px-3.5 py-2.5 text-xs", x.editar && !consulta ? "text-violet-900" : x.ver ? "text-slate-700" : "text-slate-500")}>
                        {x.editar && !consulta ? "Vê e registra a execução" : x.ver ? "Só visualiza" : "Não vê esta secretaria"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TabelaAdaptavel>
        </>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-slate-600">Quem só visualiza não vê os botões de registro. A regra vale no banco de dados, não só na tela.</span>
        <div className="flex items-center gap-3">
          {msg && (msg.ok ? <AvisoOk>{msg.texto}</AvisoOk> : <span className="text-sm text-red-700" role="alert">{msg.texto}</span>)}
          <button type="button" disabled={salvando} onClick={salvar} className={CLASSE_BOTAO}>
            {salvando ? "Salvando…" : "Salvar permissões"}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Gestor master: decide encerramento das emendas, abertura/fechamento de exercício e importações. Só o administrador da Central designa. */
function BlocoMaster({ usuarioId, master, haMasters, souAdmin, aoSalvar }: { usuarioId: string; master: boolean; haMasters: boolean; souAdmin: boolean; aoSalvar: () => void }) {
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  async function alternar() {
    setSalvando(true);
    setErro(null);
    const r = await definirMaster({ usuarioId, master: !master });
    setSalvando(false);
    if (!r.sucesso) return setErro(r.erro);
    aoSalvar();
  }
  return (
    <div className="mt-4 rounded-lg border border-slate-200 p-4">
      <p className="text-sm font-medium text-cataguases-marinho">Gestor master {master && <span className="ml-1 rounded-full bg-violet-100 px-2 py-0.5 text-[0.75rem] text-violet-900">designado</span>}</p>
      <p className="mt-1 text-xs text-slate-600">
        Decide o encerramento das emendas, a abertura e o fechamento do exercício e as importações de planilha.{" "}
        {haMasters ? "Como já há gestor master, os demais gestores deixam de decidir essas coisas." : "Enquanto nenhum for designado, todos os gestores seguem decidindo."}
      </p>
      {souAdmin ? (
        <button type="button" onClick={() => void alternar()} disabled={salvando} className="mt-2 inline-flex min-h-9 py-1 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50">
          {salvando ? "Salvando…" : master ? "Retirar gestor master" : "Designar gestor master"}
        </button>
      ) : (
        <p className="mt-2 text-xs text-slate-500">Só o administrador da Central designa o gestor master.</p>
      )}
      {erro && <p className="mt-2 text-sm text-red-700" role="alert">{erro}</p>}
    </div>
  );
}

/** Administrador da plataforma: acesso total à Central e a todos os módulos, inclusive conceder esse mesmo privilégio. Só um administrador altera. */
function BlocoAdminPlataforma({ usuarioId, admin, souMesmo, aoSalvar }: { usuarioId: string; admin: boolean; souMesmo: boolean; aoSalvar: () => void }) {
  const { confirmar } = useDialogos();
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  async function alternar() {
    const ok = await confirmar({
      titulo: admin ? "Retirar o privilégio de administrador?" : "Tornar esta pessoa administradora da plataforma?",
      mensagem: admin ? "Ela deixa de ter acesso total e volta a depender das permissões de cada módulo." : "Ela passa a ter acesso total à Central e a todos os módulos, inclusive para conceder ou retirar esse privilégio de outras pessoas.",
      rotuloConfirmar: admin ? "Retirar" : "Tornar administradora",
      tom: "perigo",
    });
    if (!ok) return;
    setSalvando(true);
    setErro(null);
    const r = await definirAdminPlataforma({ usuarioId, admin: !admin });
    setSalvando(false);
    if (!r.sucesso) return setErro(r.erro);
    aoSalvar();
  }
  return (
    <div className="mt-4 rounded-lg border border-slate-200 p-4">
      <p className="text-sm font-medium text-cataguases-marinho">Administrador da plataforma {admin && <span className="ml-1 rounded-full bg-violet-100 px-2 py-0.5 text-[0.75rem] text-violet-900">concedido</span>}</p>
      <p className="mt-1 text-xs text-slate-600">Acesso total à Central e a todos os módulos, inclusive para conceder esse privilégio a outras pessoas.</p>
      {admin && souMesmo ? (
        <p className="mt-2 text-xs text-slate-500">Você não pode retirar o seu próprio privilégio.</p>
      ) : (
        <button type="button" onClick={() => void alternar()} disabled={salvando} className="mt-2 inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm font-medium text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50">
          {salvando ? "Salvando…" : admin ? "Retirar administrador" : "Tornar administrador da plataforma"}
        </button>
      )}
      {erro && <p className="mt-2 text-sm text-red-700" role="alert">{erro}</p>}
    </div>
  );
}

/** Caixinha: esta pessoa pode excluir documentos das emendas? Só o administrador da Central altera. */
function BlocoExcluirDocumentos({ usuarioId, pode, souAdmin, aoSalvar }: { usuarioId: string; pode: boolean; souAdmin: boolean; aoSalvar: () => void }) {
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  async function alternar(valor: boolean) {
    setSalvando(true);
    setErro(null);
    const r = await definirPodeExcluirDocumentos({ usuarioId, valor });
    setSalvando(false);
    if (!r.sucesso) return setErro(r.erro);
    aoSalvar();
  }
  return (
    <div className="mt-4 rounded-lg border border-slate-200 p-4">
      <label className="flex items-start gap-2 text-sm font-medium text-cataguases-marinho">
        <input type="checkbox" className="mt-0.5 h-4 w-4 cursor-pointer" checked={pode} disabled={!souAdmin || salvando} onChange={(e) => void alternar(e.target.checked)} />
        <span>
          Pode excluir documentos
          <span className="mt-0.5 block text-xs font-normal text-slate-600">Remover o vínculo de documentos anexados às emendas. Sem a marca, a pessoa continua enviando e analisando, mas não exclui.</span>
        </span>
      </label>
      {!souAdmin && <p className="mt-2 text-xs text-slate-500">Só o administrador da Central altera esta permissão.</p>}
      {erro && <p className="mt-2 text-sm text-red-700" role="alert">{erro}</p>}
    </div>
  );
}
