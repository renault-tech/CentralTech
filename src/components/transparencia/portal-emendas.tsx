"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CircleHelp, Download, Eye, Mail, MoreVertical, PanelLeftClose, PanelLeftOpen, PlayCircle, Search, SlidersHorizontal, X } from "lucide-react";

import { Brasao } from "@/components/brasao";
import { AlternarTema } from "@/components/layout/alternar-tema";
import { atualizarFiltrosNaUrl } from "@/lib/filtros-url";
import { ORDEM_TIPOS, TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { objetoResumido } from "@/lib/emendas/objeto-resumido";
import { agrupar, FILTROS_VAZIOS, filtrar, NOME_PARTE, ORDENS, ordenar, pagamentosPorMes, SITUACOES_PUBLICAS, situacaoPublica, totais, ultimosLancamentos, type Filtros, type Ordem, type ParteDoDinheiro } from "@/lib/emendas/portal-agregados";
import { paraCsv } from "@/lib/emendas/portal-csv";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";
import { dataBr } from "@/lib/emendas/regras";
import { tourPorId } from "@/lib/tours/tours";

import { CadastroBoletim, type Escolha } from "./boletim";
import { ABAS_DETALHE, AcoesDetalhe, DetalheEmenda, FichaImpressa, type AbaDetalhe } from "./detalhe-emenda";
import { ProvedorDica } from "./dica";
import { Folha } from "./folha";
import { TamanhoDaLetra } from "./tamanho-letra";
import { GuiaPortal } from "./guia";
import { COR_SITUACAO } from "./selos";
import { ListaEmendas, ListaImpressa, POR_PAGINA, VereadoresSecretarias, VisaoGeral, type Agrupamento } from "./vistas";

export type MetaPublica = {
  cota: number;
  saudeMinPct: number;
  leiLoa: string | null;
  dataLoa: string | null;
  municipio: string | null;
  unidadeParlamentar: string | null;
  publicadoEm: string | null;
};

type Props = {
  linhas: LinhaPortal[];
  versao: string;
  geradoEm: string;
  etapas: Record<string, string>;
  ano: number;
  anos: number[];
  meta: MetaPublica;
  previa: boolean;
};

type Aba = "geral" | "emendas" | "quem";
const ABAS: { chave: Aba; nome: string; curto: string }[] = [
  { chave: "geral", nome: "Visão geral", curto: "Visão geral" },
  { chave: "emendas", nome: "Emendas", curto: "Emendas" },
  { chave: "quem", nome: "Vereadores e secretarias", curto: "Vereadores" },
];
const ROTULO_FILTRO: Record<keyof Filtros, string> = { busca: "Busca", vereador: "Vereador", secretaria: "Secretaria", tipo: "Tipo", situacao: "Situação", area: "Área", parte: "Com valor" };
const CHAVE_TOUR = "portal-emendas-tour-visto";
const CHAVE_FILTROS = "portal-filtros-recolhidos";
const EVENTO_FILTROS = "portal-filtros-mudou";
/** Coluna de filtros recolhida (só no computador): lembrada neste navegador. */
function useFiltrosRecolhidos(): [boolean, (v: boolean) => void] {
  const valor = React.useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENTO_FILTROS, cb);
      return () => window.removeEventListener(EVENTO_FILTROS, cb);
    },
    () => {
      try {
        return localStorage.getItem(CHAVE_FILTROS) === "1";
      } catch {
        return false;
      }
    },
    () => false
  );
  return [
    valor,
    (v) => {
      try {
        localStorage.setItem(CHAVE_FILTROS, v ? "1" : "0");
      } catch {
        /* sem armazenamento: não recolhe */
      }
      window.dispatchEvent(new Event(EVENTO_FILTROS));
    },
  ];
}
const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).replace(",", " às");

/** Largura a partir da qual o detalhe da emenda abre AO LADO da lista (abaixo disso, numa folha por cima). */
function useLargo() {
  return React.useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 1280px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1280px)").matches,
    () => true
  );
}

export function PortalEmendas(props: Props) {
  return (
    <ProvedorDica>
      <Portal {...props} />
    </ProvedorDica>
  );
}

