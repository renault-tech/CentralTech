-- Quando um documento enviado é decidido (aprovado ou devolvido) por alguém, ou o envio é apagado, o aviso "Documento enviado para
-- análise" deixa de fazer sentido para os OUTROS gestores: some do sino de todos. O aviso de resultado ao autor (documento_decidido)
-- não é tocado.
create or replace function emendas.limpar_avisos_documento_enviado()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  delete from hub.notificacoes
   where app = 'emendas' and tipo = 'documento_enviado' and chave_unica = 'doc:' || (case when tg_op = 'DELETE' then old.id else new.id end);
  return null;
exception when others then
  raise warning '[emendas.limpar_avisos_documento_enviado] %', sqlerrm;
  return null;
end;
$function$;

revoke execute on function emendas.limpar_avisos_documento_enviado() from public, anon, authenticated;

create or replace trigger limpar_avisos_documento_decidido
  after update of status on emendas.documentos_enviados
  for each row when (old.status = 'aguardando' and new.status <> 'aguardando')
  execute function emendas.limpar_avisos_documento_enviado();

create or replace trigger limpar_avisos_documento_apagado
  after delete on emendas.documentos_enviados
  for each row execute function emendas.limpar_avisos_documento_enviado();

-- Limpeza única: avisos de envio que já não estão aguardando (decididos antes deste gatilho ou apagados).
delete from hub.notificacoes n
 where n.app = 'emendas' and n.tipo = 'documento_enviado'
   and not exists (select 1 from emendas.documentos_enviados e where 'doc:' || e.id = n.chave_unica and e.status = 'aguardando');
