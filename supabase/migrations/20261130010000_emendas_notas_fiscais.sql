-- Dados conferidos de cada nota fiscal ligada à emenda (execução direta). O atesto lê daqui.
-- 1 linha por documento do tipo nota_fiscal; o arquivo continua no Drive.
create table if not exists emendas.notas_fiscais (
  id uuid primary key references emendas.documentos_drive(id) on delete cascade,
  emenda_id uuid not null references emendas.emendas(id) on delete cascade,
  numero text not null check (length(numero) between 1 and 40),
  emissao date not null,
  valor numeric(14,2) not null check (valor > 0),
  fornecedor text not null check (length(fornecedor) between 1 and 200),
  cnpj text check (cnpj is null or length(cnpj) <= 20),
  conferida_por uuid default auth.uid(),
  conferida_em timestamptz not null default now()
);
create index if not exists notas_fiscais_emenda_idx on emendas.notas_fiscais(emenda_id);
alter table emendas.notas_fiscais enable row level security;
create policy le_notas_fiscais on emendas.notas_fiscais for select to authenticated using (emendas.pode_ver_emenda(emenda_id));
create policy gestor_insere_notas_fiscais on emendas.notas_fiscais for insert to authenticated with check (emendas.eh_gestor());
create policy gestor_edita_notas_fiscais on emendas.notas_fiscais for update to authenticated using (emendas.eh_gestor()) with check (emendas.eh_gestor());
create policy gestor_apaga_notas_fiscais on emendas.notas_fiscais for delete to authenticated using (emendas.eh_gestor());
grant select, insert, update, delete on emendas.notas_fiscais to authenticated;
grant select, insert, update, delete, truncate, references, trigger on emendas.notas_fiscais to service_role;
create trigger auditoria after insert or update or delete on emendas.notas_fiscais for each row execute function emendas.registrar_auditoria();
