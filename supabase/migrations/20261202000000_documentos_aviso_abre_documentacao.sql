-- O aviso de documento aprovado/devolvido leva direto à aba Documentação da emenda (e não ao resumo).
create or replace function emendas.notificar_documento_decidido()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_e emendas.emendas;
begin
  if old.status <> 'aguardando' or new.status = 'aguardando' then
    return null;
  end if;
  select * into v_e from emendas.emendas where id = new.emenda_id;
  perform hub.notificar(array[new.enviado_por], 'emendas', 'documento_decidido',
                        case new.status when 'aprovado' then 'Documento aprovado: emenda nº ' else 'Documento devolvido: emenda nº ' end || v_e.numero,
                        new.nome || coalesce(' · ' || new.motivo, ''), '/emendas/' || v_e.id || '?aba=documentacao', v_e.id, new.decidido_por, 'doc-decisao:' || new.id);
  return null;
exception when others then
  raise warning '[emendas.notificar_documento_decidido] %', sqlerrm;
  return null;
end;
$function$;
