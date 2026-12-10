# Handoff — Central Cataguases (atualizado em 10/12/2026)

Leia isto e o `CLAUDE.md` (raiz) antes de qualquer alteração. O `CLAUDE.md` é o histórico completo de decisões; este arquivo é o
ponto de partida: onde estamos, como trabalhar e o que falta.

## 1. Onde fica cada coisa

| Item | Valor |
|---|---|
| Repositório principal | `renault-tech/CentralTech` (Hub + módulos internos Emendas, Frotas, Imóveis) |
| Outros repositórios | `App-Compras` (Compras/Licitações/Contratos), `app-requerimentos-camara`, `app-numera--o-de-docs` |
| Branch de trabalho | `claude/busy-ptolemy-obzo91` — o dono autorizou mesclar na `main` a cada entrega (`git push origin HEAD:<branch>` e `git push origin HEAD:main`) |
| Produção | https://centraltech-liard.vercel.app (Vercel, projeto `centraltech`, time "Renault's projects"; deploy automático da `main`) |
| Banco | Supabase `nfijlzndlioefayctbsh` (schemas `hub`, `public` = Compras, `requerimentos`, `emendas`, `frotas`, `imoveis`). Numera é outro projeto: `uxdjhdnsnditivvjktzf` |
| Documentos | Google Drive da conta institucional, pastas `Emendas/{Publicada, Originais (privada), Internos, Habilitação (interna)}` |
| Commits | terminam com as linhas de atribuição pedidas pelo ambiente (Co-Authored-By e Claude-Session); nada de nome de modelo em código ou docs |

## 2. Como trabalhar (regras do dono, valem sempre)

- Responder em português do Brasil, direto, sem jargão. Ser cuidadoso: revisar antes de afirmar; dizer o que NÃO foi testado.
- Plataforma em uso real: mudanças de banco são aditivas, testadas em transação desfeita (`do $$ … raise exception 'RESULTADO: …' $$`) antes de aplicar.
  O conector do Supabase trava/pede confirmação em `delete`/`drop` e em blocos grandes: aplicar migrations em partes.
- **Toda alteração é auditada** (ver §3). Correção de dados por SQL: antes do comando, `select set_config('app.motivo', '<por quê>', false);`
  (e, se for em nome de alguém, `set_config('app.usuario_id', '<uuid>', false)`).
- Verificação antes de publicar: `npx tsc --noEmit`, `npx eslint <arquivos>`, `npx vitest run`, `npm run build`.
  `next build`/`next dev` às vezes reescrevem `CLAUDE.md` e criam `AGENTS.md`: não commitar isso.
- Toda mudança visível ganha entrada em `src/lib/novidades.ts` e uma seção curta no `CLAUDE.md`.
- Conferência visual: Playwright do ambiente (`require('playwright')`). Sem acesso ao Supabase pelo app local; para ver telas, montar uma rota
  temporária sob `/privacidade/zz-teste` (rota pública) com dados simulados, `next start` com variáveis falsas
  (`NEXT_PUBLIC_SUPABASE_URL=https://exemplo.supabase.co`, chaves com ≥ 20 caracteres) e REMOVER a rota antes do commit.
- Conta de teste em produção (só leitura): `teste.claude@cataguases.teste`. A senha não fica no repositório; o dono gera o link de primeiro
  acesso em Configurações → Usuários e acessos. Nunca usar o login do dono.
- Regras de negócio do Emendas firmadas pelo dono (não reabrir):
  - fechar/encerrar emenda é sempre MANUAL (anexar atesto não fecha nada);
  - o termo assinado é o documento de referência; documento que sana erro nunca muda datas de fases nem a vigência
    (a vigência só muda quando o texto do documento declara a alteração, mostrando a anterior);
  - nº do processo licitatório = nº do processo no IPM (só números, "53; 180"); o cadastro tem prioridade sobre o vínculo com o Compras;
  - despacho saneador não é publicado nem exige data; termo aditivo não substitui o termo;
  - nada de ligar documento por link: tudo entra pelo envio da plataforma; originais com CPF/RG nunca vão ao portal sem tarja.

## 3. Feito nesta sessão (10/12/2026)

