-- Todo movimento fica no histórico da emenda: envio, aprovação e devolução de documentos, vínculos, fases, justificativas e propostas.
create or replace trigger auditoria after insert or update or delete on emendas.documentos_enviados for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.documentos_drive for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.emenda_fases for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.pendencias_justificadas for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.impedimento_diligencias for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.propostas for each row execute function emendas.registrar_auditoria();

-- Histórico retroativo dos envios já existentes (envio e decisão), com data e autor originais.
insert into emendas.auditoria (tabela, registro_id, acao, usuario_id, em, antes, depois)
select 'documentos_enviados', d.id, 'INSERT', d.enviado_por, d.enviado_em, null, to_jsonb(d)
from emendas.documentos_enviados d
where not exists (select 1 from emendas.auditoria a where a.tabela = 'documentos_enviados' and a.registro_id = d.id);
insert into emendas.auditoria (tabela, registro_id, acao, usuario_id, em, antes, depois)
select 'documentos_enviados', d.id, 'UPDATE', d.decidido_por, d.decidido_em, to_jsonb(d) || '{"status":"aguardando","motivo":null}'::jsonb, to_jsonb(d)
from emendas.documentos_enviados d
where d.status <> 'aguardando' and d.decidido_em is not null
  and not exists (select 1 from emendas.auditoria a where a.tabela = 'documentos_enviados' and a.registro_id = d.id and a.acao = 'UPDATE');
