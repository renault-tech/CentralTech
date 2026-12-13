# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Servidores das secretarias de uma prefeitura municipal, que usam a plataforma no dia a dia para trabalhar (acompanhar emendas, frota, imóveis, compras e requerimentos). Cada pessoa vê só o que o perfil e a secretaria dela permitem.
Públicos secundários, com menos uso: gestores de módulo e administradores da plataforma (conferem, aprovam, auditam), Controle Interno e Jurídico, vereadores e Câmara Municipal, e o público geral que consulta o portal da transparência de emendas, sem login.

## Product Purpose
Central Cataguases é o ponto de entrada único dos sistemas da Prefeitura: um login e vários módulos (Emendas Impositivas, Frotas, Imóveis e Consumo, Compras e Contratos, Requerimentos da Câmara, Numeração de Documentos). Existe para substituir planilhas e sistemas isolados por fluxos rastreáveis, com permissão por secretaria, auditoria de toda alteração e conformidade legal embutida. Sucesso: a equipe trabalha num só lugar, os números batem entre telas, nada é alterado sem deixar rastro e os dados públicos saem corretos.

## Positioning
Um login para vários módulos, com as regras no banco de dados (não só na tela): permissão por secretaria, validações, auditoria e normas de transparência (como a IN TCE-MG 05/2025) aplicadas pelo próprio sistema. Um sistema genérico de gestão não traria essas regras do setor público municipal já prontas.

## Operating Context
- Uso em computador de mesa e notebook na repartição; uso eventual no celular.
- Os dados de execução financeira vêm do sistema contábil da Prefeitura (conferidos por planilha) e são conciliados na plataforma.
- Documentos são enviados em PDF, tratados (tarja de dados pessoais) e publicados; o arquivo vai para o armazenamento em nuvem da Prefeitura, não para o banco.
- Exportações em Excel, PDF e CSV são parte do trabalho (prestação de contas, Controle Interno, Câmara).
- Textos oficiais gerados (ofícios, atestos, despachos) saem em papel timbrado e passam por revisão jurídica.

## Capabilities and Constraints
- Cada módulo é uma área dentro da mesma plataforma (mesma sessão); alguns são aplicativos à parte ligados por login único.
- Permissões por perfil e por secretaria, impostas pelo banco de dados.
- Toda alteração relevante é auditada (quem, quando, o quê).
- Regras legais e de negócio têm uma fonte única de verdade e valem igual em tela, exportação e portal público.
- Dados pessoais não vão ao portal público; documentos públicos passam por conferência antes de publicar.
- Decisão em aberto: personalização por prefeitura (nome, brasão, cores, textos, regras e catálogos configuráveis), necessária antes de oferecer o produto a outros municípios. Hoje a identidade e várias regras são específicas de uma prefeitura.

## Brand Commitments
Identidade institucional existente: marinho e dourado, brasão da Prefeitura, fonte Geist, cor própria por módulo. A direção é consolidar essa identidade, não trocá-la. Textos da interface em português do Brasil, em linguagem direta e sem jargão.

## Evidence on Hand
Produto em uso real por uma prefeitura, com módulos em produção e documentação técnica interna (`CLAUDE.md`, `docs/`). Não há depoimentos, números de mercado nem preços definidos; não inventar.

## Product Principles
1. A regra vale no banco, não só na tela: nenhuma tela é a única barreira de segurança ou de validação.
2. Uma fonte de verdade por dado: mesma regra e mesmo número em lista, painel, exportação e portal.
3. Nada de alteração sem rastro: toda mudança relevante é auditável e reversível por processo, não por acaso.
4. Alertar antes de bloquear quando a norma permite; bloquear quando a lei exige.
5. Pensar como produto: nada específico de uma instituição fixo no código; o que muda de prefeitura para prefeitura deve ser configuração.

## Accessibility & Inclusion
Foco visível em todo elemento interativo, alvos de toque de 44 px no celular, zoom de texto ajustável (tudo em `rem`), modo claro e escuro, contraste mínimo 4,5:1 nos textos, respeito a movimento reduzido. Usuários com diferentes níveis de familiaridade com tecnologia: instruções claras e mensagens de erro compreensíveis.
