-- Desempenho das regras de acesso (RLS) de Emendas, Frotas, Imóveis e Central.
-- As funções de permissão (eh_gestor, eh_admin_hub, meu_perfil, pode_gerir_feedback)
-- eram chamadas UMA VEZ POR LINHA nas políticas; envolvidas em (select …) viram
-- InitPlan (uma vez por consulta). pode_ver_emenda(x) por linha virou
-- x = any(emendas_visiveis()), lista calculada uma vez por consulta, com a mesma regra
-- de pode_ver_secretaria. Mesma semântica, sem nenhuma política nova.

create or replace function emendas.emendas_visiveis()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with eu as (select emendas.meu_perfil() as perfil, (select auth.uid()) as uid)
  select coalesce(array_agg(e.id), '{}'::uuid[])
  from emendas.emendas e
  left join emendas.unidades_orcamentarias u on u.id = e.unidade_id
  cross join eu
  where case
    when eu.perfil in ('admin', 'gestor') then true
    else exists (
      select 1 from emendas.permissoes p
      where p.usuario_id = eu.uid and p.secretaria_id = u.secretaria_id and p.pode_ver
    )
  end
$$;

revoke all on function emendas.emendas_visiveis() from public, anon;
grant execute on function emendas.emendas_visiveis() to authenticated, service_role;

do $$
declare
  r record;
  q text;
  w text;
  q2 text;
  w2 text;
  padrao constant text := '(?<!SELECT )\m(emendas|frotas|imoveis|hub)\.(eh_gestor|eh_admin_hub|meu_perfil|pode_gerir_feedback)\(\)';
begin
  for r in
    select n.nspname, c.relname, pol.polname,
           pg_get_expr(pol.polqual, pol.polrelid) as q,
           pg_get_expr(pol.polwithcheck, pol.polrelid) as w
    from pg_policy pol
    join pg_class c on c.oid = pol.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('emendas', 'frotas', 'imoveis', 'hub')
  loop
    q := r.q; w := r.w;
    q2 := regexp_replace(coalesce(q, ''), padrao, '(SELECT \1.\2())', 'g');
    q2 := regexp_replace(q2, 'emendas\.pode_ver_emenda\(([a-z_.]+)\)', '(\1 = ANY ((SELECT emendas.emendas_visiveis())::uuid[]))', 'g');
    w2 := regexp_replace(coalesce(w, ''), padrao, '(SELECT \1.\2())', 'g');
    if r.nspname = 'emendas' and r.relname = 'emendas' and r.polname = 'le_emendas' then
      q2 := '(id = ANY ((SELECT emendas.emendas_visiveis())::uuid[]))';
    end if;
    if q is not null and q2 <> q then
      execute format('alter policy %I on %I.%I using (%s)', r.polname, r.nspname, r.relname, q2);
    end if;
    if w is not null and w2 <> w then
      execute format('alter policy %I on %I.%I with check (%s)', r.polname, r.nspname, r.relname, w2);
    end if;
  end loop;
end $$;
