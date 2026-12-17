-- Tratamento do vereador no ofício à Câmara (Vereador / Vereadora): cadastrado, nunca deduzido na hora.
alter table emendas.vereadores
  add column if not exists tratamento text not null default 'vereador' check (tratamento in ('vereador', 'vereadora'));
update emendas.vereadores set tratamento = 'vereadora' where nome in ('Ana Cristina Dos Santos Romão', 'Giovana Aparecida Costa');