1. **Auditoria completa** — migration `20261210000000_auditoria_autor_origem_cobertura.sql` (aplicada): autor + origem + motivo em toda
   alteração, registro imutável, `hub.auditoria` para Central/Compras/Requerimentos, gatilhos nas tabelas que faltavam; o servidor manda o
   autor nas escritas com a chave de serviço (`fetchComAutor` em `src/lib/supabase/admin.ts`). Testado em transação desfeita: tela, servidor,
   SQL com motivo e bloqueio de alteração — os quatro OK.
2. **Tela "Histórico de alterações"**: `/configuracoes/auditoria` (Central, todos os módulos, só admin) e
   `/{emendas,frotas,imoveis}/configuracoes/auditoria` (gestor do módulo). Filtros por módulo, ação, pessoa, origem, tabela, período;
   antes → depois por campo.
3. **Configurações reorganizadas** nos 4 módulos: menu lateral agrupado por seção + índice de cartões compactos, a partir de um mapa único
   (`src/lib/configuracoes/mapa.ts`). A faixa de abas foi removida.
4. **Revisão global de dados** (consultas de coerência em produção): Emendas sem nenhuma inconsistência nos cruzamentos financeiros, de
   etapa, tipo, vigência, documentos duplicados, saldo registrado e impedidas. Corrigido: emenda 171 sem cronograma previsto (recebeu a
   vigência do termo). Achados para decisão estão no §4.
5. **Segurança**: advisor de `search_path` corrigido; `dompurify` atualizado (alerta alto, via jsPDF). Sobram alertas dentro do `exceljs`
   (unzipper/glob/uuid) — a correção exige trocar a versão do exceljs (quebra); o uso é só leitura em memória das planilhas enviadas por
   gestores, sem extração para disco.
6. Antes, no mesmo dia: cadastro não muda vigência por documento saneador; histórico de versões na aba Fases; processo licitatório pelo IPM;
   desfeito o fechamento automático pelo atesto (emendas 21 e 97).
7. **Decisões do dono (10/12)**: data do pagamento não é mais cobrada (localiza-se no IPM pelo empenho); a vigência só muda quando o texto
   do documento declara a alteração (`declaraAlteracaoDeVigencia`, vale para qualquer tipo); emendas 32 e 34 ficam como estão.
8. **Varredura geral da plataforma (10/12, back-end e front-end em produção)**:
   - *Banco (desempenho)*: as regras de acesso de Emendas/Frotas/Imóveis/Central chamavam as funções de permissão uma vez POR LINHA
     (a consulta mais pesada, o histórico da emenda, levava 1,8 s em média). Migration `20261210010000_rls_initplan_…`: funções viram
     `(select …)` e `pode_ver_emenda(x)` virou `x = any(emendas_visiveis())`. Testado em transação com 4 perfis (gestor, consulta,
     secretaria com 1 permissão, sem acesso): **contagens idênticas** em 20 tabelas e bateria de leituras de ~7 s → ~0,5–0,7 s.
     Índice novo em `documentos_drive.substituido_por`. Os 45 índices "nunca usados" ficam (cobrem chaves estrangeiras).
   - *Erros de produção (Vercel, 7 dias)*: "token emitido no futuro" logo após o login (o mais comum) agora tem nova tentativa em todos os
     clientes do banco (`src/lib/supabase/fetch-tolerante.ts`, testado). Erro de tipo de documento e "Usuário não encontrado na Central" já
     estavam resolvidos. **Compras**: botões "Confirmar recebimento/retorno do parecer" e "Recolher devolução" apareciam para quem o banco
     recusa (16 erros) — agora só para quem pode; distribuir fases não manda mais fase já distribuída; teste de grades corrigido.
     **Requerimentos**: número repetido agora diz "Já existe um requerimento com o número X" (14 tentativas sem mensagem clara).
   - *Segurança (Numera)*: 4 funções (reservar, editar, anular reserva e ajustar numeração) aceitavam chamada SEM login em nome de
     qualquer pessoa (modo de compatibilidade do login antigo; último uso em 14/10). Fechado (`revoke` de anon; migration no repo do Numera).
   - *Telas (conta de teste, 26 rotas da Central + 6 do Compras, 1440 e 390 px)*: nenhuma rolagem lateral; nenhum erro de console, exceto
     o Painel de Imóveis, que pré-carregava o link "Exportar" (erro 400 e página ocupada por ~20 s) — corrigido (passa pela prévia).
     Tempo até a página pronta: 0,5–1,7 s na maioria, Painel e lista de Emendas ~3–6 s na primeira carga (cache de 60 s depois).
     Cliques: abrir emenda 0,17 s; abas do detalhe 0,06–0,3 s; filtro pelo gráfico 0,18 s; busca 0,45 s; troca de tela pelo menu ~0,9 s;
     abrir item em Frotas/Imóveis/Compras 0,19–0,26 s.
   - *Ajustes de tela*: Relatórios sem a coluna "Liquidado" (sempre zero) e % com vírgula; menu sem quebra de linha ("Acompanhamento",
     "Ver portal público"); no celular o menu do módulo virou uma linha só (seção atual + "Seções") em vez de quatro.

