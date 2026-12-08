-- Atesto (execução direta): registra que o atesto foi GERADO. Só depois disso o botão de anexar o atesto assinado aparece;
-- "Desfazer" zera a data e volta ao botão de gerar. Só acrescenta uma coluna.
alter table emendas.execucao add column if not exists atesto_gerado_em timestamptz;
comment on column emendas.execucao.atesto_gerado_em is 'Quando o atesto de cumprimento foi gerado (PDF para assinatura); nulo = ainda não gerado ou desfeito.';
