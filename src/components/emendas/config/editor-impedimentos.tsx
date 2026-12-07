"use client";

import * as React from "react";

import { BOTAO_PRIMARIO, CAMPO } from "@/components/emendas/detalhe-emenda";
import { salvarConfigImpedimentos } from "@/lib/emendas/actions-impedimentos";
import type { ConfigImpedimentos } from "@/lib/emendas/impedimentos";
import { AvisoOk } from "@/components/ui/toaster";

const texto = (v: number | null) => (v == null ? "" : String(v));
const numero = (t: string) => (t.trim() === "" ? null : Number(t));

/** Prazos de regularização por tipo de impedimento, prazo do vereador e dados do ofício (setor e cargo que assina). */
export function EditorImpedimentos({ inicial }: { inicial: ConfigImpedimentos }) {
  const [tecnico, setTecnico] = React.useState(texto(inicial.prazoTecnico));
  const [legal, setLegal] = React.useState(texto(inicial.prazoLegal));
  const [recusa, setRecusa] = React.useState(texto(inicial.prazoRecusa));
  const [vereador, setVereador] = React.useState(String(inicial.prazoRespostaVereador));
  const [setor, setSetor] = React.useState(inicial.setorNome);
  const [cargo, setCargo] = React.useState(inicial.cargoSignatario);
  const [fundamento, setFundamento] = React.useState(inicial.fundamento ?? "");
  const [erro, setErro] = React.useState<string | null>(null);
  const [ok, setOk] = React.useState(false);
  const [salvando, setSalvando] = React.useState(false);

  async function gravar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setOk(false);
    const r = await salvarConfigImpedimentos({
      prazoTecnico: numero(tecnico),
      prazoLegal: numero(legal),
      prazoRecusa: numero(recusa),
      prazoRespostaVereador: Number(vereador),
      setorNome: setor,
      cargoSignatario: cargo,
      fundamento: fundamento.trim() || null,
    });
    setSalvando(false);
    if (r.sucesso) setOk(true);
    else setErro(r.erro);
  }

  const campoDias = (rotulo: string, valor: string, mudar: (v: string) => void, dica: string) => (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {rotulo}
      <input type="number" min={1} max={365} inputMode="numeric" className={`${CAMPO} max-w-36`} value={valor} onChange={(e) => mudar(e.target.value)} placeholder="sem prazo" />
      <span className="font-normal text-slate-500">{dica}</span>
    </label>
  );

  return (
    <form onSubmit={gravar} className="flex max-w-2xl flex-col gap-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div>
        <h2 className="text-[0.9375rem] font-semibold text-cataguases-marinho">Impedimentos e ofício ao vereador</h2>
        <p className="mt-1 text-xs text-slate-600">
          Todo impedimento passa primeiro por uma fase de regularização (tentativa de sanar). Se não for regularizado, o gestor emite o ofício ao vereador.
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold text-cataguases-marinho">Prazo de regularização (dias)</legend>
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
          {campoDias("Impedimento técnico", tecnico, setTecnico, "Em branco: vai direto ao ofício.")}
          {campoDias("Impedimento legal", legal, setLegal, "Em branco: vai direto ao ofício.")}
          {campoDias("Recusa da entidade", recusa, setRecusa, "Em branco (padrão): a recusa vai direto ao ofício.")}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold text-cataguases-marinho">Prazo do vereador (dias)</legend>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Para se manifestar ou remanejar, contado da emissão do ofício
          <input type="number" min={1} max={365} required inputMode="numeric" className={`${CAMPO} max-w-36`} value={vereador} onChange={(e) => setVereador(e.target.value)} />
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold text-cataguases-marinho">Ofício</legend>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Setor que emite
          <input className={CAMPO} required maxLength={120} value={setor} onChange={(e) => setSetor(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Cargo de quem assina (sai só o cargo, sem o nome)
          <input className={CAMPO} required maxLength={160} value={cargo} onChange={(e) => setCargo(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Fundamento legal (opcional, sai no ofício)
          <textarea rows={3} maxLength={1500} className={CAMPO} value={fundamento} onChange={(e) => setFundamento(e.target.value)} placeholder="Ex.: artigo da Lei Orgânica do Município e da LDO que tratam dos impedimentos das emendas impositivas. Confirme o texto com o Jurídico." />
        </label>
      </fieldset>

      {erro && <p className="text-xs text-red-700" role="alert">{erro}</p>}
      {ok && <AvisoOk>Configuração salva.</AvisoOk>}
      <div>
        <button type="submit" className={BOTAO_PRIMARIO} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}
