-- Aviso "documento enviado para análise" só para o que de fato espera análise (status 'aguardando').
-- Envios ligados na hora (gestor/admin) nasciam como 'aprovado' e mesmo assim avisavam: o sino e as Aprovações
-- ficavam com avisos "não lidos" de coisas já resolvidas.
CREATE OR REPLACE FUNCTION emendas.notificar_documento_enviado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_e emendas.emendas;
  v_quem text;
  v_dest uuid[];
begin
  if new.status is distinct from 'aguardando' then
    return null;
  end if;
  if new.pasta = 'internos' and exists (select 1 from emendas.usuarios u where u.id = new.enviado_por and u.perfil = 'gestor') then
    return null;
  end if;
  select * into v_e from emendas.emendas where id = new.emenda_id;
  select nome into v_quem from hub.usuarios where id = new.enviado_por;
  select coalesce(array_agg(distinct x), array[]::uuid[]) into v_dest from (
    select u.id as x from emendas.usuarios u join hub.usuarios h on h.id = u.id where u.ativo and h.ativo and u.perfil = 'gestor'
    union
    select h.id from hub.usuarios h where h.ativo and h.admin_hub
  ) d;
  perform hub.notificar(v_dest, 'emendas', 'documento_enviado', 'Documento enviado para análise: emenda nº ' || v_e.numero,
                        new.nome || coalesce(' · por ' || v_quem, ''), '/emendas/aprovacoes', v_e.id, new.enviado_por, 'doc:' || new.id);
  return null;
exception when others then
  raise warning '[emendas.notificar_documento_enviado] %', sqlerrm;
  return null;
end;
$function$;

-- Avisos antigos de envios que não estão mais aguardando: marcados como lidos (ficam no histórico).
update hub.notificacoes n set lida_em = now()
 where n.app = 'emendas' and n.tipo = 'documento_enviado' and n.lida_em is null
   and not exists (select 1 from emendas.documentos_enviados d where n.chave_unica = 'doc:' || d.id and d.status = 'aguardando');
