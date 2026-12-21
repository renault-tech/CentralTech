-- A mensagem principal da própria nota vira checklist do autor: ele não nasce com ciência e marca/desmarca quando quiser.
-- (1) a pessoa pode apagar a PRÓPRIA ciência; (2) o complemento não cria mais a ciência de quem o escreveu;
-- (3) as ciências que o autor ganhou sozinho nas notas ainda abertas saem (a que ele der à mão depois fica).
create policy apaga_ciencias on emendas.anotacao_ciencias for delete to authenticated using (usuario_id = (select auth.uid()));
grant delete on emendas.anotacao_ciencias to authenticated;

create or replace function emendas.anotacao_complemento_apos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  return null;
end $$;

delete from emendas.anotacao_ciencias c
using emendas.anotacoes a
where a.id = c.anotacao_id and a.autor_id = c.usuario_id and a.concluida_em is null;
