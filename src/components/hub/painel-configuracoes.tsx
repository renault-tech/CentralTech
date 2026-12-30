"use client";

import * as React from "react";
import { Check, Copy, Plus, Search, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn, ESTILO_CAMPO_PADRAO as ESTILO_CAMPO } from "@/lib/utils";
import { definirAcesso, definirPermissoesContratos, liberarLeituraContratosDoSetor, enviarLinkPrimeiroAcessoPorEmail, gerarLinkDeAcesso, obterLinkPrimeiroAcesso, removerUsuario } from "@/lib/actions/configuracoes";
import { PermissoesCompras } from "@/components/hub/permissoes-compras";
import { FormularioDecisaoModulos } from "@/components/hub/formulario-decisao-modulos";
import type { CatalogoItem, DocumentoNumera } from "@/lib/catalogos-solicitacao";
import { MODULOS, moduloInfo } from "@/lib/modulos-info";
import type { UsuarioComAcessos } from "@/lib/dados/usuarios";
import type { DecisaoAprovacao, ResultadoModulo } from "@/lib/actions/provisionamento-modulos";
import type { Modulo } from "@/types/database";
import { useDialogos } from "@/components/ui/dialogos";
import { AvisoOk } from "@/components/ui/toaster";
import { qtd } from "@/lib/plural";

const TODOS_MODULOS = Object.values(MODULOS);

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

type Catalogos = {
  setoresCompras: CatalogoItem[];
  secretariasRequerimentos: CatalogoItem[];
  documentosNumera: DocumentoNumera[];
  secretariasEmendas: CatalogoItem[];
  secretariasImoveis: CatalogoItem[];
};

/** Largura única da coluna de cada módulo (cabeçalho e linhas alinham sem tabela). */
const COLUNA_MODULO = "w-[4.75rem] flex-none text-center";

