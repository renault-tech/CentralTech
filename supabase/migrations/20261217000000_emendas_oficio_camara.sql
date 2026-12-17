-- Ofício final do impedimento (modelo padrão à Câmara, com ciência do vereador) e protocolo da Câmara.
-- Só acrescenta colunas; o ofício já emitido segue valendo (os campos novos ficam vazios).
alter table emendas.impedimentos
  add column if not exists oficio_fundamento text check (oficio_fundamento is null or char_length(oficio_fundamento) <= 3000),
  add column if not exists oficio_enquadramento text check (oficio_enquadramento is null or char_length(oficio_enquadramento) <= 600),
  add column if not exists oficio_vereadora boolean not null default false,
  add column if not exists protocolo_camara text check (protocolo_camara is null or char_length(protocolo_camara) <= 60),
  add column if not exists protocolo_camara_em date;
