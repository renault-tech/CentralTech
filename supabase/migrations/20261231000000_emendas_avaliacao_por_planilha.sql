-- Emendas, preparação do exercício: a devolutiva e a avaliação das áreas pertencem à planilha da Câmara com que foram feitas.
--
-- Antes elas se ligavam só ao ano (e ao número da emenda). Trocar a planilha da Câmara deixava as antigas valendo: valores da devolutiva
-- anterior e impedimentos já superados podiam entrar no cadastro. Agora, trocou a planilha, elas deixam de valer sozinhas e ficam no histórico.

alter table emendas.remessas add column if not exists camara_id uuid references emendas.remessas (id) on delete restrict;
comment on column emendas.remessas.camara_id is 'Só na devolutiva: a planilha da Câmara com que ela foi comparada. A devolutiva só vale enquanto essa planilha for a vigente.';
create index if not exists remessas_camara_idx on emendas.remessas (camara_id) where camara_id is not null;

alter table emendas.avaliacoes add column if not exists remessa_id uuid references emendas.remessas (id) on delete restrict;
comment on column emendas.avaliacoes.remessa_id is 'A planilha da Câmara que a área avaliou. A avaliação só vale enquanto essa planilha for a vigente.';

-- O que já existia vai para a planilha que estava em uso quando foi enviado ou avaliado (a última recebida até aquele momento).
update emendas.remessas d set camara_id = coalesce(
  (select c.id from emendas.remessas c where c.ano = d.ano and c.origem = 'camara' and c.criado_em <= d.criado_em order by c.criado_em desc limit 1),
  (select c.id from emendas.remessas c where c.ano = d.ano and c.origem = 'camara' order by c.criado_em limit 1))
where d.origem = 'devolutiva' and d.camara_id is null;

alter table emendas.avaliacoes disable trigger validar_avaliacao;
update emendas.avaliacoes a set remessa_id = coalesce(
  (select c.id from emendas.remessas c where c.ano = a.ano and c.origem = 'camara' and c.criado_em <= a.avaliado_em order by c.criado_em desc limit 1),
  (select c.id from emendas.remessas c where c.ano = a.ano and c.origem = 'camara' order by c.criado_em limit 1))
where a.remessa_id is null;
alter table emendas.avaliacoes enable trigger validar_avaliacao;

alter table emendas.avaliacoes alter column remessa_id set not null;
alter table emendas.avaliacoes drop constraint if exists avaliacao_unica, add constraint avaliacao_unica unique (remessa_id, numero, area);

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'emendas.remessas'::regclass and conname = 'remessa_devolutiva_tem_camara') then
    alter table emendas.remessas add constraint remessa_devolutiva_tem_camara check ((origem = 'devolutiva') = (camara_id is not null));
  end if;
end $$;

-- A avaliação só entra na planilha vigente da Câmara: quem avaliou numa tela aberta antes da troca recebe o aviso, em vez de gravar sobre
-- uma emenda que pode ter mudado. A secretaria, além disso, só avalia a emenda que está nessa planilha COMO SENDO DELA.
create or replace function emendas.validar_avaliacao() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if not exists (select 1 from emendas.remessas r where r.id = new.remessa_id and r.ano = new.ano and r.origem = 'camara' and r.situacao = 'vigente') then
    raise exception 'A planilha da Câmara foi trocada. Atualize a página e avalie a emenda na planilha nova.';
  end if;
  if not exists (
    select 1 from emendas.remessa_linhas l
    where l.remessa_id = new.remessa_id and l.numero = new.numero
      and (new.area <> 'secretarias' or l.secretaria_id is not distinct from new.secretaria_id)
  ) then
    raise exception 'A emenda % não está na planilha vigente de % para esta secretaria.', new.numero, new.ano;
  end if;
  new.avaliado_em := now();
  return new;
end $f$;
revoke all on function emendas.validar_avaliacao() from public, anon, authenticated;

-- Exercício em execução é intocável pela preparação: a planilha da Câmara enviada com o ano errado escolhido criaria emendas, abriria
-- impedimentos e mudaria a cota do ano em curso. Havendo empenho ou pagamento no ano, nenhuma planilha entra, nem pela API.
create or replace function emendas.bloquear_preparacao_em_execucao() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if exists (select 1 from emendas.movimentos_financeiros m join emendas.emendas e on e.id = m.emenda_id where e.ano = new.ano) then
    raise exception 'O exercício % já está em execução e não recebe planilha. Confira o ano escolhido no alto da tela.', new.ano;
  end if;
  return new;
end $f$;
revoke all on function emendas.bloquear_preparacao_em_execucao() from public, anon, authenticated;
create or replace trigger bloquear_preparacao_em_execucao before insert or update of ano on emendas.remessas
  for each row execute function emendas.bloquear_preparacao_em_execucao();
