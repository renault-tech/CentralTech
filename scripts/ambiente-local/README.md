# Plataforma inteira numa máquina, sem tocar na produção

Serve para usar todas as telas com qualquer perfil, inclusive gravar, e para provar que as migrations criam o banco do zero (instalação em outra prefeitura).

1. **Postgres 16** vazio na porta 5544, banco `central`, sem senha local (`initdb` + `pg_ctl -o "-p 5544 -c listen_addresses=127.0.0.1"`).
2. `psql -h 127.0.0.1 -p 5544 -U postgres central -f stubs.sql` cria o que o Supabase já traz pronto (`auth`, `storage`, `cron`, papéis) e o mínimo dos outros aplicativos (`public.usuarios`, `requerimentos`).
3. Todas as `supabase/migrations/*.sql`, em ordem de nome. Precisam passar sem erro.
4. Pessoas fictícias em `auth.users`, `hub.usuarios`, `hub.acessos_modulo` e no cadastro de cada módulo (uma por perfil: administrador, gestor, secretaria, consulta).
5. **PostgREST** (`postgrest pgrst.conf`, porta 3901) e `node porta.js` (porta 3900), que imita o Supabase: login com qualquer senha para as pessoas fictícias e repasse das leituras.
6. `.env.local` com `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3900` e as duas chaves impressas por `node porta.js chaves`. Depois, `npm run dev`.

A chave em `pgrst.conf` e `porta.js` só existe neste ambiente. Dados reais nunca entram no repositório. Sem Google Drive e sem avisos ao vivo aqui.

## Antes de publicar

Compile também numa pasta limpa, com as dependências instaladas do zero (`npm install` e `npm run build` numa cópia do repositório). É o que a
Vercel faz: uma cópia que reaproveita `node_modules` antigos pode compilar aqui e falhar lá.