export function PainelConfiguracoes({
  usuarios,
  setoresCompras,
  secretariasRequerimentos,
  documentosNumera,
  secretariasEmendas,
  secretariasImoveis,
  abrirNovo = false,
}: { usuarios: UsuarioComAcessos[]; abrirNovo?: boolean } & Catalogos) {
  // Bug real reportado pelo usuário: o formulário de edição abria sempre
  // ABAIXO da tabela inteira (estado único compartilhado), então clicar em
  // "Editar" numa das primeiras linhas de uma tabela longa mudava o estado
  // corretamente, mas o formulário aparecia fora da área visível — parecia
  // que o clique não fazia nada. Corrigido abrindo o formulário na própria
  // linha (mesmo padrão de linha expansível já usado em Processos/Contratos
  // no App-Compras), sem precisar rolar até o fim da tabela.
  const [editandoId, setEditandoId] = React.useState<string | null>(null);
  const semLeitura = usuarios.filter((u) => u.ativo && u.contratos?.deContratos && !u.contratos.ver && !u.contratos.editar).length;
  const [criandoNovo, setCriandoNovo] = React.useState(abrirNovo);
  const [busca, setBusca] = React.useState("");
  const [mostrarInativos, setMostrarInativos] = React.useState(false);

  // Busca por nome, e-mail, módulo liberado ("compras", "numera"...) ou
  // "admin"/"inativo" — sem acento nem caixa, para achar "Júnia" digitando
  // "junia". Tudo no cliente: a lista inteira já está carregada (dezenas de
  // contas), então não há por que ir ao servidor a cada tecla.
  const itens = React.useMemo(() => {
    const termo = normalizar(busca.trim());
    // Removidos/inativos ficam fora da lista até pedir para mostrá-los (ou buscar por "inativo").
    const base = mostrarInativos || termo.includes("inativo") ? usuarios : usuarios.filter((u) => u.ativo);
    if (!termo) return base;
    return base.filter((u) => {
      const alvo = normalizar(
        [
          u.nome,
          u.email,
          u.adminHub ? "admin" : "",
          u.ativo ? "ativo" : "inativo",
          ...u.modulos.map((m) => `${m} ${moduloInfo(m).nome}`),
        ].join(" ")
      );
      return termo.split(/\s+/).every((parte) => alvo.includes(parte));
    });
  }, [usuarios, busca, mostrarInativos]);

  const catalogos = { setoresCompras, secretariasRequerimentos, documentosNumera, secretariasEmendas, secretariasImoveis };

  function alternarEdicao(id: string) {
    setCriandoNovo(false);
    setEditandoId((atual) => (atual === id ? null : id));
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
      <h2 className="sr-only">Pessoas com acesso</h2>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, e-mail ou módulo"
            aria-label="Buscar usuário"
            className={`${ESTILO_CAMPO} w-full pl-8`}
          />
        </div>
        <Button
          size="sm"
          className="shrink-0"
          onClick={() => {
            setEditandoId(null);
            setCriandoNovo(true);
          }}
          disabled={criandoNovo}
        >
          <Plus className="mr-1 h-4 w-4" aria-hidden />
          Conceder acesso
        </Button>
      </div>

      {semLeitura > 0 && <LiberarContratosEmLote quantidade={semLeitura} />}

      {criandoNovo && (
        <div className="mt-3">
          <FormularioAcesso usuario={null} {...catalogos} onFechar={() => setCriandoNovo(false)} />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-slate-600">
        <p aria-live="polite">
          {busca.trim() ? `${itens.length} ${itens.length === 1 ? "encontrada" : "encontradas"}` : `${itens.length} ${itens.length === 1 ? "pessoa" : "pessoas"}`}
          {!mostrarInativos && usuarios.some((u) => !u.ativo) ? ` · ${usuarios.filter((u) => !u.ativo).length} inativas ocultas` : ""}
        </p>
        <label className="flex items-center gap-1.5 text-slate-500">
          <input type="checkbox" checked={mostrarInativos} onChange={(e) => setMostrarInativos(e.target.checked)} />
          Mostrar inativos
        </label>
      </div>

      {/* Uma linha por pessoa: nome à esquerda, módulos à direita. Em tela estreita os módulos descem para baixo do nome. */}
      <div className="mt-1.5 overflow-hidden rounded-[0.75rem] border border-slate-200">
        <div aria-hidden className="hidden items-end gap-3 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 lg:flex">
          <span className="min-w-0 flex-1">Pessoa</span>
          {TODOS_MODULOS.map((m) => (
            <span key={m.chave} className={cn(COLUNA_MODULO, "leading-tight")}>{m.nomeCurto}</span>
          ))}
          <span className="w-[4.75rem] flex-none" />
        </div>
        <ul className="max-h-[calc(100dvh-15rem)] min-h-[16rem] divide-y divide-slate-200/70 overflow-y-auto">
          {itens.map((u) => {
            const aberto = editandoId === u.id;
            return (
              <li key={u.id} className={cn("px-3 py-2", aberto && "bg-slate-50")}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 lg:flex-nowrap">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-slate-800">
                      {u.nome}
                      {u.adminHub && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[rgba(233,166,59,0.18)] px-2 text-xs font-medium text-[#8A5A00]">
                          <ShieldCheck className="h-3 w-3" aria-hidden /> Administrador
                        </span>
                      )}
                      {!u.ativo && <span className="rounded-full bg-slate-200 px-2 text-xs font-medium text-slate-700">Inativo</span>}
                    </p>
                    <p className="truncate text-xs text-slate-600" title={u.email}>{u.email}</p>
                    {u.contratos?.deContratos && !u.contratos.ver && !u.contratos.editar && <AvisoSemLeituraContratos usuarioId={u.id} />}
                    {u.nuncaEntrou && u.ativo && <PrimeiroAcessoPendente usuarioId={u.id} linkInicial={u.linkPrimeiroAcesso} />}
                  </div>
                  {/* Em tela estreita, só os módulos liberados, por nome. */}
                  <p className="order-last w-full text-xs leading-relaxed text-slate-700 lg:hidden">
                    {u.adminHub ? "Todos os módulos (administrador)" : u.modulos.length ? TODOS_MODULOS.filter((m) => u.modulos.includes(m.chave)).map((m) => m.nomeCurto).join(" · ") : "Nenhum módulo liberado"}
                  </p>
                  <div className="hidden items-center gap-x-3 lg:flex">
                    {TODOS_MODULOS.map((m) => {
                      const liberado = u.modulos.includes(m.chave);
                      // Administrador tem acesso pleno, marcado ou não: o anel tracejado mostra o acesso que vem do cargo.
                      const implicito = !liberado && u.adminHub;
                      const situacao = implicito ? "acesso de administrador" : liberado ? "liberado" : "sem acesso";
                      return (
                        <span key={m.chave} className={COLUNA_MODULO} title={`${m.nomeCurto}: ${situacao}`}>
                          <span className="sr-only">{`${m.nomeCurto}: ${situacao}`}</span>
                          {liberado || implicito ? (
                            <span
                              aria-hidden
                              className={cn("inline-flex h-6 w-6 items-center justify-center rounded-full", implicito && "border border-dashed")}
                              style={implicito ? { borderColor: m.cor, color: m.corTexto } : { backgroundColor: `${m.cor}1A`, color: m.corTexto }}
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                            </span>
                          ) : (
                            <span aria-hidden className="inline-flex h-6 w-6 items-center justify-center text-slate-400">–</span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <Button size="sm" variant="outline" className="w-[4.75rem] flex-none" aria-expanded={aberto} onClick={() => alternarEdicao(u.id)}>
                    {aberto ? "Fechar" : "Editar"}
                  </Button>
                </div>
                {aberto && (
                  <div className="mt-2.5">
                    <FormularioAcesso usuario={u} {...catalogos} onFechar={() => setEditandoId(null)} />
                  </div>
                )}
              </li>
            );
          })}
          {itens.length === 0 && (
            <li className="px-3 py-8 text-center text-sm text-slate-600">
              {usuarios.length === 0 ? "Nenhuma pessoa com acesso ainda." : "Ninguém encontrado para essa busca."}
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}

function FormularioAcesso({
  usuario,
  setoresCompras,
  secretariasRequerimentos,
  documentosNumera,
  secretariasEmendas,
  secretariasImoveis,
  onFechar,
}: {
  usuario: UsuarioComAcessos | null;
  onFechar: () => void;
} & Catalogos) {
  const { confirmar } = useDialogos();
  const [email, setEmail] = React.useState(usuario?.email ?? "");
  const [nome, setNome] = React.useState(usuario?.nome ?? "");
  const [adminHub, setAdminHub] = React.useState(usuario?.adminHub ?? false);
  const [modulos, setModulos] = React.useState<Modulo[]>(usuario?.modulos ?? []);
  const [ativo, setAtivo] = React.useState(usuario?.ativo ?? true);

  const [pendente, setPendente] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  const [resultados, setResultados] = React.useState<Partial<Record<Modulo, ResultadoModulo>> | null>(null);

  // Só módulos que a pessoa AINDA não tinha (ou o cadastro inteiro, se está
  // sendo criado agora) precisam de perfil/setor/secretaria — um módulo já
  // liberado continua marcado sem pedir a decisão de novo, para não arriscar
  // rebaixar um perfil sem querer só por reabrir este formulário.
  const jaTinha = React.useCallback((m: Modulo) => !!usuario?.modulos.includes(m), [usuario]);
  const precisaDecisao = (m: Modulo) => modulos.includes(m) && !jaTinha(m);
  const modulosParaDecisao = (["compras", "requerimentos", "numera", "emendas", "frotas", "imoveis"] as Modulo[]).filter(precisaDecisao);

  function alternarModulo(m: Modulo, marcado: boolean) {
    setModulos((prev) => (marcado ? [...prev, m] : prev.filter((x) => x !== m)));
  }

  const [decisoes, setDecisoes] = React.useState<DecisaoAprovacao>({});
  const [decisoesValidas, setDecisoesValidas] = React.useState(true);
  const podeSalvar = !!email && !!nome && decisoesValidas;

  async function salvar() {
    setPendente(true);
    setErro(null);
    const resultado = await definirAcesso({
      usuarioId: usuario?.id,
      email,
      nome,
      adminHub,
      modulos,
      ativo,
      decisoes,
    });
    setPendente(false);
    if (!resultado.sucesso) {
      setErro(resultado.erro);
      return;
    }
    if (Object.keys(resultado.resultados).length > 0) {
      setResultados(resultado.resultados);
      return;
    }
    onFechar();
  }

  async function remover() {
    if (!usuario) return;
    const ok = await confirmar({
      titulo: `Remover ${usuario.nome}?`,
      mensagem: "Tira o acesso a todos os módulos (inclusive Numera) e bloqueia o login. O histórico (processos, logs, documentos) é mantido com o nome. Dá para reativar depois, marcando Ativo e os módulos.",
      rotuloConfirmar: "Remover",
      tom: "perigo",
    });
    if (!ok) return;
    setPendente(true);
    setErro(null);
    const r = await removerUsuario({ usuarioId: usuario.id, email: usuario.email });
    setPendente(false);
    if (!r.sucesso) {
      setErro(r.erro);
      return;
    }
    onFechar();
  }

  if (resultados) {
    return (
      <div className="space-y-3">
        {(Object.entries(resultados) as [Modulo, ResultadoModulo][]).map(
          ([m, r]) =>
            r && (
              <div
                key={m}
                className={`rounded-md border px-3 py-2 text-sm ${
                  r.sucesso
                    ? "border-green-200 bg-green-50 text-green-800"
                    : "border-red-200 bg-red-50 text-red-800"
                }`}
              >
                <p className="font-medium">
                  {moduloInfo(m).nome}: {r.sucesso ? "acesso concedido" : "falhou"}
                </p>
                {r.mensagem && <p className="mt-0.5 text-xs">{r.mensagem}</p>}
                {r.linkPrimeiroAcesso && <LinkCopiavel link={r.linkPrimeiroAcesso} />}
              </div>
            )
        )}
        <Button size="sm" variant="outline" onClick={onFechar}>
          Fechar
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <p className="text-xs font-medium text-slate-600">
        {usuario ? `Editando acesso de ${usuario.nome}` : "Conceder novo acesso"}
      </p>
      {usuario && <div className="mt-2"><BlocoLinkDeAcesso usuarioId={usuario.id} /></div>}
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div>
          <label className="text-xs text-slate-500">E-mail</label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!!usuario}
            className={`${ESTILO_CAMPO} mt-1 w-full disabled:bg-slate-100`}
          />
        </div>
        <div>
          <label className="text-xs text-slate-500">Nome</label>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={`${ESTILO_CAMPO} mt-1 w-full`}
          />
        </div>
      </div>

      <div className="mt-3">
        <p className="text-xs text-slate-500">Módulos liberados</p>
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
          {TODOS_MODULOS.map((m) => {
            const marcado = modulos.includes(m.chave);
            return (
              <label
                key={m.chave}
                className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                  marcado ? "border-slate-300 bg-white" : "border-slate-200 bg-slate-100/60 text-slate-500"
                }`}
                style={marcado ? { borderColor: `${m.cor}55` } : undefined}
              >
                <input
                  type="checkbox"
                  checked={marcado}
                  onChange={(e) => alternarModulo(m.chave, e.target.checked)}
                />
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: m.cor }} aria-hidden />
                <span className={marcado ? "font-medium text-slate-700" : undefined}>{m.nome}</span>
                {!marcado && adminHub && <span className="ml-auto text-[0.75rem] text-slate-500">acesso pleno de administrador</span>}
              </label>
            );
          })}
        </div>
        {adminHub && (
          <p className="mt-1.5 text-xs text-slate-600">
            Administrador tem acesso pleno a todos os módulos. Marque aqui só o que precisar de cadastro próprio
            (perfil, setor etc.) nos aplicativos com login à parte.
          </p>
        )}
        {usuario?.modulos.includes("numera") && !modulos.includes("numera") && (
          <p className="mt-1.5 text-xs text-amber-700">
            Desmarcar aqui tira o Numera da Central, mas a conta de lá continua ativa. Para desativar, entre no Numera, Configurações, Usuários.
          </p>
        )}
      </div>

      {usuario?.compras && <PermissoesCompras usuarioId={usuario.id} nome={usuario.nome} perfil={usuario.compras.perfil} inicial={usuario.compras.ligadas} retiradas={usuario.compras.retiradas} />}

      {modulosParaDecisao.length > 0 && (
        <div className="mt-3">
          <FormularioDecisaoModulos
            modulosVisiveis={modulosParaDecisao}
            setoresCompras={setoresCompras}
            secretariasRequerimentos={secretariasRequerimentos}
            documentosNumera={documentosNumera}
            secretariasEmendas={secretariasEmendas}
        secretariasImoveis={secretariasImoveis}
            onMudar={(d, valido) => {
              setDecisoes(d);
              setDecisoesValidas(valido);
            }}
          />
        </div>
      )}

      <div className="mt-3 flex gap-4">
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <input type="checkbox" checked={adminHub} onChange={(e) => setAdminHub(e.target.checked)} />
          Admin do hub (vê e gerencia tudo)
        </label>
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
          Ativo
        </label>
      </div>

      {erro && <p className="mt-2 text-xs text-red-700">{erro}</p>}
      <div className="mt-3 flex gap-2">
        <Button size="sm" disabled={pendente || !podeSalvar} onClick={salvar}>
          {pendente ? "Salvando…" : "Salvar"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onFechar}>
          Cancelar
        </Button>
        {usuario && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto border-red-200 text-red-700 hover:bg-red-50"
            disabled={pendente}
            onClick={remover}
          >
            Remover usuário
          </Button>
        )}
      </div>
    </div>
  );
}

/** Sob o nome de quem ainda não acessou: o link de primeiro acesso, que
 * continua aqui até a pessoa definir a senha (e então some sozinho). */
function PrimeiroAcessoPendente({ usuarioId, linkInicial }: { usuarioId: string; linkInicial: string | null }) {
  const [link, setLink] = React.useState(linkInicial);
  const [gerando, setGerando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);
  const [enviadoPara, setEnviadoPara] = React.useState<string | null>(null);

  async function enviarPorEmail() {
    setEnviando(true);
    setErro(null);
    setEnviadoPara(null);
    const r = await enviarLinkPrimeiroAcessoPorEmail(usuarioId);
    setEnviando(false);
    if (r.sucesso) {
      setLink(r.link);
      setEnviadoPara(r.email);
    } else {
      setErro(r.erro);
    }
  }

  async function gerar() {
    setGerando(true);
    setErro(null);
    const r = await obterLinkPrimeiroAcesso(usuarioId);
    setGerando(false);
    if (r.sucesso) setLink(r.link);
    else setErro(r.erro);
  }

  return (
    <div className="mt-1 max-w-sm">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
        <span className="font-medium text-amber-800">{link ? "Ainda não entrou. Envie este link, que vale para todos os módulos:" : "Ainda não entrou"}</span>
        {!link && (
          <button type="button" onClick={gerar} disabled={gerando} className="font-medium text-cataguases-azul hover:underline disabled:opacity-50">
            {gerando ? "Gerando…" : "Gerar link"}
          </button>
        )}
        <button type="button" onClick={enviarPorEmail} disabled={enviando} className="font-medium text-cataguases-azul hover:underline disabled:opacity-50">
          {enviando ? "Enviando…" : link ? "Reenviar por e-mail" : "Enviar por e-mail"}
        </button>
      </p>
      {link && <LinkCopiavel link={link} />}
      {enviadoPara && <p className="mt-0.5 text-[0.75rem] text-green-700">Enviado para {enviadoPara}.</p>}
      {erro && <p className="mt-0.5 text-[0.75rem] text-red-700">{erro}</p>}
    </div>
  );
}

/** Dentro da edição de uma pessoa já cadastrada: gera um link para ela definir uma senha nova (vale para qualquer conta). */
function BlocoLinkDeAcesso({ usuarioId }: { usuarioId: string }) {
  const [link, setLink] = React.useState<string | null>(null);
  const [gerando, setGerando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  async function gerar() {
    setGerando(true);
    setErro(null);
    const r = await gerarLinkDeAcesso(usuarioId);
    setGerando(false);
    if (r.sucesso) setLink(r.link);
    else setErro(r.erro);
  }
  return (
    <div className="mb-3 rounded-lg border border-slate-200 bg-white p-2.5">
      <p className="text-xs font-medium text-slate-700">Link para definir senha</p>
      <p className="text-[0.75rem] text-slate-500">Serve para quem esqueceu a senha ou ainda não entrou. Envie só à própria pessoa: quem usa o link define a senha e entra como ela. Vale até ser usado.</p>
      {link ? <LinkCopiavel link={link} /> : (
        <Button type="button" size="sm" variant="outline" className="mt-1.5" onClick={gerar} disabled={gerando}>
          {gerando ? "Gerando…" : "Gerar link de acesso"}
        </Button>
      )}
      {erro && <p className="mt-1 text-[0.75rem] text-red-700">{erro}</p>}
    </div>
  );
}

function LinkCopiavel({ link }: { link: string }) {
  const [copiado, setCopiado] = React.useState(false);
  return (
    <div className="mt-1.5 flex items-center gap-1.5">
      <input
        readOnly
        value={link}
        className="flex-1 truncate rounded border border-green-300 bg-white px-2 py-1 text-[0.75rem] text-slate-600"
        onFocus={(e) => e.currentTarget.select()}
      />
      <button
        type="button"
        className="rounded border border-green-300 bg-white p-1 text-green-700 hover:bg-green-100"
        title="Copiar link"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 1500);
        }}
      >
        {copiado ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}


/** Aviso na linha: perfil de Contratos sem a leitura — um clique libera (só "ver"; editar continua um passo consciente). */
function AvisoSemLeituraContratos({ usuarioId }: { usuarioId: string }) {
  const [pendente, setPendente] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  async function liberar() {
    setPendente(true);
    setErro(null);
    const r = await definirPermissoesContratos({ usuarioId, ver: true, editar: false });
    setPendente(false);
    if (!r.sucesso) setErro(r.erro);
  }
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-amber-700">
      Perfil de Contratos sem permissão para ver contratos.
      <button type="button" onClick={liberar} disabled={pendente} className="font-medium underline underline-offset-2 hover:no-underline disabled:opacity-60">
        {pendente ? "Liberando…" : "Liberar leitura"}
      </button>
      {erro && <span className="text-red-700">{erro}</span>}
    </p>
  );
}

/** Ação em lote: libera a leitura de contratos a todo o setor de Contratos que ainda não a tem. Só acrescenta. */
function LiberarContratosEmLote({ quantidade }: { quantidade: number }) {
  const [pendente, setPendente] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; texto: string } | null>(null);
  async function liberar() {
    setPendente(true);
    setMsg(null);
    const r = await liberarLeituraContratosDoSetor();
    setPendente(false);
    setMsg(r.sucesso ? { ok: true, texto: `Leitura de contratos liberada para ${qtd(r.liberados, "pessoa")}.` } : { ok: false, texto: r.erro });
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-amber-900">
      <span>
        {quantidade} {quantidade === 1 ? "pessoa do setor de Contratos não vê" : "pessoas do setor de Contratos não veem"} nenhum contrato no Compras.
      </span>
      <Button size="sm" variant="outline" disabled={pendente} onClick={liberar}>
        {pendente ? "Liberando…" : "Liberar leitura a todos"}
      </Button>
      {msg && (msg.ok ? <AvisoOk>{msg.texto}</AvisoOk> : <span role="alert" className="text-red-700">{msg.texto}</span>)}
    </div>
  );
}
