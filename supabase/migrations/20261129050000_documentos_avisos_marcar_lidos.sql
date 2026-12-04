-- Ajuste do gatilho de 20261129040000 (decisão do dono): quando um documento enviado é decidido por alguém (ou o envio é apagado), os
-- avisos "Documento enviado para análise" dos outros gestores NÃO são apagados: ficam marcados como lidos, como histórico.
create or replace function emendas.limpar_avisos_documento_enviado()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  update hub.notificacoes
     set lida_em = now()
   where app = 'emendas' and tipo = 'documento_enviado' and lida_em is null
     and chave_unica = 'doc:' || (case when tg_op = 'DELETE' then old.id else new.id end);
  return null;
exception when others then
  raise warning '[emendas.limpar_avisos_documento_enviado] %', sqlerrm;
  return null;
end;
$function$;