## 4. Pendências e decisões em aberto (perguntar ao dono)

**Emendas**
- Emenda 151: cronograma previsto (09/11/2026 a 09/11/2027) diferente da vigência do termo 148/2026 (29/09/2026 a 28/09/2027). Qual vale?
- Divergências termo × IPM: emendas 16 (155 × 147), 214 (154 × 146), 118 (033 × 034).
- Vínculos ao Compras a decidir: 12, 14, 122, 141 (ligadas ao 095/2026, planilha diz processo 203) e 39 (ligada ao 122/2026, planilha diz 203).
- Emendas 21 e 97: falta o gestor encerrar manualmente (Financeiro › encerrar) para a pendência de saldo sumir.
- Emendas 93, 126, 162 (Cisum): convênio sem nº de termo e já com pagamento — o Jurídico ainda não disse se o contrato de rateio cobre.
- Uploads pendentes pelo dono: novas versões de planos (35, 37, 38, 50, 157, 213, 151, 165); aditivo/termo novo nos 12 termos que citam
  Sicredi/Sicoob; conta da emenda 153; despachos assinados das emendas 16, 30, 36, 40, 43, 44, 60, 72, 80, 82, 83, 87, 88.
- Checklist do Hospital de Cataguases (usa a lista "ente", 19 itens; OSC tem 24) — decidir com Jurídico/Controle Interno.
- LOM fixa 1,55% da RCL; o cadastro de 2026 usa 2% — decisão da Procuradoria/CGM.

**Outros módulos**
- Requerimentos: **resolvido em 10/12/2026** — número agora é `NNN-AAAA` (001-2026, 001-2027…), recomeça todo ano; os 36 antigos viraram `NNN-2026` e o banco exige o formato nos novos (ver CLAUDE.md do repo `app-requerimentos-camara`).
- Imóveis: os 245 imóveis importados das planilhas continuam com "Cadastro para revisar" (vínculo, contrato, aluguel, duplicidades água × luz).
- Compras: 14 rascunhos de contrato nascidos da homologação aguardando preenchimento; 219 contratos com vencimento original passado
  (a vigência real depende dos aditivos — a tela de Contratos já calcula; não é erro de dado).
- Central: 12 contas ativas que nunca entraram (links de primeiro acesso em Configurações → Usuários e acessos).
- Supabase (painel, só o dono): ligar "Leaked password protection"; Site URL/Redirect URLs (ver CLAUDE.md).

## 5. Próximos passos sugeridos

1. **UI/UX**: Compras e Requerimentos ainda não têm o menu de Configurações novo (outros repositórios, cópia do kit). No celular o
   cabeçalho dos módulos ocupa 3 linhas (marca, exercício, ícones) — dá para juntar exercício e ícones; nos gráficos de Pendências em 390 px
   os nomes do ranking ficam cortados ao lado da pizza (empilhar pizza e lista em tela estreita). Telas de gestor/admin não foram vistas
   em produção (a conta de teste é só consulta). Scripts da varredura: `varredura.js`, `cliques.js`, `compras.js` no scratchpad da sessão
   (não versionados; recriar se preciso).
2. **Auditoria em Compras/Requerimentos**: o histórico já é gravado em `hub.auditoria`; falta uma tela dentro desses apps (hoje só a Central
   mostra). Processos e requerimentos continuam nos `logs` próprios.
3. **Painel de saúde dos dados**: transformar as consultas de coerência do §3.4 numa tela em Configurações › Auditoria (rodar sob demanda).
4. **Leitura automática termo × cadastro**: calibrar `src/lib/emendas/leitor-cadastro.ts` com termos reais (hoje calibrado só com exemplos).
5. Trocar o `exceljs` por versão sem as dependências vulneráveis quando houver uma compatível.