function Portal({ linhas, versao, geradoEm, etapas, ano, anos, meta, previa }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const largo = useLargo();
  const nomeEtapa = React.useCallback((c: string) => etapas[c] ?? c, [etapas]);

  // ——— estado (a verdade é local; a URL só espelha, para o recorte poder ser compartilhado) ———
  const [f, setF] = React.useState<Filtros>(() => ({
    busca: params.get("q") ?? "",
    vereador: params.get("vereador") ?? "",
    secretaria: params.get("secretaria") ?? "",
    tipo: params.get("tipo") ?? "",
    situacao: params.get("situacao") ?? "",
    area: params.get("area") ?? "",
    parte: params.get("parte") ?? "",
  }));
  const [ordem, setOrdem] = React.useState<Ordem>(() => (ORDENS.some((o) => o.chave === params.get("ordem")) ? (params.get("ordem") as Ordem) : "valor_desc"));
  const [aberta, setAberta] = React.useState<number | null>(() => (params.get("emenda") ? Number(params.get("emenda")) : null));
  const [aba, setAba] = React.useState<Aba>(() => {
    const a = params.get("aba");
    if (params.get("emenda")) return "emendas";
    return a === "emendas" || a === "quem" ? a : "geral";
  });
  const [abaDetalhe, setAbaDetalhe] = React.useState<AbaDetalhe>("resumo");
  const [agrupamento, setAgrupamento] = React.useState<Agrupamento>("vereador");
  const [ladoCelular, setLadoCelular] = React.useState<"vereador" | "secretaria">("vereador");
  const [limite, setLimite] = React.useState(POR_PAGINA);
  const [filtrosAbertos, setFiltrosAbertos] = React.useState(false);
  const [guia, setGuia] = React.useState(false);
  const [info, setInfo] = React.useState(false);
  /** Folha do boletim: aberta com o que a pessoa já estava olhando pré-escolhido. */
  const [boletim, setBoletim] = React.useState<Partial<Escolha> | null>(null);
  const [mais, setMais] = React.useState(false);
  const [recolhidos, recolher] = useFiltrosRecolhidos();
  const [aviso, setAviso] = React.useState<string | null>(null);
  const [consultadoEm, setConsultadoEm] = React.useState<string | null>(null);
  const geradoAgora = consultadoEm && consultadoEm > geradoEm ? consultadoEm : geradoEm;
  const vistaRef = React.useRef<HTMLDivElement>(null);

  const url = (m: Record<string, string | undefined>) => atualizarFiltrosNaUrl(new URLSearchParams(window.location.search), m, pathname, (u) => router.push(u, { scroll: false }));
  const mudar = (k: keyof Filtros, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setLimite(POR_PAGINA);
    url({ [k === "busca" ? "q" : k]: v || undefined });
  };
  const limpar = () => {
    setF(FILTROS_VAZIOS);
    url({ q: undefined, vereador: undefined, secretaria: undefined, tipo: undefined, situacao: undefined, area: undefined, parte: undefined });
  };
  const irPara = (a: Aba) => {
    setAba(a);
    if (a !== "emendas") setAberta(null);
    url({ aba: a === "geral" ? undefined : a, ...(a !== "emendas" ? { emenda: undefined } : {}) });
    vistaRef.current?.scrollTo({ top: 0 });
    if (window.innerWidth < 900) window.scrollTo({ top: 0 });
  };
  const abrir = (n: number | null) => {
    setAberta(n);
    url({ emenda: n ? String(n) : undefined });
  };
  const abrirDaVisaoGeral = (n: number) => {
    setAba("emendas");
    setAberta(n);
    url({ aba: "emendas", emenda: String(n) });
  };

  // ——— atualização ao vivo: consulta a versão e recarrega só os dados quando muda ———
  React.useEffect(() => {
    let atual = versao;
    let parado = false;
    const consultar = async () => {
      if (document.hidden || parado) return;
      try {
        const r = await fetch(`/transparencia/emendas/versao?ano=${ano}${previa ? "&previa=1" : ""}`, { cache: "no-store" });
        if (!r.ok) return;
        const j = (await r.json()) as { versao: string; geradoEm: string };
        if (j.versao !== atual) {
          atual = j.versao;
          router.refresh();
          setAviso("Dados atualizados agora");
        } else setConsultadoEm(j.geradoEm);
      } catch {
        /* sem rede: tenta na próxima */
      }
    };
    const id = window.setInterval(consultar, 180_000);
    const aoVoltar = () => !document.hidden && consultar();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      parado = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
    // `versao` muda a cada refresh; a referência local acompanha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ano, previa, router]);
  React.useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(null), 3500);
    return () => window.clearTimeout(t);
  }, [aviso]);

  // ——— tour: na primeira visita, e sempre pelo guia ———
  const iniciarTour = React.useCallback(async () => {
    setGuia(false);
    setInfo(false);
    setBoletim(null);
    setMais(false);
    const tour = tourPorId("portal-emendas");
    if (!tour) return;
    const { executarTour } = await import("@/components/ajuda/executar-tour");
    window.setTimeout(() => executarTour(tour), 250);
  }, []);
  React.useEffect(() => {
    try {
      if (localStorage.getItem(CHAVE_TOUR) || params.get("emenda")) return;
    } catch {
      return;
    }
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(CHAVE_TOUR, "1");
      } catch {
        /* sem armazenamento: o tour volta a aparecer, sem prejuízo */
      }
      iniciarTour(); // no celular os passos sem elemento na tela são pulados
    }, 1400);
    return () => window.clearTimeout(t);
    // só na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ——— dados (cada gráfico que também filtra ignora o próprio filtro, para mostrar todas as opções) ———
  const filtradas = React.useMemo(() => filtrar(linhas, f), [linhas, f]);
  const t = React.useMemo(() => totais(filtradas), [filtradas]);
  const semVereador = React.useMemo(() => filtrar(linhas, { ...f, vereador: "" }), [linhas, f]);
  const semSecretaria = React.useMemo(() => filtrar(linhas, { ...f, secretaria: "" }), [linhas, f]);
  const semTipo = React.useMemo(() => filtrar(linhas, { ...f, tipo: "" }), [linhas, f]);
  const semParte = React.useMemo(() => totais(filtrar(linhas, { ...f, parte: "" })), [linhas, f]);
  const lancamentos = React.useMemo(() => ultimosLancamentos(filtradas, 14), [filtradas]);
  const grupos = React.useMemo(() => {
    // Vereadores em ordem alfabética: quem indica não controla o ritmo do pagamento, então nada de ranking entre eles.
    if (agrupamento === "vereador") return agrupar(semVereador, (l) => l.vereador).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    if (agrupamento === "secretaria") return agrupar(semSecretaria, (l) => l.secretaria);
    return agrupar(semTipo, (l) => l.tipo);
  }, [agrupamento, semVereador, semSecretaria, semTipo]);
  const curva = React.useMemo(() => pagamentosPorMes(filtradas, ano), [filtradas, ano]);
  const lista = React.useMemo(() => ordenar(filtradas, ordem), [filtradas, ordem]);
  const contagemSituacao = React.useMemo(() => {
    const c: Record<string, number> = {};
    for (const l of filtrar(linhas, { ...f, situacao: "" })) c[situacaoPublica(l)] = (c[situacaoPublica(l)] ?? 0) + 1;
    return c;
  }, [linhas, f]);

  const vereadores = React.useMemo(() => [...new Set(linhas.map((l) => l.vereador))].sort((a, b) => a.localeCompare(b, "pt-BR")), [linhas]);
  const secretarias = React.useMemo(() => [...new Set(linhas.map((l) => l.secretaria))].sort((a, b) => a.localeCompare(b, "pt-BR")), [linhas]);
  const saudeTotal = linhas.filter((l) => l.saude).reduce((s, l) => s + l.valor, 0);
  const cotaTotal = meta.cota * vereadores.length;
  const ativos = (Object.keys(f) as (keyof Filtros)[]).filter((k) => f[k]);
  const hojeMes = ano < new Date().getFullYear() ? 12 : new Date().getMonth() + 1;

  const emendaAberta = aberta !== null ? (linhas.find((l) => l.numero === aberta) ?? null) : null;
  const indice = emendaAberta ? lista.findIndex((l) => l.numero === emendaAberta.numero) : -1;
  const navegar = React.useCallback(
    (d: number) => {
      const alvo = lista[indice + d];
      if (alvo) abrir(alvo.numero);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lista, indice]
  );
  React.useEffect(() => {
    if (!emendaAberta || aba !== "emendas") return;
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (e.defaultPrevented || /INPUT|SELECT|TEXTAREA/.test(alvo.tagName) || (largo && document.querySelector(".portal-folha"))) return;
      if (e.key === "ArrowRight") navegar(1);
      else if (e.key === "ArrowLeft") navegar(-1);
      else if (e.key === "Escape" && largo) abrir(null);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emendaAberta, aba, navegar, largo]);

  const valorFiltro = (k: keyof Filtros, v: string) =>
    k === "tipo" ? (TIPOS_EXECUCAO[v as keyof typeof TIPOS_EXECUCAO]?.nome ?? v) : k === "situacao" ? (SITUACOES_PUBLICAS.find((s) => s.chave === v)?.nome ?? v) : k === "area" ? (v === "saude" ? "Saúde" : "Demais áreas") : k === "parte" ? (NOME_PARTE[v as ParteDoDinheiro]?.toLowerCase() ?? v) : v;
  const escolherGrupo = (chave: string) => mudar(agrupamento, chave);
  const selecionadoGrupo = agrupamento === "vereador" ? f.vereador : agrupamento === "secretaria" ? f.secretaria : f.tipo;
  /** Frase curta do recorte, para o título da Visão geral e para o papel. */
  const partido = f.vereador ? linhas.find((l) => l.vereador === f.vereador)?.partido : null;
  const frase = (ks: typeof ativos) => ks.map((k) => (k === "vereador" ? [f.vereador, partido].filter(Boolean).join(" · ") : k === "busca" ? `“${f.busca}”` : k === "parte" ? `Com valor ${valorFiltro(k, f[k])}` : valorFiltro(k, f[k]))).join(" · ") || null;
  const recorte = frase(ativos);
  const recorteSemParte = frase(ativos.filter((k) => k !== "parte"));

  const endereco = () => {
    const p = new URLSearchParams(window.location.search);
    p.delete("previa");
    p.set("ano", String(ano));
    return p;
  };
  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso("Link copiado");
    } catch {
      setAviso("Não foi possível copiar o link");
    }
  };
  const copiarLink = () => copiar(`${window.location.origin}${pathname}?${endereco()}`);
  const compartilhar = async () => {
    if (!emendaAberta) return;
    const link = `${window.location.origin}${pathname}?ano=${ano}&emenda=${emendaAberta.numero}`;
    // No celular abre o menu do aparelho (WhatsApp, e-mail…); no computador copia.
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) await navigator.share({ title: `Emenda nº ${emendaAberta.numero}/${ano}`, text: objetoResumido(emendaAberta.objeto, 160), url: link }).catch(() => {});
    else await copiar(link);
  };
  const baixarLista = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([paraCsv(lista, nomeEtapa, window.location.origin)], { type: "text/csv;charset=utf-8" }));
    a.download = `emendas-${ano}${ativos.length ? "-selecao" : ""}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const abrirBoletim = () => setBoletim(f.vereador ? { oque: "vereador", vereador: f.vereador } : f.secretaria ? { oque: "secretaria", secretaria: f.secretaria } : {});
  const acompanhar = () => emendaAberta && setBoletim({ oque: "emenda", emenda: String(emendaAberta.numero) });

  const detalheAoLado = largo && aba === "emendas" && !!emendaAberta;

  const navDetalhe = emendaAberta && (
    <div className="pt-detalhe-nav">
      <button type="button" className="pt-icone" onClick={() => navegar(-1)} disabled={indice <= 0} aria-label="Emenda anterior">
        <ArrowLeft className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className="pt-icone" onClick={() => navegar(1)} disabled={indice < 0 || indice >= lista.length - 1} aria-label="Próxima emenda">
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      <span className="text-[0.75rem] tabular-nums text-[var(--p-tinta-3)]">{indice >= 0 ? `${indice + 1} de ${lista.length}` : "fora do recorte"}</span>
    </div>
  );
  /** ← → entre as partes do detalhe (sem passar para a emenda vizinha, que é o que as setas fazem fora daqui). */
  const trocarAba = (e: React.KeyboardEvent) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const i = ABAS_DETALHE.findIndex((a) => a.chave === abaDetalhe);
    const nova = ABAS_DETALHE[(i + passo + ABAS_DETALHE.length) % ABAS_DETALHE.length].chave;
    setAbaDetalhe(nova);
    document.getElementById(`pt-aba-${nova}`)?.focus();
  };
  const abasDetalhe = (
    <div className="pt-detalhe-abas" role="tablist" aria-label="Partes do detalhe" onKeyDown={trocarAba}>
      {ABAS_DETALHE.map((a) => (
        <button key={a.chave} id={`pt-aba-${a.chave}`} type="button" role="tab" className="pt-detalhe-aba" aria-selected={abaDetalhe === a.chave} aria-controls="pt-painel-detalhe" tabIndex={abaDetalhe === a.chave ? 0 : -1} onClick={() => setAbaDetalhe(a.chave)}>
          {a.nome}
        </button>
      ))}
    </div>
  );

  const campoBusca = (
    <label className="pt-busca">
      <span className="sr-only">Buscar emenda</span>
      <Search className="h-4 w-4" aria-hidden />
      <input type="search" value={f.busca} onChange={(e) => mudar("busca", e.target.value)} placeholder="Bairro, entidade ou nº" className="portal-campo" />
    </label>
  );
  const chips = (
    <>
      {ativos.map((k) => (
        <span key={k} className="pt-chip" title={`${ROTULO_FILTRO[k]}: ${valorFiltro(k, f[k])}`}>
          <span className="rot">{ROTULO_FILTRO[k]}:</span> <strong>{valorFiltro(k, f[k])}</strong>
          <button type="button" onClick={() => mudar(k, "")} aria-label={`Remover filtro ${ROTULO_FILTRO[k]}`}>
            <X className="h-3 w-3" aria-hidden />
          </button>
        </span>
      ))}
      {ativos.length > 1 && (
        <button type="button" className="pt-link ml-1 flex-none" onClick={limpar}>
          Limpar
        </button>
      )}
    </>
  );
  const textoDados = (
    <div className="flex flex-wrap gap-2">
      <a href={`/transparencia/emendas/dados?ano=${ano}&formato=csv`} className="pt-botao">
        <Download className="h-4 w-4" aria-hidden /> CSV (Excel)
      </a>
      <a href={`/transparencia/emendas/dados?ano=${ano}&formato=json`} className="pt-botao sec">
        <Download className="h-4 w-4" aria-hidden /> JSON
      </a>
    </div>
  );

  return (
    <div className="portal-raiz pt-app" data-impressao={emendaAberta && aba === "emendas" ? "ficha" : "lista"}>
      <a href="#portal-conteudo" className="pt-pular">
        Pular para o conteúdo
      </a>
      <a href="#conteudo-portal" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black">
        Pular para o conteúdo
      </a>
      {previa && (
        <div className="flex flex-none items-center justify-center gap-2 bg-[#E9A63B] px-4 py-1.5 text-center text-[0.8125rem] font-semibold text-[#2a1a00]">
          <Eye className="h-4 w-4" aria-hidden /> Prévia da gestão: {meta.publicadoEm ? "este exercício já está publicado" : "este exercício ainda NÃO está publicado"}. O público não vê este aviso.
        </div>
      )}

      {/* ——— Topo institucional ——— */}
      <header className="pt-topo">
        <div className="pt-topo-in cabecalho-escuro tema-fixo">
          <div className="pt-marca">
            <Brasao tamanho={42} className="h-[42px] w-[42px] object-contain" />
            <div className="min-w-0">
              <b>Prefeitura de Cataguases</b>
              <small>Portal da Transparência</small>
            </div>
          </div>
          <nav className="pt-abas" aria-label="Seções do portal">
            {ABAS.map((a) => (
              <button key={a.chave} type="button" className="pt-aba" aria-current={aba === a.chave ? "page" : undefined} onClick={() => irPara(a.chave)}>
                {a.nome}
              </button>
            ))}
          </nav>
          <div className="pt-ativos pt-ativos-topo" aria-label="Filtros aplicados">
            {ativos.length > 0 && chips}
          </div>
          <div className="pt-acoes">
            <span className="pt-carimbo" title="Os dados se atualizam sozinhos, sem recarregar a página">
              <span className="portal-pulso" aria-hidden /> Atualizado em {dataHora(geradoAgora)}
            </span>
            <button type="button" className="pt-pilula ouro" onClick={abrirBoletim} data-tour="portal-boletim" aria-label="Receber novidades por e-mail">
              <Mail className="h-4 w-4" aria-hidden />
              <span className="pt-esconde-celular">Receber novidades</span>
            </button>
            <button type="button" className="pt-pilula pt-so-largo" onClick={() => setInfo(true)} data-tour="portal-dados" aria-label="Dados abertos" title="Baixar os dados e saber mais">
              <Download className="h-4 w-4" aria-hidden />
              <span className="pt-esconde-medio">Dados abertos</span>
            </button>
            <button type="button" className="pt-pilula so-icone pt-so-largo" onClick={() => setGuia(true)} data-tour="portal-ajuda" aria-label="Guia de uso" title="Guia de uso">
              <CircleHelp className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" className="pt-pilula so-icone pt-so-celular" onClick={() => setMais(true)} aria-label="Mais opções">
              <MoreVertical className="h-4 w-4" aria-hidden />
            </button>
            <span className="pt-so-largo">
              <AlternarTema />
            </span>
          </div>
        </div>
        <TamanhoDaLetra />
      </header>

      <div className="pt-corpo" data-detalhe={detalheAoLado ? "1" : "0"} data-recolhido={recolhidos ? "1" : "0"}>
        {recolhidos && (
          <button type="button" className="pt-filtros-faixa" onClick={() => recolher(false)} aria-label="Mostrar os filtros" title="Mostrar os filtros">
            <PanelLeftOpen className="h-5 w-5" aria-hidden />
            {ativos.length > 0 && <b>{ativos.length}</b>}
            <span>Filtrar</span>
          </button>
        )}
        {/* ——— Filtros ——— */}
        <aside className="pt-filtros" data-aberto={filtrosAbertos ? "1" : "0"} aria-label="Filtros" data-tour="portal-filtros">
          <div className="flex items-center">
            <h2>Filtrar</h2>
            <button type="button" className="pt-recolher" onClick={() => recolher(true)} aria-label="Recolher os filtros" title="Recolher os filtros">
              <PanelLeftClose className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" className="pt-icone pt-so-celular ml-auto" onClick={() => setFiltrosAbertos(false)} aria-label="Fechar filtros">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="pt-busca-lateral">{campoBusca}</div>
          {anos.length > 1 && (
            <Seletor id="f-ano" rotulo="Exercício" valor={String(ano)} aoMudar={(v) => url({ ano: v })} opcoes={anos.map((a) => [String(a), String(a)])} />
          )}
          <Seletor id="f-ver" rotulo="Vereador" valor={f.vereador} aoMudar={(v) => mudar("vereador", v)} opcoes={[["", "Todos"], ...vereadores.map((v) => [v, v] as [string, string])]} />
          <Seletor id="f-sec" rotulo="Secretaria" valor={f.secretaria} aoMudar={(v) => mudar("secretaria", v)} opcoes={[["", "Todas"], ...secretarias.map((v) => [v, v] as [string, string])]} />
          <Seletor id="f-tipo" rotulo="Tipo de execução" valor={f.tipo} aoMudar={(v) => mudar("tipo", v)} opcoes={[["", "Todos"], ...ORDEM_TIPOS.map((x) => [x, TIPOS_EXECUCAO[x].nome] as [string, string])]} />
          <Seletor id="f-area" rotulo="Área" valor={f.area} aoMudar={(v) => mudar("area", v)} opcoes={[["", "Todas"], ["saude", "Saúde"], ["demais", "Demais áreas"]]} />
          <div>
            <span className="pt-rotulo">Situação</span>
            <div className="pt-situacoes">
              {SITUACOES_PUBLICAS.map((s) => (
                <button key={s.chave} type="button" className="pt-sit" aria-pressed={f.situacao === s.chave} onClick={() => mudar("situacao", f.situacao === s.chave ? "" : s.chave)}>
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COR_SITUACAO[s.chave] }} />
                  {s.nome}
                  <b>{contagemSituacao[s.chave] ?? 0}</b>
                </button>
              ))}
            </div>
          </div>
          <div className="pt-filtros-pe">
            <span>
              <b className="tabular-nums">{filtradas.length}</b> emenda{filtradas.length === 1 ? "" : "s"} na seleção
            </span>
            {ativos.length > 0 && (
              <button type="button" className="pt-link" onClick={limpar}>
                Limpar todos os filtros
              </button>
            )}
            <button type="button" className="pt-botao pt-so-celular mt-2 w-full" onClick={() => setFiltrosAbertos(false)}>
              Ver {filtradas.length} resultado{filtradas.length === 1 ? "" : "s"}
            </button>
          </div>
        </aside>

        {/* ——— Conteúdo ——— */}
        <main id="conteudo-portal" className="pt-main">
          {ativos.length > 0 && (
            <div className="pt-ativos pt-ativos-celular" aria-label="Filtros aplicados">
              {chips}
            </div>
          )}
          <div className="pt-vista" ref={vistaRef} id="portal-conteudo" tabIndex={-1}>
            {aba !== "geral" && <h1 className="sr-only">Emendas impositivas de {ano}: {aba === "emendas" ? "lista de emendas" : "vereadores e secretarias"}</h1>}
            <div className={`pt-vista-in${aba !== "emendas" ? " pt-cheia" : ""}`}>
              {aba === "geral" && (
                <VisaoGeral
                  ano={ano}
                  t={semParte}
                  selecao={t}
                  recorte={recorteSemParte}
                  nVereadores={vereadores.length}
                  saude={cotaTotal > 0 && !ativos.length ? { pct: saudeTotal / cotaTotal, minimo: meta.saudeMinPct } : null}
                  parte={f.parte}
                  aoParte={(p) => mudar("parte", p)}
                  agrupamento={agrupamento}
                  aoAgrupamento={setAgrupamento}
                  grupos={grupos}
                  selecionado={selecionadoGrupo}
                  aoEscolher={escolherGrupo}
                  curva={curva}
                  lancamentos={lancamentos}
                  mesAtual={hojeMes}
                  aoVerEmendas={() => irPara("emendas")}
                  aoAbrirEmenda={abrirDaVisaoGeral}
                />
              )}
              {aba === "emendas" && (
                <ListaEmendas
                  lista={lista}
                  limite={limite}
                  aoMais={() => setLimite((x) => x + POR_PAGINA)}
                  ordem={ordem}
                  aoOrdem={(o) => {
                    setOrdem(o);
                    url({ ordem: o === "valor_desc" ? undefined : o });
                  }}
                  aberta={aberta}
                  aoAbrir={(n) => abrir(aberta === n && largo ? null : n)}
                  aoLimpar={limpar}
                  aoBaixar={baixarLista}
                  aoCopiarLink={copiarLink}
                  busca={campoBusca}
                />
              )}
              {aba === "quem" && (
                <VereadoresSecretarias
                  linhasSemVereador={semVereador}
                  linhasSemSecretaria={semSecretaria}
                  filtradas={filtradas}
                  vereador={f.vereador}
                  secretaria={f.secretaria}
                  aoVereador={(v) => mudar("vereador", v)}
                  aoSecretaria={(v) => mudar("secretaria", v)}
                  aoVerEmendas={() => irPara("emendas")}
                  ladoCelular={ladoCelular}
                  aoLadoCelular={setLadoCelular}
                />
              )}
            </div>
          </div>
        </main>

        {/* ——— Detalhe ao lado (telas largas) ——— */}
        {detalheAoLado && emendaAberta && (
          <aside className="pt-detalhe" aria-label={`Emenda nº ${emendaAberta.numero}`}>
            <div className="pt-detalhe-cab">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">{navDetalhe}</div>
                <button type="button" className="pt-icone" onClick={() => abrir(null)} aria-label="Fechar detalhe">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
              <p className="flex items-center gap-2 text-[0.75rem] font-medium text-[var(--p-tinta-3)]">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(--t-${emendaAberta.tipo})` }} />
                Emenda nº {emendaAberta.numero}/{emendaAberta.ano} · {TIPOS_EXECUCAO[emendaAberta.tipo].nome}
              </p>
              <h2 className="mt-1">{objetoResumido(emendaAberta.objeto, 160)}</h2>
              <AcoesDetalhe aoCompartilhar={compartilhar} aoAcompanhar={acompanhar} />
            </div>
            {abasDetalhe}
            <div className="pt-detalhe-corpo">
              <DetalheEmenda l={emendaAberta} aba={abaDetalhe} dataLoa={meta.dataLoa} />
            </div>
          </aside>
        )}
      </div>

      {/* ——— Celular: abas e filtros na mesma barra (nada flutua por cima do conteúdo) ——— */}
      <nav className="pt-barra-baixo" aria-label="Seções do portal">
        {ABAS.map((a) => (
          <button key={a.chave} type="button" aria-current={aba === a.chave ? "page" : undefined} aria-label={a.nome} onClick={() => irPara(a.chave)}>
            {a.curto}
          </button>
        ))}
        <button type="button" className="filtros" onClick={() => setFiltrosAbertos(true)} aria-expanded={filtrosAbertos}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filtrar{ativos.length ? ` (${ativos.length})` : ""}
        </button>
      </nav>
      {filtrosAbertos && <div className="portal-veu pt-so-celular" style={{ zIndex: 74 }} onClick={() => setFiltrosAbertos(false)} aria-hidden />}

      {/* ——— Detalhe numa folha (telas estreitas) ——— */}
      <Folha
        aberta={!largo && !!emendaAberta}
        aoFechar={() => abrir(null)}
        rotulo={emendaAberta ? `Emenda nº ${emendaAberta.numero}` : "Emenda"}
        subtitulo={
          emendaAberta && (
            <span className="flex flex-wrap items-center gap-2 text-[0.75rem] font-medium text-[var(--p-tinta-3)]">
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: `var(--t-${emendaAberta.tipo})` }} />
              Emenda nº {emendaAberta.numero}/{emendaAberta.ano} · {TIPOS_EXECUCAO[emendaAberta.tipo].nome}
            </span>
          )
        }
        titulo={emendaAberta?.objeto ?? ""}
      >
        {emendaAberta && (
          <>
            {navDetalhe}
            <AcoesDetalhe aoCompartilhar={compartilhar} aoAcompanhar={acompanhar} />
            <div className="-mx-6 mb-4 mt-3">{abasDetalhe}</div>
            <DetalheEmenda l={emendaAberta} aba={abaDetalhe} dataLoa={meta.dataLoa} />
          </>
        )}
      </Folha>

      <Folha aberta={guia} aoFechar={() => setGuia(false)} rotulo="Guia de uso" titulo="Guia de uso do portal" subtitulo={<span className="portal-rotulo">Ajuda</span>}>
        <GuiaPortal aoIniciarTour={iniciarTour} />
      </Folha>

      <Folha aberta={!!boletim} aoFechar={() => setBoletim(null)} rotulo="Receber novidades por e-mail" titulo="Receber novidades">
        {boletim && <CadastroBoletim vereadores={vereadores} secretarias={secretarias} numeros={linhas.map((l) => l.numero)} ano={ano} inicial={boletim} previa={previa} />}
      </Folha>

      <Folha aberta={mais} aoFechar={() => setMais(false)} rotulo="Mais opções" titulo="Mais opções">
        <div className="pt-mais">
          <section>
            <h3>Tamanho da letra</h3>
            <TamanhoDaLetra />
          </section>
          <section>
            <h3>Claro ou escuro</h3>
            <div className="pt-tema">
              <AlternarTema />
            </div>
          </section>
          <button type="button" className="pt-botao sec" onClick={() => (setMais(false), setGuia(true))}>
            <CircleHelp className="h-4 w-4" aria-hidden /> Guia de uso
          </button>
          <button type="button" className="pt-botao sec" onClick={() => (setMais(false), setInfo(true))}>
            <Download className="h-4 w-4" aria-hidden /> Dados abertos e informações
          </button>
        </div>
      </Folha>

      <Folha aberta={info} aoFechar={() => setInfo(false)} rotulo="Dados abertos e informações" titulo="Dados abertos e informações" subtitulo={<span className="portal-rotulo">Exercício {ano}</span>}>
        <div className="flex flex-col gap-6 text-[0.875rem] leading-relaxed text-[var(--p-tinta-2)]">
          <section>
            <h3 className="mb-2 text-[1rem] font-semibold text-[var(--p-tinta)]">Baixar os dados</h3>
            <p className="mb-3">Todas as emendas de {ano}, com os mesmos campos desta página. Para baixar só uma parte, filtre e use “Baixar” na aba Emendas.</p>
            {textoDados}
          </section>
          <section>
            <h3 className="mb-2 text-[1rem] font-semibold text-[var(--p-tinta)]">Sobre estas informações</h3>
            <p>
              Divulgação dos elementos do art. 7º da Instrução Normativa TCE-MG nº 05/2025 e do art. 2º, § 1º, da Recomendação MPC-MG nº 01/2025, com base na Lei de Acesso à Informação (Lei 12.527/2011) e na Lei de
              Responsabilidade Fiscal (art. 48-A).
            </p>
            <p className="mt-2">
              Dados lidos diretamente do sistema de gestão das emendas e atualizados automaticamente (última leitura em {dataHora(geradoAgora)}).
              {meta.publicadoEm && ` Publicado em ${dataBr(meta.publicadoEm.slice(0, 10))}.`}
            </p>
          </section>
          <section>
            <h3 className="mb-2 text-[1rem] font-semibold text-[var(--p-tinta)]">Privacidade e dúvidas</h3>
            <p>CPF, endereço e outros dados pessoais não são divulgados (Lei 13.709/2018). Gestores aparecem pelo nome, no exercício da função, como exige a norma.</p>
            <p className="mt-2">Pedidos de informação: e-SIC ou Ouvidoria da Prefeitura (Lei 12.527/2011).</p>
            <button type="button" onClick={iniciarTour} className="mt-3 inline-flex items-center gap-1.5 font-semibold text-[var(--p-acento-texto)] hover:underline">
              <PlayCircle className="h-4 w-4" aria-hidden /> Fazer o tour guiado
            </button>
          </section>
        </div>
      </Folha>

      {emendaAberta && aba === "emendas" ? <FichaImpressa l={emendaAberta} dataLoa={meta.dataLoa} geradoEm={geradoAgora} /> : <ListaImpressa lista={lista} ano={ano} recorte={recorte} geradoEm={geradoAgora} />}

      {aviso && (
        <div role="status" className="portal-aviso">
          {aviso}
        </div>
      )}
    </div>
  );
}

function Seletor({ id, rotulo, valor, opcoes, aoMudar }: { id: string; rotulo: string; valor: string; opcoes: [string, string][]; aoMudar: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="pt-rotulo">
        {rotulo}
      </label>
      <select id={id} value={valor} onChange={(e) => aoMudar(e.target.value)} className="portal-campo" data-ativo={valor ? "1" : "0"}>
        {opcoes.map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </div>
  );
}
