# Módulos novos e caminho para outras prefeituras

Planejamento de 30/12/2026, com telas desenhadas no artifact "Central: notas e próximos módulos". Nada aqui foi aprovado para construção.

Ordem sugerida, pelo risco de perder dinheiro e pelo que já existe pronto: **Convênios → Atas → Cemitério → RH**. Se a decisão for vender a plataforma, a
identidade configurável vem antes de todos.

## 1. Convênios e emendas federais e estaduais (à parte das Emendas Impositivas; roda dentro do Hub)
- **Guarda**: instrumento (convênio, contrato de repasse, transferência especial, finalidade definida), esfera, concedente, parlamentar, nº no Transferegov,
  contrapartida, conta específica, parcelas, metas, aditivos, diligências, saldo a devolver.
- **Fluxo**: captação → proposta e plano → celebração → cláusula suspensiva → licitação → execução e medição → prestação de contas → aprovação ou devolução.
- **Avisa**: suspensiva e vigência (90/60/30 dias), diligência sem resposta, dinheiro parado em conta, prestação de contas, plano de trabalho que falta.
- **Perfis**: Convênios gerencia; secretaria executora e Engenharia respondem pelas próprias pendências; Contabilidade confere conta; Gabinete vê por parlamentar.
- **Reaproveita**: fases, prazos por área (`emendas.prazos`), documentos no Drive com tarja, portal.
- **Base legal**: LC 210/2024 (conta específica e plano no Transferegov para transferência especial); CE-MG, art. 160-A. A conferir: percentual mínimo de
  investimento (CF, art. 166-A), regras de cada concedente.
- **Perguntas**: planilha atual do setor; quantos instrumentos vivos; acesso de consulta ao Transferegov.

## 2. Atas de registro de preços (dentro do App-Compras)
- Hoje o Compras só tem a pergunta "É por registro de preço?" no pregão. Contratos vigentes não têm item nem saldo.
- **Guarda**: ata, fornecedor, vigência, itens (unidade, quantidade, preço), cota por secretaria, pedidos, entregas, adesões, pesquisas de preço.
- **Fluxo**: licitação homologada → ata e itens → cota → pedido → saldo reservado → empenho → entrega e atesto → prorrogação ou nova licitação.
- **Avisa**: vencimento a 90 dias, item com pouco saldo, secretaria acima da cota, pedido sem entrega, adesão perto do limite.
- **Regra no banco**: pedido nunca passa do saldo da cota nem do item.
- **Base legal**: Lei 14.133/2021, art. 84 (1 ano, prorrogável por igual período se o preço continuar vantajoso) e art. 86 (adesões somadas até o dobro). A conferir: limite por órgão que adere.

## 3. Cemitério (dentro do Hub)
- **Guarda**: cemitério, quadra, sepultura, concessão e responsável, sepultamentos, exumações, ossuário, taxas, manutenção.
- **Fluxo**: guia → escolha da sepultura no mapa → agendamento → sepultamento → taxa ou gratuidade → prazo legal → aviso à família → renovação ou exumação → ossuário.
- **Prazo de exumação é configurável**: varia por município (Três Pontas: 5 anos adulto, 3 criança). Falta a lei de Cataguases.
- **Perguntas**: quantos cemitérios; livro ou planilha; planta das quadras; por onde saem as taxas; consulta pública por nome, sim ou não.

## 4. RH (dentro do Hub; não substitui a folha)
- **Guarda**: vínculo, cargo, lotação, períodos de férias, licenças, contratos temporários, estágio probatório, portarias.
- **Fluxo**: pedido do servidor → chefia → conferência do RH → portaria → ciência → registro na folha.
- **Avisa**: segundo período de férias, contrato temporário a vencer, retorno de licença, avaliação do probatório, limite de pessoal (48,6% alerta, 51,3% prudencial, 54% teto).
- **Cuidado**: dado de saúde é sensível (LGPD). Laudo em tabela própria, com permissão nominal; servidor vê só o que é dele; nada disso no portal.
- **Perguntas**: sistema de folha e se exporta planilha; quem aprova férias e licenças; estatuto do servidor.

## Para outra prefeitura usar
1. Identidade em Configurações: nome, brasão, cores, endereço, remetente, papel timbrado ("Cataguases" aparece 92 vezes em 55 arquivos).
2. Cadastro único de secretarias, pessoas e fornecedores (Emendas, Frotas e Imóveis têm listas próprias).
3. Um login só (Numera vive em outro banco).
4. Módulos ligados e desligados por cliente.
5. Demonstração com dados fictícios (base: `scripts/ambiente-local/`).
6. Prazos legais que ainda estão no código passam para a configuração do exercício.
7. Backup restaurado de verdade, termo de uso e LGPD.

Recomendação: **um banco por prefeitura**, não um banco para todas.
