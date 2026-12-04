-- RCL do ano corrente ao envio da emenda (base do limite de restos a pagar).
-- `rcl` continua sendo a RCL do ano anterior ao envio (base do teto das emendas / valor a aprovar).
alter table emendas.exercicios add column if not exists rcl_restos numeric(16,2) check (rcl_restos is null or rcl_restos > 0);
