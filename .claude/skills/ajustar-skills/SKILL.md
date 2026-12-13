---
name: ajustar-skills
description: Aplica ao repositório atual um perfil Renault de estados de skills (on, name-only, user-invocable-only ou off). Use somente quando Daniel chamar /ajustar-skills.
disable-model-invocation: true
argument-hint: "[Renault-Livro|Renault-Apps|Renault-Gestao] [--dry-run]"
---

# Ajustar skills por perfil Renault

Perfil solicitado: `$ARGUMENTS`

## Perfis oficiais

- `Renault-Livro`: livro, escrita, pesquisa editorial, capa como conceito editorial e página de venda apenas quando pedida. Use `profiles/Renault-Livro.json`.
- `Renault-Apps`: aplicativos e sistemas web, incluindo CentralTech e apps novos. Use `profiles/Renault-Apps.json`.
- `Renault-Gestao`: gestão pública, documentos, ofícios, planilhas, PDFs e arquivos. Use `profiles/Renault-Gestao.json`. Aceite também `Renault-Gestão` e normalize para `Renault-Gestao`.

Aliases antigos aceitos apenas para compatibilidade: `livro` = `Renault-Livro`; `centraltech` e `app-novo` = `Renault-Apps`; `gestao` = `Renault-Gestao`. Ao responder, mostre sempre o nome oficial Renault.

Se nenhum perfil for informado, pergunte qual perfil aplicar e pare. Não adivinhe pelo nome do repositório.

## Procedimento obrigatório

1. Leia o JSON do perfil escolhido. Ele contém `skillOverrides` e, quando o perfil já foi revisado para plugins, também `enabledPlugins` e `permissions.deny` (lista de `Skill(nome-exato)`). Perfil sem essas duas chaves aplica só `skillOverrides`.
2. Leia `.claude/settings.json` do repositório, se existir. Preserve todas as outras chaves e configurações.
3. Compare o estado atual com o perfil e mostre um resumo:
   - perfil oficial aplicado;
   - quantas skills ficarão `on` por ausência de override;
   - quantas ficarão `name-only`;
   - quantas ficarão `user-invocable-only`;
   - quantas ficarão `off`;
   - quais nomes do perfil não foram encontrados entre as skills disponíveis;
   - quais skills disponíveis não estão classificadas no perfil;
   - quais skills de plugin/conta podem não obedecer ao override ou exigir nome `plugin:skill`;
   - quantos plugins ficarão desligados por `enabledPlugins` e quantas skills serão bloqueadas por `permissions.deny`, conferindo contra `claude plugin list --json` os IDs `nome@origem` e os nomes `plugin:skill`.
4. Se `$ARGUMENTS` contiver `--dry-run`, pare depois do resumo. Não altere arquivos.
5. Sem `--dry-run`, peça confirmação explícita de Daniel antes de gravar, mostrando o perfil e o arquivo que será alterado.
6. Depois da confirmação, grave em `.claude/settings.json`: substitua `skillOverrides` pelo objeto do perfil; em `enabledPlugins`, faça merge das entradas do perfil (sobrescreve só as mesmas chaves); em `permissions.deny`, faça merge da lista do perfil sem duplicar e sem apagar regras já existentes (não toque em `permissions.allow`, `ask` nem outras chaves de `permissions`). Não apague nem altere `env` (inclui telemetria desligada da Impeccable) nem outras chaves. Se o arquivo não existir, crie-o só com as chaves do perfil.
7. Valide o JSON final. Mostre o diff resumido e informe que pode ser necessário iniciar uma nova sessão para conferir o resultado em `/skills`.

## Três mecanismos (não confundir)

- `skillOverrides` **não afeta skills de plugin** (nem as de conta). Serve para skills do próprio repositório/usuário (ex.: `anthropic-skills:*`, `simplify`, `claude-api`, `webapp-testing`). Entradas para skills de plugin ficam no perfil por documentação/intenção, mas não têm efeito garantido.
- **Plugin inteiro** se controla por `enabledPlugins` (`"nome@origem": false`). Só desligue um plugin se nenhuma skill dele for necessária ao projeto; se houver conflito, mostre antes.
- **Skill individual de plugin mantido ligado** se bloqueia por `permissions.deny` com `Skill(nome-exato)` (ex.: `Skill(vercel:queues)`).
- Skill visível de propósito (ex.: `diagram-design:export-diagram`, `ui-ux-pro-max`, `backend-architect`) não entra em `deny`; a hierarquia de uso fica no `CLAUDE.md`.

## Limites

- Não instale, atualize ou apague skills nem plugins (`enabledPlugins` só liga/desliga no projeto; nada é desinstalado).
- Não altere skills da conta Claude; apenas informe se alguma skill do perfil parecer pertencer a plugin ou à conta e não responder ao override.
- Não use `.claude/settings.local.json`, porque Daniel trabalha com projetos na nuvem e o ajuste precisa acompanhar o repositório.
- Não faça commit, push, PR ou deploy sem pedido explícito separado.
- Não invente nomes de skills. Nome não encontrado deve ser relatado, não corrigido por semelhança sem confirmação.
- `name-only` significa que o Claude vê apenas o nome da skill, sem a descrição completa. Não confunda com permissão de leitura de arquivos.
- Skill `off` não é apagada; apenas não aciona naquele projeto enquanto estiver desligada.
