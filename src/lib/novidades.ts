/**
 * Conteúdo vivo da página `/novidades` — módulo puro, editado no código a
 * cada mudança visível ao usuário no Hub (convenção fixada em
 * CLAUDE.md deste repositório: "toda mudança visível ganha uma entrada
 * aqui, no mesmo commit"). Mais recente primeiro.
 */

export type Novidade = {
  data: string; // AAAA-MM-DD
  titulo: string;
  descricao: string;
};

export const NOVIDADES: Novidade[] = [
  {
    data: "2026-12-31",
    titulo: "Portal das emendas: o caminho do dinheiro e boletim por e-mail",
    descricao:
      "O portal do cidadão ficou mais claro. A abertura mostra o caminho do dinheiro, do valor indicado ao pago, e cada parte filtra as emendas. Cada emenda traz o seu passo a passo, os documentos publicados e botões para acompanhar, compartilhar e imprimir. O boletim por e-mail foi refeito: a pessoa escolhe todas as emendas, um vereador, uma secretaria ou uma emenda, e recebe no dia ou por semana. Em Emendas › Portal público, o administrador pode enviar um teste para o próprio e-mail.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: ano em execução protegido",
    descricao:
      "Exercício que já tem empenho ou pagamento não recebe planilha nem muda pela Preparação. Preparar 2027 não altera nada de 2026, mesmo que alguém escolha o ano errado.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: trocou a planilha da Câmara, a avaliação recomeça",
    descricao:
      "Se a Câmara mandar outra planilha, a devolutiva e as avaliações feitas sobre a anterior deixam de valer, e a tela avisa o que precisa ser refeito. O que foi escrito antes continua à vista em cada emenda, para consulta. Uma devolutiva baixada da planilha antiga também não é aceita.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: nada para à espera de lei ou parecer",
    descricao:
      "A preparação do ano anda sem a LOA, a LDO ou o parecer. A plataforma mostra o valor que vale enquanto isso e avisa quando a lei cadastrada, ou o PDF anexado, diz outro. Você escolhe usar ou manter. Os prazos por área nascem com data estimada e mudam sozinhos quando a LOA é informada. Emenda com dado faltando fica para depois, sem segurar as outras.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: preparação do próximo exercício",
    descricao:
      "A nova tela Preparação conduz o ano novo em cinco passos: regras e leis, planilha da Câmara com pré-avaliação automática, avaliação de cada área, devolutiva da Prefeitura e criação das emendas. A plataforma cruza as duas planilhas e mostra o que foi remanejado, ajustado ou impedido antes de gravar.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: leis e entendimentos de cada ano",
    descricao:
      "Em Configurações há lugar para a LOA, a LDO, o PPA, a Lei Orgânica e outras normas, e para os entendimentos da Procuradoria e do Controle Interno, com o parecer anexado. Cada exercício tem os seus, ligados às regras que a plataforma confere.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: prazos por área",
    descricao:
      "Cada etapa do ano tem área responsável, data de início e de fim. Procuradoria, Controle Interno, Contabilidade, secretarias, Câmara e Convênios acompanham os próprios prazos na Preparação e no Painel.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: as cobranças respeitam o calendário",
    descricao:
      "Antes do início da execução, a falta de empenho deixa de aparecer como pendência. O Painel mostra o exercício em preparação e só fala em risco quando o prazo aperta.",
  },
  {
    data: "2026-12-30",
    titulo: "Emendas: conta certa para cada secretaria",
    descricao:
      "Quem acompanha só algumas secretarias passou a ver no Painel e em Vereadores os números delas. Antes, o valor do município inteiro era comparado com as emendas de uma pasta.",
  },
  {
    data: "2026-12-30",
    titulo: "Configurações mais enxutas",
    descricao:
      "O título foi para o alto da tela, as opções ficaram agrupadas, cada pessoa ocupa uma linha em Usuários e acessos, e o histórico aparece em partes, com os nomes dos campos legíveis.",
  },
  {
    data: "2026-12-30",
    titulo: "Telas melhores em tablet, meia tela e celular",
    descricao:
      "O exercício não fica mais por cima dos ícones, os gráficos e as tabelas de relatório cabem sem rolar para o lado e o menu do módulo ocupa uma linha só.",
  },
  {
    data: "2026-12-30",
    titulo: "Telas mais leves",
    descricao:
      "A lista de Emendas chega com quase 40% menos dados e o código dos avisos só é baixado depois que a tela aparece. Abrir uma emenda por link leva a lista até ela.",
  },
  {
    data: "2026-12-22",
    titulo: "Emendas: etiqueta “Restos a pagar”",
    descricao: "A emenda encerrada em restos a pagar ganha etiqueta azul na lista e uma faixa no resumo e na página, com o valor que falta pagar. Quando o empenho é todo pago, ela passa sozinha a “Cumprida”.",
  },
  {
    data: "2026-12-22",
    titulo: "Painel: o que entra em “Ainda falta empenhar”",
    descricao: "O número ganhou uma linha explicando que ele soma as emendas sem empenho e os empenhos parciais.",
  },
  {
    data: "2026-12-22",
    titulo: "Emendas: o valor a executar é a referência de todas as contas",
    descricao:
      "Valor a executar = indicado menos as emendas impedidas. Ele passou a ser a base dos percentuais, da meta de pagamento, do ritmo e dos totais no Painel, na lista, no Panorama, em vereadores e secretarias, nos relatórios, nas exportações e no portal público. As impedidas aparecem à parte; se o impedimento for resolvido, a emenda volta sozinha à conta. O mínimo da Saúde e a cota de cada vereador continuam sobre o valor indicado.",
  },
  {
    data: "2026-12-22",
    titulo: "Barra de rolagem só quando você precisa dela",
    descricao: "No computador, a barra de rolagem fica escondida e aparece quando o mouse está sobre a lista (ou perto da borda direita da página) ou enquanto você rola. O nome da tela no cabeçalho, que às vezes sumia, voltou a aparecer sempre.",
  },
  {
    data: "2026-12-22",
    titulo: "Emendas: cronograma da execução direta pode passar do ano",
    descricao: "Na execução direta, um cronograma que termina depois de 31/12 deixou de ser pendência: uma obra pode começar no ano e seguir no ano seguinte. O que precisa ocorrer até 31/12 é o empenho. Continua sendo apontado o início antes de 26/02, depois de 31/12 ou posterior ao término.",
  },
  {
    data: "2026-12-22",
    titulo: "Números mais claros, menu com nomes e telas mais enxutas",
    descricao:
      "Emendas: “sem empenho” agora quer dizer sempre nenhum empenho, e “falta empenhar” é o que resta empenhar; o ritmo de pagamento mira a meta legal, e não 100% do aprovado; o Painel traz a situação das emendas e a análise em blocos que você abre quando quiser; o aviso do prazo ficou menor nas listas; pago é sempre verde, a pagar é laranja e empenhado é azul. O menu recolhido mostra o nome sob cada ícone. Imóveis não compara mais um mês com contas faltando e separa os cadastros a revisar das pendências reais. No celular, os gráficos abrem por um botão acima da lista. No modo escuro, as abas da emenda voltaram a ser legíveis.",
  },
  {
    data: "2026-12-22",
    titulo: "Painel das Emendas mostra o valor a executar",
    descricao:
      "O cartão azul agora mostra a conta: valor aprovado menos as emendas impedidas, igual ao que resta executar, com o percentual já pago desse valor. Os cartões e a meta legal continuam iguais; a meta segue calculada sobre o valor aprovado.",
  },
  {
    data: "2026-12-21",
    titulo: "Impedimento concluído não mostra mais próxima etapa",
    descricao:
      "Nas emendas com o impedimento concluído, a lista e o Resumo deixam de indicar uma próxima etapa, e o passo do ofício informa que ele já foi assinado, em vez de pedir as assinaturas.",
  },
  {
    data: "2026-12-21",
    titulo: "Emendas com mais espaço útil e números iguais em todas as telas",
    descricao:
      "O aviso do prazo de empenho fica na metade direita da linha dos botões Consolidado, Execução direta, OSC e Entes, e abre ao passar o mouse. Busca, listas suspensas e botões têm a mesma altura em todas as telas. Nos gráficos que filtram, dá para recolher o de cima ou o de baixo. As listas mostram o vereador. No Painel, o cartão azul ganhou letras maiores, o valor dos impedimentos concluídos e em andamento e um “?” que explica cada conta; “falta empenhar” agora usa um cálculo só. As tabelas se adaptam à tela, sem rolagem para o lado.",
  },
  {
    data: "2026-12-21",
    titulo: "Portal da Transparência: boletim no topo, filtros que recolhem e tamanho da letra",
    descricao:
      "O cadastro para receber novidades por e-mail está no topo da página. A coluna de filtros pode ser recolhida, a tela se ajusta à altura do monitor, um botão fixo aumenta e diminui a letra e o tutorial aparece no primeiro acesso, também no celular.",
  },
  {
    data: "2026-12-21",
    titulo: "Impedimento: ciência do vereador reconhecida em todas as abas",
    descricao:
      "Quando o ofício assinado com a ciência do vereador é anexado, o impedimento passa a constar como concluído no Resumo, nas Pendências e na lista (sem cobrar mais a ciência nem falar em remanejamento). Em Documentos, o processo do impedimento vem em primeiro lugar e os demais documentos ficam fechados. Os avisos de emenda impedida viraram faixas de uma linha, que abrem os detalhes ao clique.",
  },
  {
    data: "2026-12-21",
    titulo: "Faixa de aviso do prazo de empenho",
    descricao:
      "Nos últimos 60 dias do exercício, uma faixa sobreposta à borda do conteúdo (sem tirar espaço da tela) mostra quantos dias faltam para o prazo de empenho (31/12) e quantas emendas ainda estão sem empenho ou com empenho parcial, com atalho para as pendências. Ela abre larga por alguns segundos e recolhe para uma faixa fina, ainda legível; passe o mouse para ampliá-la. É um aviso, não uma pendência. A gravidade de \"Sem empenho\" e \"Empenho parcial\" não depende mais do prazo (média; alta só depois de 31/12).",
  },
  {
    data: "2026-12-21",
    titulo: "Pendências: Sem empenho e Empenho parcial",
    descricao:
      "Emenda com valor ainda sem empenho agora é pendência (\"Sem empenho\" ou \"Empenho parcial\"), porque o empenho deve ser feito até 31/12 do exercício. A gravidade sobe conforme o prazo se aproxima e é alta depois dele. Registrar o saldo como não executado ou encerrar a emenda tira a pendência. \"Sem empenho\" substitui \"Sem andamento\" quando não há nenhum empenho (não repete). Prazo de vigência terminando continua sendo só aviso, não pendência.",
  },
  {
    data: "2026-12-21",
    titulo: "Pendências: filtro por vereador",
    descricao:
      "A lista de pendências ganhou um seletor de vereador, que combina com os demais filtros e entra no Excel e no PDF. Na execução direta, a vigência passa a ir até 31/12 do exercício e é cumprida quando o valor está empenhado (o pagamento não entra nessa conta).",
  },
  {
    data: "2026-12-21",
    titulo: "Notas: a sua mensagem principal vira checklist",
    descricao:
      "A primeira mensagem de uma nota sua agora nasce sem ciência: a caixinha fica vazia para você marcar quando a demanda for cumprida, e pode desmarcar depois. O botão \"Li\" não aparece mais para o próprio autor.",
  },
  {
    data: "2026-12-21",
    titulo: "Emendas: objeto resumido nos relatórios e notas com checklist",
    descricao:
      "Os relatórios de Emendas, Pendências e Conformidade agora trazem o objeto em poucas palavras (a lista também oferece o texto integral como coluna à parte), e o relatório de Pendências deixou de repetir Assunto e Pendência: ficou só a pendência específica (o resumo por assunto continua numa aba). Nas Notas, as suas próprias mensagens também têm a caixinha, para servir de checklist.",
  },
  {
    data: "2026-12-21",
    titulo: "Notas: todas as mensagens, inclusive a primeira, com caixinha de leitura",
    descricao: "O texto da nota agora aparece em caixa própria, igual aos complementos, e toda mensagem tem uma caixinha de leitura à direita (as suas ficam marcadas). Marcar a primeira mensagem equivale a dar ciência da nota.",
  },
  {
    data: "2026-12-21",
    titulo: "Notas: marque cada mensagem como lida",
    descricao: "Nas notas com várias mensagens, cada mensagem de outra pessoa ganha um círculo discreto, como um item de checklist: clique para marcar como lida (ou desmarcar). A mensagem ainda não lida fica com um filete na lateral. \"Li\" na nota continua valendo para tudo o que havia até aquele momento.",
  },
  {
    data: "2026-12-21",
    titulo: "Notas: vincule até 3 emendas e cite emendas no texto",
    descricao: "Ao criar uma nota é possível ligar até 3 emendas (a primeira é a principal); a nota aparece em cada uma delas. No texto e nos complementos, \"emenda 18\" ou \"E18\" viram link que abre a emenda citada.",
  },
  {
    data: "2026-12-21",
    titulo: "Emendas: impedimentos mostram a fase real, não \"aguardando definição\"",
    descricao: "A pendência e o próximo passo do painel de uma emenda impedida agora dizem em que ponto o processo está: em regularização, falta o ofício ao vereador ou ofício emitido aguardando a ciência (decisão já tomada).",
  },
  {
    data: "2026-12-20",
    titulo: "Emendas: extratos integrais só viram pendência no período da prestação de contas",
    descricao:
      "Nas parcerias com conta fora de banco público (prestação de contas reforçada), a falta dos extratos bancários integrais agora só conta como pendência a partir do fim da vigência, enquanto a prestação está a entregar, atrasada, entregue ou em análise. Antes disso a marca \"conta irregular\" continua visível no Acompanhamento, com o aviso de que os extratos serão exigidos na prestação. O aviso de prazo da prestação, enviado a todas as parcerias, passa a trazer o destaque da conta irregular para quem precisa dos extratos completos nesta fase.",
  },
  {
    data: "2026-12-17",
    titulo: "Ofício do impedimento: leitura dos documentos corrigida",
    descricao:
      "Ao criar o ofício, a plataforma não conseguia abrir os PDFs enviados por ela mesma (ofício da secretaria, pedido e parecer) e usava só o cadastro. Agora abre todos e, se algum não puder ser lido, o aviso diz qual passo e o motivo.",
  },
  {
    data: "2026-12-17",
    titulo: "Emendas: ofício do impedimento sai pronto, só com o número",
    descricao:
      "Ao clicar em \"Criar ofício\", a caixa pede apenas o número do ofício. A plataforma lê os documentos do impedimento (com OCR, se forem digitalizados) e monta o fundamento com o que eles dizem: ofício ou memorando da secretaria (número, data e obstáculos apontados), manifestação ou falta de resposta da entidade, diligências e o parecer da Procuradoria (número, data e conclusão). O tratamento Vereador/Vereadora vem do cadastro do vereador (Configurações › Vereadores). \"Corrigir o ofício\" permite ajustar o texto depois.",
  },
  {
    data: "2026-12-17",
    titulo: "Emendas: ofício final à Câmara, com ciência do vereador e protocolo",
    descricao:
      "O passo 4 do impedimento agora gera o ofício padrão do Setor de Convênios, no papel timbrado da Secretaria de Administração, dirigido à Câmara e ao vereador autor, assinado pelo Prefeito, com o bloco \"Manifestação do autor da emenda\" no pé. Ao gerar, abre uma caixa para digitar o número do ofício, escolher Vereador ou Vereadora e conferir o fundamento e o enquadramento legal. O passo 5 recebe o ofício assinado com a ciência do vereador, e há um campo para o número de protocolo da Câmara (e a data).",
  },
  {
    data: "2026-12-16",
    titulo: "Tipo de compra no empenho (execução direta)",
    descricao:
      "Ao lançar um empenho de emenda de execução direta, a caixa agora pede o nº do documento e o tipo de compra (pregão, concorrência, dispensa, inexigibilidade, pequena compra de pronto pagamento ou compra direta a confirmar). O tipo aparece sob o número do empenho na aba Financeiro, com uma barra do total empenhado por tipo. Empenho sem tipo ou marcado como \"a confirmar\" vira pendência.",
  },
  {
    data: "2026-12-15",
    titulo: "Pendências sem o botão Nova emenda",
    descricao:
      "A tela de Pendências não tem mais o botão Nova emenda no canto: o espaço foi devolvido à lista e aos gráficos. Para cadastrar uma emenda, use o botão na lista de Emendas.",
  },
  {
    data: "2026-12-15",
    titulo: "Painel das Emendas mais compacto",
    descricao:
      "O quadro azul de execução do exercício ficou mais baixo: os quatro cartões de situação mostram o número ao lado do nome, a régua da meta legal ocupa menos espaço e o aviso do topo ficou mais fino. Sobra mais tela para o que fazer agora e para os gráficos, principalmente em notebook.",
  },
  {
    data: "2026-12-15",
    titulo: "Situação das emendas no Painel e valor exato ao passar o mouse",
    descricao:
      "O Painel das Emendas ganhou o cartão \"Situação das emendas\": uma linha por situação (totalmente paga, paga em parte, empenhada sem pagamento, sem empenho) com o dinheiro real de cada uma (pago, falta pagar, falta empenhar), o total e a régua. Clicar numa linha abre a lista já filtrada. Além disso, todo valor que a tela mostra arredondado (R$ 2,54 mi, R$ 720 mil) passa a mostrar o valor exato, com centavos, ao parar o mouse em cima.",
  },
  {
    data: "2026-12-15",
    titulo: "Emendas: exportação completa e configurável",
    descricao:
      "No menu Exportar da lista, \"Escolher o que exportar…\" agora tem muito mais dados (CNPJ, categoria, vigência, localidade, plano, pendências, documentos faltando, andamento…) e permite escolher quais gráficos entram no PDF com gráficos e se leva a tabela. A escolha fica guardada na sua conta e vale em qualquer computador.",
  },
  {
    data: "2026-12-15",
    titulo: "Portal da Transparência das Emendas em tela única",
    descricao:
      "O portal público deixou de ser uma página longa: agora tem filtros fixos à esquerda e três abas (Visão geral, Emendas, Vereadores e secretarias). Ao clicar numa emenda, o detalhe abre ao lado da lista, em quatro partes (Resumo, Quem e por quem, Dinheiro, Documentos), com as setas para passar para a próxima. Aplicar um filtro não desloca mais a tela, e os dados abertos e o boletim por e-mail ficaram num botão no topo.",
  },
  {
    data: "2026-12-14",
    titulo: "Painel das Emendas: uma régua só",
    descricao:
      "A régua colorida do alto do cartão \"Execução do exercício\" repetia a régua da Meta legal logo abaixo. Ficou só a da Meta legal, que traz as marcas dos limites, e os quatro cartões de situação.",
  },
  {
    data: "2026-12-14",
    titulo: "Situação financeira por dinheiro de verdade",
    descricao:
      "Na lista de Emendas, o gráfico \"Situação financeira\" continua com as quatro situações (cada emenda numa só), mas cada linha mostra o dinheiro de verdade: pago, falta pagar e falta empenhar. Uma emenda paga em parte só conta como pago o que já saiu. O mesmo vale para a faixa e os cartões do Painel e para as barras de vereadores e secretarias.",
  },
  {
    data: "2026-12-14",
    titulo: "Mais espaço para a lista: cabeçalho em uma linha",
    descricao:
      "O cabeçalho agora cabe numa linha só (Novidades, Configurações, Feedback e seu nome viram ícones em telas médias) e o título da tela subiu para ele, ao lado do nome do módulo, com o ícone ⓘ para a base legal e a ajuda. Em janelas estreitas o menu lateral já abre recolhido (a tecla [ alterna) e, em janelas baixas, as margens ficam menores. Resultado: lista e gráficos ganham altura, principalmente em TV e notebook.",
  },
  {
    data: "2026-12-14",
    titulo: "Emendas: conta em banco não oficial com repasse já pago",
    descricao:
      "Quando a conta da entidade está fora de banco público mas o valor já foi todo pago, não há o que depositar em conta nova: na aba Documentos, o gestor sinaliza a prestação de contas reforçada e some a exigência de termo novo. A parceria ganha a marca “Atenção: conta irregular” no Acompanhamento (com filtro próprio), exige os extratos bancários integrais, e a prestação só é decidida com o valor glosado informado; glosa sem devolução vira pendência. No portal, a conta sai mascarada com uma nota neutra. De carona, o leitor dos termos passou a entender “gestor pela entidade o Sr. Fulano”.",
  },
  {
    data: "2026-12-14",
    titulo: "Botão “voltar ao topo” mais discreto e em mais telas",
    descricao: "A seta para voltar ao topo ficou menor e translúcida (não cobre os selos da lista), fica no alto, ao centro, e aparece mais cedo, depois de rolar um pouco. Além das listas de Emendas, Frotas e Imóveis, agora também aparece nas telas que rolam inteiras (Aprovações, Notas, Configurações, Feedback e Novidades). O mesmo botão, no mesmo lugar, vale agora em Compras e Requerimentos.",
  },
  {
    data: "2026-12-14",
    titulo: "Emendas: a data do termo agora vem do próprio documento",
    descricao: "Ao anexar um termo ou convênio, a plataforma lê a data da assinatura (digital) no PDF e passa a usá-la nas fases e nas regras de pagamento antes da vigência, no lugar da digitada no cadastro. Se o cadastro divergir, aparece a pendência “Cadastro diverge do termo assinado” e, na aba Parceria, o botão “Atualizar pela assinatura do termo”. Em Configurações › Exercício, “Conferir datas dos termos anexados” lê os termos já ligados e lista as divergências, sem alterar nada sozinho.",
  },
  {
    data: "2026-12-14",
    titulo: "Emendas: regras numa fonte só — Conformidade, Pendências e a emenda aberta contam igual",
    descricao: "Auditoria das 215 emendas de 2026. (1) Emenda impedida tinha as pendências suspensas, mas a Conformidade ainda cobrava itens de 17 delas: agora a cobrança fica suspensa nas duas telas (a aba Parceria mostra o que falta só como informação). (2) Empenho antes da assinatura do termo deixou de aparecer como “datas fora de ordem” (18 emendas), aplicando a mesma decisão que já valia para o pagamento antes da vigência. (3) A emenda aberta passou a usar exatamente os mesmos dados da lista (impedimentos, habilitação e conta repetida no exercício inteiro). Um verificador automático confere as regras entre si a cada mudança.",
  },
  {
    data: "2026-12-13",
    titulo: "Conformidade: a data do pagamento não é mais cobrada no item “Datas de disponibilização”",
    descricao: "O item XIII (art. 7º) acusava falta quando um pagamento ou uma anulação estava sem data, mesmo com todos os empenhos datados. Agora só o empenho precisa de data, igual às Pendências. Cerca de 17 emendas (como a 120) deixam de aparecer com publicidade incompleta por esse motivo.",
  },
  {
    data: "2026-12-13",
    titulo: "Listas: faixa de cor mais grossa em cada linha",
    descricao: "A faixa colorida na lateral de cada emenda (e de cada item das outras listas) ficou mais larga, para identificar o tipo e a situação de relance.",
  },
  {
    data: "2026-12-13",
    titulo: "Emendas: telas mais limpas (Painel, Lista, Pendências, Panorama, Acompanhamento e Notas)",
    descricao: "O Painel não repete mais o mesmo aviso em vários lugares. Na lista, tipo e categoria viraram texto colorido e só ficam em destaque “Cumprida” e as pendências. Nas Pendências, a base legal virou um chip curto (o texto completo aparece ao passar o mouse). O Panorama e o Acompanhamento ganharam listas com barras no lugar de muitos cartões iguais. As Notas têm botão “Nova nota” e explicam os três tipos quando ainda não há nenhuma. Os Relatórios também saem em Excel.",
  },
  {
    data: "2026-12-13",
    titulo: "Emendas: Relatórios em abas, letras maiores e celular mais enxuto",
    descricao: "Os Relatórios agora mostram um de cada vez, em abas (vereador, secretaria, beneficiário, parcerias, impedimentos), com busca, ordem por coluna, cabeçalho fixo, linha de total e um único botão Exportar (este relatório ou todos). Textos menores foram aumentados para pelo menos 12 px em toda a plataforma. No celular, o cabeçalho ocupa menos espaço, a lista aparece antes dos gráficos e o botão “Seções” mostra só um ponto quando há pendências.",
  },
  {
    data: "2026-12-13",
    titulo: "Emendas: menu sem palavra cortada e textos mais limpos",
    descricao: "O item “Acompanhamento” do menu lateral não quebra mais a palavra. A marca da Prefeitura ao fundo ficou mais suave, para não atrapalhar a leitura das tabelas. Prazos agora dizem “1 dia” ou “N dias” (antes “dia(s)”) e o título da Conformidade ficou mais curto.",
  },
  {
    data: "2026-12-13",
    titulo: "Link para definir senha em cada usuário",
    descricao: "Em Configurações → Usuários e acessos → Editar, o administrador pode gerar um link para a pessoa definir uma senha nova, mesmo que ela já tenha acessado antes.",
  },
  {
    data: "2026-12-13",
    titulo: "Documentos escaneados agora atualizam o cadastro",
    descricao:
      "Ao publicar um termo, plano ou extrato escaneado em “Tratar e publicar”, a plataforma usa o texto que já leu na tela para atualizar conta, gestores e datas da parceria (antes só funcionava com PDF que tem texto). Os botões de página no topo da tela também ficaram centralizados. Nas notas, as etiquetas (só eu, geral, fixada…) agora ficam embaixo e ocupam menos espaço. O ícone das notas recolhidas passou para a borda direita (sem cobrir os botões da tela) e pode ser arrastado.",
  },
  {
    data: "2026-12-13",
    titulo: "Notas e avisos nas emendas",
    descricao:
      "Nova aba “Notas e avisos” no menu do módulo Emendas: crie notas coloridas, vincule a uma emenda pelo número, escolha quem vê, defina validade e acompanhe as concluídas. As notas da emenda aberta (e as que você fixar) flutuam por cima da tela no canto superior direito, sem empurrar o conteúdo: arraste, redimensione pelo canto, abra a setinha para ver tudo e complementar, ou recolha todas num ícone com contador. “✓ Li” registra a ciência (o “i” mostra quem leu, para o autor e a gestão) e um complemento novo faz a nota voltar a quem já leu. Administradores e gestores também podem criar avisos na entrada. A lista de emendas mostra a etiqueta “1 nota” nas emendas que têm nota.",
  },
  {
    data: "2026-12-12",
    titulo: "Histórico de alterações: relatório por módulo",
    descricao:
      "Em Configurações › Histórico de alterações (administradores) dá para filtrar por módulo, ação, pessoa, origem, tabela e período e baixar o resultado em Excel, PDF ou CSV (até 5.000 alterações, com data e hora de Brasília). Na emenda, a aba Histórico segue mostrando quem alterou, quando e o quê. Também: o botão de página abaixo do documento, na tela de tratamento, só troca a página, sem rolar a tela.",
  },
  {
    data: "2026-12-11",
    titulo: "Tratamento de documentos mais ágil: leitura com barra, travas e memória de tarjas",
    descricao: "Na tela de tratar e publicar: barra de progresso com porcentagem enquanto as páginas são lidas, bloqueio do documento com aviso para aguardar durante a leitura, botões de página também abaixo do documento, abertura sempre no topo, e a plataforma aprende com o que você decide (o mesmo texto decidido mais de uma vez passa a entrar já decidido). Nomes de pessoas não são mais sugeridos para tarja. Anulação e pagamento sem data deixam de aparecer como “sem data” no Financeiro.",
  },
  {
    data: "2026-12-11",
    titulo: "Parecer de cada secretaria só é cobrado a partir de 2027",
    descricao: "A pendência “Prazo de exequibilidade vencido sem parecer” deixou de aparecer nas emendas de 2026. Em 2026 vale o parecer jurídico único do exercício; a exigência do parecer de cada secretaria começa no próximo exercício.",
  },
  {
    data: "2026-12-11",
    titulo: "Excluir documentos agora é uma permissão a conceder",
    descricao:
      "Por padrão, só o administrador da Central pode excluir documentos. Os gestores deixaram de ter essa permissão: ela é concedida pessoa a pessoa, na caixinha “Pode excluir documentos”.",
  },
  {
    data: "2026-12-11",
    titulo: "Data do parecer lida do documento e aviso quando o PDF é difícil de ler",
    descricao:
      "Ao escolher o PDF do parecer jurídico do exercício, a plataforma lê a data sozinha (no texto ou por OCR) e a deixa no campo para você conferir e corrigir se precisar. Sempre que uma leitura automática de PDF tiver dificuldade (documento digitalizado, imagem fraca, dado não encontrado), uma janela avisa na tela e orienta a preencher ou conferir à mão.",
  },
  {
    data: "2026-12-11",
    titulo: "Emendas: parecer jurídico único do exercício e permissão de excluir documentos",
    descricao:
      "Em Configurações › Exequibilidade agora se anexa, a cada exercício, o parecer jurídico único (emitido depois do prazo de análise técnica e da volta da Câmara) e se informa a data dele: essa data fecha a fase Pareceres de todas as emendas de repasse do ano, sem exigir parecer por emenda. Na gestão de permissões do usuário há também a caixinha “Pode excluir documentos”.",
  },
  {
    data: "2026-12-10",
    titulo: "Emendas: a pendência abre a emenda na aba certa",
    descricao:
      "Em Pendências, ao clicar numa pendência a emenda abre direto na aba onde ela se resolve: documento (relatório de gestão, extrato, impedimento) em Documentos, valores e lançamentos em Financeiro, datas fora de ordem em Fases, conta, vigência e publicidade em Parceria. Clicar em outra pendência da mesma emenda troca de aba.",
  },
  {
    data: "2026-12-10",
    titulo: "Emendas: ritmo das pendências no Painel",
    descricao:
      "No fim do Painel (só para gestores) há um cartão recolhido “Ritmo das pendências”: a linha de cima já diz se estão aumentando ou diminuindo e quantas por semana. Aberto, mostra a linha do total (com opção de separar por gravidade) ou as barras de surgiram × sanadas entre um dia e outro. O retrato é gravado uma vez por dia em que um gestor abre o Painel, a partir de hoje: as pendências sempre foram calculadas na hora, então o passado anterior não pode ser recuperado.",
  },
  {
    data: "2026-12-10",
    titulo: "Plataforma mais rápida e menu do celular numa linha",
    descricao:
      "As consultas de Emendas, Frotas e Imóveis ficaram até 10 vezes mais rápidas no banco (a regra de quem pode ver o quê passou a ser calculada uma vez por consulta, com o mesmo resultado). Logo depois de entrar, a tela não mostra mais erro de sessão por diferença de relógio. No celular, o menu do módulo ocupa uma linha só (seção atual + Seções). Relatórios de Emendas sem a coluna Liquidado, que saía sempre zerada, e com porcentagem em vírgula. No Compras, os botões de confirmar recebimento e de recolher devolução só aparecem para quem pode usá-los.",
  },
  {
    data: "2026-12-10",
    titulo: "Emendas: data do pagamento não é mais cobrada; vigência só muda quando o documento declara",
    descricao:
      "O pagamento é localizado no IPM pelo próprio empenho, então lançamento de pagamento sem data deixou de ser pendência, alerta do painel e item da verificação do portal. E um documento anexado depois (termo novo, aditivo, plano, extrato) só altera a vigência já cadastrada quando o próprio texto declara a alteração (prorrogação, nova vigência, passa a vigorar…); documento que apenas corrige outro erro mantém a vigência original.",
  },
  {
    data: "2026-12-10",
    titulo: "Histórico de alterações e Configurações reorganizadas",
    descricao:
      "Toda alteração passa a registrar quem fez, quando, de onde (pela tela, pelo sistema em nome da pessoa, rotina automática ou manutenção no banco) e o que mudou, campo a campo. O registro não pode ser alterado nem apagado. Consulte em Configurações › Histórico de alterações (a Central vê todos os módulos; o gestor de Emendas, Frotas e Imóveis vê o do seu módulo). As Configurações de todos os módulos ganharam um menu lateral agrupado por seção (no celular, uma lista) e um índice de cartões compactos, no lugar da faixa de abas que quebrava em várias linhas.",
  },
  {
    data: "2026-12-10",
    titulo: "Emendas: o cadastro se atualiza sozinho pelo documento mais recente",
    descricao:
      "Ao anexar um termo, termo aditivo, convênio, plano de trabalho ou extrato, a plataforma lê o texto do PDF e atualiza o cadastro da parceria (conta bancária, vigência, gestores, nº do termo e data do extrato) com o que o documento diz, sem você redigitar. Só entra o dado lido sem ambiguidade; a mensagem informa o que mudou (e o valor anterior) ou avisa quando o PDF é digitalizado ou não deu para ler. A vigência do repasse também acerta o cronograma previsto. Tudo fica no histórico da emenda.",
  },
  {
    data: "2026-12-10",
    titulo: "Emendas: termo aditivo ou termo novo substitui o termo errado",
    descricao:
      "Na aba Documentos, o termo (ou convênio) errado ou desatualizado ganhou o atalho \"Anexar aditivo ou termo novo\". O termo aditivo corretivo faz a vez do termo atual, e o termo novo assume a linha; em ambos o anterior desce para o histórico, sem ser apagado. Plano de trabalho e extrato novos já entravam por \"Nova versão\". Depois de anexar, ajuste vigência, gestores e conta na aba Parceria conforme o documento novo.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: impedidas ficam com pendências suspensas",
    descricao:
      "Emenda impedida e sem solução deixa de cobrar documentos e outras pendências; continuam só as do próprio impedimento (regularização, ofício ao vereador). A aba Documentos avisa a suspensão e, corrigido o impedimento, a cobrança volta. Na execução direta, o cronograma agora é conferido entre 26/02 e 31/12 do exercício.",
  },
  {
    data: "2026-12-09",
    titulo: "Botão + para adicionar documento a qualquer momento",
    descricao: "Na aba Documentos da emenda, cada grupo (portal da transparência e interno) tem um botão + discreto no canto direito. Ele abre a escolha do documento (os mais comuns já vêm prontos) ou “Outro”, com o nome que você digitar. Se já existe um documento do mesmo tipo, o novo assume a linha e o anterior vai para o histórico. O botão “Adicionar outro documento (correção)”, que aparece quando há irregularidade, continua existindo.",
  },
  {
    data: "2026-12-09",
    titulo: "Documentos da emenda em etapas, com histórico e correção",
    descricao: "A aba Documentos agora é uma linha do tempo por etapa, com barra de progresso. Quando há irregularidade, o quadro “Para sanear” abre dentro da própria etapa; o documento corrigido assume a linha e o antigo fica no Histórico, riscado, com o registro da regularização. “Adicionar outro documento” só aparece quando há irregularidade e permite escolher o nome e se fica na área pública ou interna.",
  },
  {
    data: "2026-12-09",
    titulo: "Busca na lista de usuários do Emendas",
    descricao: "Em Configurações › Usuários e permissões, um campo de busca filtra a lista por nome, e-mail ou perfil.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: administradores da plataforma pelas Configurações",
    descricao:
      "Em Configurações › Usuários e permissões, quem já é administrador da plataforma pode conceder ou retirar esse privilégio de outras pessoas (acesso total à Central e a todos os módulos). Você não retira o seu próprio privilégio, e a plataforma sempre mantém pelo menos um administrador ativo.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: abas Documentos e Habilitação mais compactas",
    descricao: "Os títulos das abas \"Documentos da emenda\" e \"Habilitação\" ficaram menores e com menos espaço acima, deixando mais área para a lista.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: documentos em uma linha também em telas menores",
    descricao:
      "Na aba Documentos, quando o painel da emenda é mais estreito (TV, notebook com o detalhe ao lado), as ações de cada documento ficam na mesma linha do título: o nome do arquivo passa a aparecer só ao parar o mouse sobre a linha, e \"Remover\" vira um ícone de lixeira.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: todas as áreas leem a mesma situação financeira",
    descricao:
      "O Resumo, a lista, o Financeiro, a caixa de andamento e o Painel passaram a usar a mesma regra: saldo registrado como economia e situação de encerramento (cumprida, restos a pagar) já valem em todas as telas. Ex.: emenda em restos a pagar com saldo registrado deixa de pedir para \"fechar o empenho\" e mostra \"Pagar restos a pagar\". A busca da lista também passou a encontrar dados de Parceria e execução (termo, processo, contrato, conta, gestores, localidade, metas) e os documentos ligados.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: Aprovações com busca e filtros",
    descricao:
      "A tela de Aprovações foi dividida em duas abas: \"Aguardando decisão\" (alterações propostas e documentos para analisar, no topo) e \"Histórico de decisões\". Cada alteração proposta mostra em linguagem simples o que muda (ex.: qual pagamento, valor e data serão corrigidos) e o atalho para conferir na emenda. Também ganhou busca (nº da emenda, objeto, documento ou quem enviou) e filtros por situação (aguardando ou decididos), tipo (documentos ou propostas de alteração) e por quem enviou. Os avisos de \"documento enviado\" de documentos que já entraram aprovados deixaram de ficar como não lidos.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: impedimento editável, saldo com restos a pagar e telas menores mais enxutas",
    descricao:
      "O gestor pode corrigir o tipo e o prazo de regularização do impedimento (ex.: era \"legal\" e foi desistência da entidade). Com empenho a pagar em restos, o valor sem empenhar agora pode ser registrado como saldo (economia). \"Nova versão\" virou um botão pequeno na mesma linha do documento, o botão Limpar da lista ficou abaixo dos indicadores, Exportar e Nova emenda ficaram menores em telas menores e a tela atualiza mais rápido depois de anexar documentos.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: histórico de versões também nos impedimentos",
    descricao:
      "Em cada passo do processo de impedimento, o documento novo assume a linha e o anterior fica no \"Histórico\" que abre e fecha, riscado. Nos documentos de comprovação (atesto e prestação de contas) o histórico já funcionava do mesmo jeito.",
  },
  {
    data: "2026-12-09",
    titulo: "Emendas: termo aditivo e despacho saneador como documentos normais",
    descricao:
      "Sem pendência, o termo aditivo e o despacho saneador aparecem na lista de Documentos como qualquer outro (o aditivo é público e passa pela tarja). Com pendência aberta, os passos continuam no quadro \"Para sanear\" da própria etapa.",
  },
  {
    data: "2026-12-08",
    titulo: "Documentos: versões com histórico e quadro \"Para sanear\" dentro de cada etapa",
    descricao:
      "Agora é possível enviar uma nova versão de um documento (termo, plano, extrato, itens de habilitação…) sem remover o anterior: o novo assume a linha principal e o antigo vai para o \"Histórico\" da própria etapa, riscado e guardado, e só o vigente vai ao portal. Quando há uma irregularidade que se corrige com documento (conta fora de banco público, extrato publicado depois do repasse), a própria linha do termo ou do extrato mostra o quadro \"Para sanear\", com os passos: gerar o termo aditivo ou o despacho saneador pela plataforma, anexar o assinado e anexar o termo novo. Quando a pendência baixa, o quadro some e o registro da regularização continua no histórico da etapa.",
  },
  {
    data: "2026-12-08",
    titulo: "Impedimento: pedido de parecer gerado pela plataforma e menos espaço perdido no topo",
    descricao:
      "No processo do impedimento, o passo 2 (pedido de parecer à Procuradoria) agora libera assim que o ofício do passo 1 é anexado, sem esperar o prazo de regularização. No passo 2 há um link discreto, \"Gerar pedido (PDF)\", que monta o pedido no papel timbrado com os dados da emenda, do impedimento, do documento e das diligências. Também reduzimos o espaço vertical do cabeçalho e dos topos das telas, em todos os modos, para a lista e os gráficos ganharem altura.",
  },
  {
    data: "2026-12-08",
    titulo: "Emendas: lista sempre ao lado, topo mais enxuto e atesto na linha do documento",
    descricao:
      "A lista de emendas passa a ficar ao lado dos gráficos em qualquer tela (até em TV ou janela estreita); só no celular o detalhe abre por cima. Exportar e Nova emenda foram para junto da busca e da contagem, “Limpar filtros” deixou de ocupar uma linha inteira e as abas de tipo ganharam nomes curtos em tela menor. No atesto (execução direta), o botão “Gerar atesto” fica no lugar do botão de anexar; depois de gerado ele vira o de anexar, com “Desfazer” para gerar de novo se algo mudar. “Extrato saneador” passou a se chamar “Despacho saneador”. O fundo da página agora pinta a cor de base no primeiro quadro, sem a tela branca ao recarregar.",
  },
  {
    data: "2026-12-07",
    titulo: "Emendas: impedimento como processo de 5 passos",
    descricao:
      "O impedimento (legal, técnico ou recusa da entidade) segue o fluxo do Setor de Convênios: ofício, pedido de parecer à Procuradoria, parecer, ofício aos vereadores (gerado pela plataforma) e ofício assinado pelo Prefeito. Na aba Documentação, cada impedimento é uma seção com os passos, os documentos anexados e o que falta. Enquanto vale o prazo de regularização, o status é “aguardando documentação”. A aba Documentação também passou a ter seções que abrem e fecham.",
  },
  {
    data: "2026-12-07",
    titulo: "Emendas: devoluções e histórico completo de documentos",
    descricao:
      "Em Aprovações, a nova seção “Devoluções e decisões recentes” mostra cada documento devolvido (com o motivo) ou aprovado, quem decidiu e quando. O histórico de cada emenda agora também registra envios, aprovações, devoluções, vínculos de documentos, fases e justificativas de pendências, inclusive os já feitos antes (como na emenda 134).",
  },
  {
    data: "2026-12-07",
    titulo: "Emendas: processo já existente e despacho saneador",
    descricao:
      "Na fase do processo, a opção “Processo já existente (aproveitado)” dispensa a pendência de datas fora de ordem quando a emenda usa licitação anterior. O botão “Justificar esta pendência” ficou mais visível. O despacho saneador voltou a poder ser enviado e aparece como subitem do extrato, em Documentação.",
  },
  {
    data: "2026-12-07",
    titulo: "Aprovações: o atesto e a habilitação agora passam pela conferência",
    descricao:
      "Ao clicar em \"Conferir e aprovar\" num atesto (ou documento de habilitação), abre a conferência: marcar cada ponto (é da emenda certa, valores conferem, está assinado). O botão de aprovar só libera depois disso. Antes, o clique aprovava direto.",
  },
  {
    data: "2026-12-07",
    titulo: "Avisos no canto da tela, barra de progresso e títulos que aparecem suavemente",
    descricao:
      "Confirmações de \"salvo com sucesso\" agora aparecem como um aviso no canto inferior direito e somem sozinhas. A leitura de documentos (procurar dados pessoais para tarjar, gerar o PDF) mostra uma barra de progresso no alto, à direita. Os títulos das telas aparecem com um efeito suave de revelação.",
  },
  {
    data: "2026-12-07",
    titulo: "Visual \"vidro líquido\" em toda a plataforma",
    descricao:
      "Cartões, cabeçalho, menus e janelas ficaram mais transparentes, com brilho nas bordas e movimento suave. A barra lateral dos módulos agora flutua em vidro: o item sob o mouse ganha uma lente que distorce o fundo, e em Emendas \"Emendas\" abre os tipos (Todas, Execução direta, OSC, Ente). Quem prefere o visual anterior escolhe Clássico em Minha conta → Aparência.",
  },
  {
    data: "2026-12-06",
    titulo: "Emendas: o selo de impedimento na lista diz o motivo",
    descricao:
      "Na lista de emendas, o selo âmbar que repetia \"Impedimento\" agora mostra o tipo: Recusa da entidade, Impedimento técnico ou Impedimento legal (ou \"N impedimentos\" quando há mais de um).",
  },
  {
    data: "2026-12-06",
    titulo: "Emendas: some filtros no mesmo gráfico",
    descricao:
      "Nos gráficos que filtram a lista (etapa, vereador, secretaria, situação financeira, beneficiário…), clicar em mais de um item do mesmo gráfico soma os itens: por exemplo, \"Totalmente paga\" + \"Paga em parte\". O centro da rosca mostra a soma, o filtro vira \"somando N\" e as exportações em Excel e PDF seguem o mesmo recorte. Clique de novo num item para tirá-lo.",
  },
  {
    data: "2026-12-06",
    titulo: "Emendas: impedimentos em 3 tipos, regularização e ofício ao vereador",
    descricao:
      "Os impedimentos agora são técnico, legal e recusa da entidade, todos com documento obrigatório. Antes do ofício há uma fase de regularização, com prazo configurável e registro das diligências; se não for regularizado, o gestor emite o ofício ao vereador (PDF no papel timbrado da Administração, Setor de Convênios), com prazo de resposta também configurável. Os prazos ficam em Configurações › Impedimentos e ofício. Cada documento enviado passa a ter a data em que foi feito (lida do próprio arquivo e confirmada por quem envia), e o termo de atesto e o ofício trazem \"Página X de Y\" e nunca deixam a assinatura sozinha numa página.",
  },
  {
    data: "2026-12-06",
    titulo: "Emendas: tipo de execução também na lista de gráficos",
    descricao:
      "Os gráficos de filtro da lista de Emendas ganharam a opção Tipo de execução, com Execução direta e Repasse (OSC e ente). Clicar numa das duas barras filtra a lista; o chip mostra o filtro ativo.",
  },
  {
    data: "2026-12-06",
    titulo: "Emendas: Painel com filtro por tipo de execução",
    descricao:
      "O Painel de Emendas ganhou o filtro Todas · Execução direta · Repasse. Ao escolher um tipo, a meta legal (aprovado, falta empenhar, pago, a pagar) é recalculada só com as emendas daquele tipo. Teto e limite de restos a pagar valem para o município inteiro, então aparecem só em Todas.",
  },
  {
    data: "2026-12-04",
    titulo: "Emendas: impedimento e remanejamento no resumo, com documento obrigatório",
    descricao:
      "No resumo de cada emenda há agora dois botões no pé: Registrar impedimento e Remanejar. Para registrar um impedimento é obrigatório anexar um PDF que o justifique (negativa da entidade, relatório técnico…); ele fica guardado na aba Documentos e a lista mostra o selo Impedimento ao lado do selo de cumprida. Além disso, o extrato anexado na plataforma passa a resolver a pendência de extrato do termo, mesmo sem a data de publicação preenchida.",
  },
  {
    data: "2026-12-04",
    titulo: "Emendas: atesto de 2026 sem notas fiscais e trava de datas",
    descricao:
      "Nas emendas de 2026 o atesto de cumprimento pode ser gerado sem as notas fiscais: o termo traz os valores registrados (empenhos, pagamentos, saldo não executado e valor a pagar). A nota fiscal volta a ser exigida a partir de 2027. Além disso, emenda com pendência de datas fora de ordem não pode mais ser concluída até as datas serem corrigidas ou justificadas.",
  },
  {
    data: "2026-12-04",
    titulo: "Emendas: mesma regra em todas as telas (extrato, termo, vigência)",
    descricao:
      "Extrato e termo agora contam a mesma história em Fases, Documentos e Pendências: se a data/nº está no cadastro mas falta o PDF (ou o contrário), as três telas avisam. O alerta de vigência some quando o repasse foi pago dentro da vigência do termo. Em execução direta, a fase Encerramento já aparece concluída quando a emenda é marcada como cumprida.",
  },
  {
    data: "2026-12-03",
    titulo: "Emenda cumprida: faixa verde também em Financeiro",
    descricao:
      "A faixa verde de emenda cumprida agora aparece também na aba Financeiro do painel. Ao concluir uma emenda como cumprida, o painel volta sozinho para o Resumo, com o balanço do que foi feito.",
  },
  {
    data: "2026-12-03",
    titulo: "Emendas: a etapa agora acompanha sempre os dados",
    descricao:
      "Corrigimos emendas que apareciam em uma etapa na lista e no portal (por exemplo, \"Processo de compra\") e em outra no Financeiro e nas Fases (paga). A etapa passa a avançar sozinha quando há empenho e pagamento totais, número do termo ou processo do Compras vinculado, de onde quer que o dado venha.",
  },
  {
    data: "2026-12-03",
    titulo: "Emendas: empenho acima do valor, pagamento sem número e nº da nota fiscal",
    descricao:
      "Ao lançar um empenho que passa do valor da emenda, o gestor agora informa ali mesmo a fonte de recurso que cobre o excesso (antes ela só podia ser informada depois, e o empenho era barrado). O número do documento deixou de ser cobrado nos pagamentos. Em Documentos, cada nota fiscal mostra o número da nota ao lado do nome do arquivo, para achar a certa quando há várias.",
  },
  {
    data: "2026-12-02",
    titulo: "Frotas: duas OC e duas NF por manutenção, com ISS retido",
    descricao:
      "Quando o orçamento se divide em peças e serviço, a manutenção aceita uma segunda OC e uma segunda NF, cada par marcado como peças ou serviço. O alerta de \"NF acima da OC\" compara par a par. Na NF de serviço dá para informar o ISS retido (valor livre): a NF vem líquida, a OC não tem o desconto, então o ISS entra na comparação e não gera divergência falsa. O percentual padrão de ISS fica em Configurações › Limites dos alertas e só sugere o valor.",
  },
  {
    data: "2026-12-02",
    titulo: "Prévia de exportação sempre à frente da tela",
    descricao:
      "A janela de prévia antes de baixar uma exportação (Feedback, listas e relatórios) estava aparecendo atrás do texto da página em algumas telas. Agora ela abre por cima de tudo.",
  },
  {
    data: "2026-12-02",
    titulo: "Pendências explicadas ao passar o mouse e selo de cumprida sob a etapa",
    descricao:
      "Na lista de Emendas, ao passar o mouse sobre o selo vermelho de pendências abre uma caixa com cada pendência, a gravidade e a explicação. O selo verde de \"Cumprida\" passou para o canto direito da linha, logo abaixo da etapa (Paga), onde chama mais atenção.",
  },
  {
    data: "2026-12-02",
    titulo: "Emenda cumprida ganha destaque verde",
    descricao:
      "Emendas cumpridas (repasse feito ou execução comprovada) aparecem com barra e selo verdes na lista e com uma faixa no Resumo, com a data e a observação do encerramento. A faixa entra com um pequeno movimento só na primeira vez que você abre a emenda na sessão. Estar em acompanhamento não tira o destaque: o repasse foi feito.",
  },
  {
    data: "2026-12-02",
    titulo: "Atesto só com a emenda paga, aviso de saldos e emendas novas no acompanhamento",
    descricao:
      "O atesto da execução direta só é liberado quando a emenda está totalmente paga e a soma das notas conferidas é igual ao valor pago. Ao gerar o atesto, um aviso lembra dos saldos (sem empenhar ou empenhado e não pago) que ainda pedem ação. Emendas que acabaram de entrar em Em acompanhamento ganham o selo \"Nova\" na lista e um contador no menu por 14 dias. E o selo do beneficiário não repete mais o tipo (OSC a OSC) nem o \"Saúde\".",
  },
  {
    data: "2026-12-02",
    titulo: "Notas fiscais em lote, conferência melhor e CNPJ com máscara",
    descricao:
      "Dá para escolher várias notas fiscais de uma vez. A leitura da nota ficou mais completa (inclusive nota escaneada) e avisa quando o total das notas não bate com o valor da emenda. No encerramento, a justificativa só é opcional quando a emenda foi cumprida por inteiro; sobra, devolução, restos a pagar ou não cumprimento exigem justificativa. Todo campo de CNPJ ou CPF agora formata sozinho e não aceita número a mais nem a menos.",
  },
  {
    data: "2026-12-02",
    titulo: "Emenda de repasse encerra sem a prestação de contas",
    descricao:
      "Ao encerrar uma emenda de repasse (OSC ou ente) como cumprida, a plataforma não exige mais a prestação de contas: ela é feita depois e acompanhada na aba Em acompanhamento. A execução direta continua exigindo nota fiscal e atesto.",
  },
  {
    data: "2026-12-02",
    titulo: "Prévia antes de exportar",
    descricao:
      "Em todos os botões de exportar (Excel, PDF, CSV e ZIP) agora abre uma prévia do arquivo: páginas do PDF, tabela da planilha ou lista do ZIP. Confira e clique em “Baixar”, ou cancele. O arquivo baixado é exatamente o que você viu.",
  },
  {
    data: "2026-12-02",
    titulo: "Devolver documento direto da tela de análise",
    descricao:
      "Na tela “Tratar e publicar” há o botão “Devolver a quem enviou”: informe o motivo e o documento volta sem precisar passar por Aprovações. O aviso no sino de quem enviou agora abre a aba Documentação da emenda, e não o resumo.",
  },
  {
    data: "2026-12-02",
    titulo: "Emendas: PDFs de habilitação são comprimidos antes de ir para o Drive",
    descricao:
      "Ao enviar um documento de habilitação com mais de 5 MB, o PDF é comprimido no próprio navegador (começando pela melhor nitidez) até caber em cerca de 5 MB, para gastar menos espaço do Drive. Se o arquivo já tem 5 MB ou menos, sobe como está. A tela mostra de quanto para quanto ficou. Em PDF digital, a compressão transforma as páginas em imagem, e o texto deixa de ser selecionável.",
  },
  {
    data: "2026-12-01",
    titulo: "Emendas: pasta própria no Drive para a habilitação",
    descricao:
      "Os documentos da sub-aba Habilitação agora vão para uma pasta própria no Drive, \"Habilitação (interna)\", organizada por ano e secretaria e criada automaticamente no primeiro envio. São documentos internos, sem tarja. Por enquanto eles não impedem a conclusão da emenda nem a prestação de contas: as fases \"Documentação\" e \"Pareceres\" aparecem na linha do tempo, mas não travam nada.",
  },
  {
    data: "2026-12-01",
    titulo: "Emendas: Painel reorganizado",
    descricao:
      "A régua da meta legal do exercício agora fica dentro do cartão principal azul, logo abaixo das situações das emendas, e o quadro de emendas por fase continua ao lado do gráfico de ritmo.",
  },
  {
    data: "2026-12-01",
    titulo: "Emendas: sub-aba Habilitação e aprovações agrupadas por emenda",
    descricao:
      "Na aba Documentos das emendas de OSC e de entes agora há a sub-aba \"Habilitação\", com o checklist da entidade (estatuto, certidões, conta específica, pareceres técnico e jurídico…). Cada documento enviado só fica ligado depois da conferência da gestão, em Aprovações, e as fases \"Documentação\" e \"Pareceres\" se concluem sozinhas quando todos os itens estão ligados. Em Aprovações, os documentos enviados passaram a vir agrupados por emenda. A régua da meta legal do Painel ganhou legenda.",
  },
  {
    data: "2026-12-01",
    titulo: "Emendas: plano de trabalho anexado conclui a fase do plano",
    descricao:
      "Quando o plano de trabalho está anexado à emenda, a fase \"Plano de trabalho\" passa a aparecer como concluída sozinha, como já acontecia com o termo e o extrato: se o documento está na emenda, a Prefeitura já o aprovou.",
  },
  {
    data: "2026-12-01",
    titulo: "Emendas: Painel em três degraus e pagamento parcial antes do extrato",
    descricao:
      "O Painel das Emendas agora se lê de cima para baixo: uma frase com a situação da meta legal, o cartão do dinheiro (uma régua com pagas, pagas em parte, empenhadas e sem empenho) ao lado de \"O que fazer agora\", e a meta legal numa régua só, com as marcas do limite de restos a pagar e da obrigação legal. Também passou a valer a regra do extrato: pagamento feito antes da publicação do extrato, mesmo parcial, aparece como \"datas fora de ordem\", porque o termo precisa ser saneado.",
  },
  {
    data: "2026-12-01",
    titulo: "Emendas: Panorama, lista e menu mais limpos",
    descricao:
      "No Panorama, os cartões de cada grupo agora preenchem a largura sem deixar espaços em branco, e as emendas ainda não encerradas mostram em que ponto do dinheiro estão (paga, paga em parte, empenhada ou sem empenho) em vez de repetir \"sem situação definida\" em todas as linhas; a situação definida aparece quando o gestor encerra a emenda. Na lista de Emendas, os indicadores do alto não cortam mais o texto e as etiquetas repetidas (OSC duas vezes, Saúde junto de Saúde/SUS) saíram. Na aba Documentos, o bloco de notas fiscais só aparece quando há nota para conferir. E quem só consulta não vê mais o item \"Minhas propostas\" no menu.",
  },
  {
    data: "2026-12-01",
    titulo: "Portal: plano de trabalho e relatório de gestão do Drive passam a contar",
    descricao:
      "A verificação do Portal público só olhava o cadastro antigo de documentos e ignorava os planos de trabalho, relatórios de gestão e anuências do SUS anexados pelo Drive. Por isso ela acusava, por exemplo, mais de 100 repasses sem plano quando só 39 realmente não têm. Agora o Portal usa os mesmos documentos que Pendências e Conformidade, e o alerta some assim que o documento é anexado.",
  },
  {
    data: "2026-11-30",
    titulo: "Emendas: nota fiscal e atesto só ficam anexados depois da conferência",
    descricao:
      "Em emendas de execução direta, a nota fiscal e o atesto assinado, mesmo quando enviados pela própria gestão, passam pela tela de Aprovações, como o termo de fomento. Na nota, a gestão confere os dados lidos do PDF (número, emissão, valor, fornecedor e CNPJ) e só ao aprovar ela passa a fazer parte da emenda e a contar para liberar o atesto. O atesto assinado também só é aprovado se ele já puder ser gerado.",
  },
  {
    data: "2026-11-30",
    titulo: "Emendas: o atesto só entra depois da nota fiscal",
    descricao:
      "Em emendas de execução direta, o botão de enviar o atesto assinado, na área de documentos internos, fica bloqueado até haver ao menos uma nota fiscal anexada e conferida (que é quando a plataforma libera gerar o atesto). A regra também vale no servidor, não só na tela.",
  },
  {
    data: "2026-11-30",
    titulo: "Emendas: cartões de Vereadores e Secretarias iguais, com legenda de cores",
    descricao:
      "Em Emendas, as abas Vereadores e Secretarias agora têm o mesmo desenho: o cartão inteiro é o link (Secretarias abre a página da secretaria, como a do vereador). A barra de cada cartão mostra, em cores, o valor das emendas pagas, pagas em parte, empenhadas sem pagamento e sem empenho, com uma legenda discreta acima. Ao deixar o mouse parado sobre um cartão por um instante, abre uma caixa com as quantidades e os valores de cada situação. No Painel, a régua colorida do exercício agora mostra as quatro situações (pagas, pagas em parte, empenhadas sem pagamento e sem empenho), com as mesmas cores dos números logo abaixo.",
  },
  {
    data: "2026-11-30",
    titulo: "Emendas de repasse: nova fase Relatório de gestão",
    descricao:
      "Entre Execução e monitoramento e Prestação de contas, os fluxos de repasse (entidades e entes) ganharam a fase Relatório de gestão, com um “?” explicando a diferença entre o relatório técnico de monitoramento, o relatório da entidade e a publicação anual exigida pelo TCE-MG.",
  },
  {
    data: "2026-11-30",
    titulo: "Emendas: aviso antecipado dos prazos das parcerias",
    descricao:
      "Em Configurações de Emendas → Avisos de prazos, o gestor define quantos dias antes (padrão 30) a plataforma avisa, no sino, o início da execução e monitoramento e o prazo da prestação de contas de cada parceria de repasse. A conferência é diária, às 8h, e cada prazo é avisado uma só vez.",
  },
  {
    data: "2026-11-30",
    titulo: "Emendas de execução direta: várias notas fiscais e atesto pronto para assinatura",
    descricao:
      "Na aba Documentação, depois de anexar uma nota fiscal já dá para anexar outra (a execução pode ter várias). A plataforma lê cada nota, você confere os dados e o botão “Gerar atesto” libera o PDF no papel timbrado da Administração, com os dados da emenda, do vereador e as notas relacionadas. A assinatura é do secretário da pasta da emenda, sem o nome impresso. Sem nota anexada e conferida o atesto não é gerado. Nas emendas de repasse, as fases Execução e monitoramento e Prestação de contas ganharam um “?” com os prazos da lei.",
  },
  {
    data: "2026-11-30",
    titulo: "Emendas: nova aba Em acompanhamento para as parcerias de repasse",
    descricao:
      "Depois que o repasse é encerrado na aba Financeiro, a parceria continua aberta para execução, monitoramento e prestação de contas. A nova aba reúne essas parcerias de todos os exercícios (as de 2026 seguem lá em 2027), mostra em que momento cada uma está e quantos dias faltam para o próximo prazo. Na aba Parceria da emenda, o gestor registra a prestação de contas: entregue, em análise, aprovada ou rejeitada (com a devolução e as providências).",
  },
  {
    data: "2026-11-29",
    titulo: "Emendas: documentação em ordem para prestar contas, concluir e conciliar",
    descricao:
      "A prestação de contas só pode ser anexada depois que todas as fases anteriores da emenda estiverem cumpridas. Para concluir a emenda ou conciliar valores, a documentação precisa estar completa (documentos exigidos por lei e os de comprovação do cumprimento). Nota fiscal e atesto agora aparecem em todas as emendas; a lista mostra o que falta e por que algo está bloqueado.",
  },
  {
    data: "2026-11-29",
    titulo: "Emendas: tratar e publicar documentos na plataforma",
    descricao:
      "Quando a secretaria envia um termo, plano ou extrato, o gestor abre Aprovações → “Tratar e publicar”: confere todas as páginas, a plataforma sugere as tarjas de CPF, RG, telefone e e-mail, o gestor ajusta, confere o PDF final e publica. A cópia tratada vai para a pasta Publicada do Drive e o portal da transparência a abre pela plataforma; o original continua guardado, sem acesso público. Extrato do jornal oficial pode ser publicado sem tarja, mediante confirmação.",
  },
  {
    data: "2026-11-29",
    titulo: "Documentos: pastas por módulo e troca de conta do Drive com backup",
    descricao:
      "O Drive agora tem uma pasta para cada módulo (Emendas, Frotas, Imóveis), que o administrador pode renomear ou trocar em Configurações → Documentos. Ao conectar outra conta do Google, a plataforma pergunta se é para manter os dados (baixa um backup em ZIP e depois importa na conta nova, nas pastas certas) ou recomeçar do zero (os envios antigos ficam no histórico como “Conta anterior”).",
  },
  {
    data: "2026-11-29",
    titulo: "Emendas: abrir e trocar de emenda ficou mais rápido",
    descricao:
      "O painel da emenda não mostra mais, por um instante, os dados da emenda anterior, e uma emenda já aberta volta na hora. Passar o mouse sobre uma linha já adianta a leitura. A plataforma toda também ficou mais leve a cada clique: a conferência do login deixou de consultar o servidor em toda navegação.",
  },
  {
    data: "2026-11-28",
    titulo: "Documentos: envio direto para o Google Drive",
    descricao:
      "Em Configurações → Documentos o administrador conecta o Google Drive e escolhe uma pasta; a plataforma cria sozinha as pastas Originais, Publicada e Internos. Na aba Documentação da emenda, quem tem permissão envia o PDF e ele vai direto para o Drive, com nome padrão. Gestores e o administrador aprovam em Aprovações; a análise com compressão e tarja dos documentos públicos chega na próxima etapa. Quem envia e quem aprova é configurável por pessoa.",
  },
  {
    data: "2026-11-27",
    titulo: "Emendas: nota fiscal e atesto para concluir",
    descricao:
      "Na execução direta, marcar a emenda como cumprida (inclusive com economia) pede dois links: nota fiscal e atesto de recebimento. Cada campo tem um \"?\" explicando.",
  },
  {
    data: "2026-11-26",
    titulo: "Pendências e Conformidade: escolha as colunas da exportação",
    descricao:
      "No menu Exportar de Pendências e de Conformidade há \"Escolher colunas…\": desmarque o que não quer na lista do Excel e do PDF. A escolha fica guardada neste navegador.",
  },
  {
    data: "2026-11-26",
    titulo: "Panorama: escolha as colunas do Excel",
    descricao:
      "No menu Exportar do Panorama da execução há \"Escolher colunas…\": desmarque o que não quer na aba \"Por emenda\" do Excel. A escolha fica guardada neste navegador.",
  },
  {
    data: "2026-11-26",
    titulo: "Imóveis: escolha as colunas das exportações",
    descricao:
      "No menu Exportar de Imóveis e Consumo há agora \"Escolher colunas…\": desmarque o que não quer nos arquivos (Excel, PDF e CSV). A escolha fica guardada na sua conta, igual ao Frotas.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: escolha as colunas dos relatórios direto no menu Exportar",
    descricao:
      "No menu Exportar da lista de Emendas, \"Escolher colunas…\" abre uma janela com todas as colunas disponíveis (identificação, financeiro, orçamento e parceria). O que você marcar vale para o PDF da lista e para o Excel, fica guardado neste navegador e \"Voltar ao padrão\" desfaz. Sem escolha, o PDF traz o resumo e o Excel traz tudo.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: lista em PDF e Excel agora mostram o saldo e os restos de empenho",
    descricao:
      "A lista exportada (PDF da lista e Excel) trazia só Valor, Empenhado e Pago, então emendas totalmente pagas com saldo não empenhado ou empenho sem pagar pareciam sem pendência. Agora saem também: Sem empenhar (saldo), Empenho não pago (restos), Acima da emenda e a Situação da execução (cumprida, com economia, restos a pagar, saldo registrado, anulação solicitada). O Excel ainda traz as datas do saldo registrado e da anulação e a fonte do excesso.",
  },
  {
    data: "2026-11-26",
    titulo: "Alça entre a lista e o detalhe, Expandir em todos os módulos e telas sem faixa vazia",
    descricao:
      "Com um item aberto, a alça entre a lista e o detalhe (arraste, setinhas ou teclado) dá mais espaço a um dos dois, e a escolha fica guardada. O botão Expandir, que já existia nas Emendas, passou a existir em todos os módulos com detalhe (Frotas, Imóveis, Compras, Requerimentos); Esc volta. No Compras, as telas de trabalho agora vão até o pé da janela, sem a faixa vazia embaixo, e o conteúdo do detalhe se reorganiza em 1, 2 ou 3 colunas conforme a largura.",
  },
  {
    data: "2026-11-26",
    titulo: "Conformidade: repasse com termo cumpre o item \"instrumento e processo\"",
    descricao:
      "No item VIII do art. 7º, o número do processo administrativo é o mesmo do termo; por isso, repasse com o número do termo informado deixa de aparecer como faltando o processo.",
  },
  {
    data: "2026-11-26",
    titulo: "Conformidade: \"Objeto detalhado\" deixou de aparecer como faltando em emendas com descrição",
    descricao:
      "A verificação do item III (objeto detalhado) não estava lendo a descrição da emenda, só o objeto resumido, e marcava como incompleta até emenda com descrição completa (como a nº 12). Agora a descrição é considerada em todas as emendas.",
  },
  {
    data: "2026-11-26",
    titulo: "Exportar a lista filtrada em Conformidade, Pendências, Frotas e Imóveis",
    descricao:
      "Conformidade ganhou Excel e PDF da lista que está na tela (com os filtros dos gráficos e a busca); Pendências ganhou PDF da lista; as listas de Frotas e Imóveis têm \"Lista filtrada (CSV)\", que baixa exatamente o que está na tela. No gráfico de motivos das Pendências, os itens da publicidade aparecem como na Conformidade (\"Art. 7º, XIV · Gestor responsável\"), sem repetir \"Publicidade incompleta\".",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: números do Painel mais alinhados",
    descricao:
      "Os cartões do resumo do exercício e dos limites da lei passaram a alinhar rótulo, valor e nota nas mesmas linhas, e o quadro \"Precisa da sua atenção\" ficou mais estreito para dar espaço a eles.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: valor exato nos números abreviados",
    descricao:
      "No Painel, os valores abreviados (como R$ 5,16 mi) mostram o valor exato em reais numa caixa ao deixar o mouse parado sobre eles.",
  },
  {
    data: "2026-11-26",
    titulo: "Caixas de detalhes no Painel de Emendas",
    descricao:
      "Os cartões do resumo do exercício e os limites da lei agora abrem uma caixa com a explicação do valor ao deixar o mouse parado sobre eles. A caixa de informações passou a esperar 1,5 segundo.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: aprovado × obrigação legal no Painel",
    descricao:
      "O Painel passou a mostrar lado a lado a obrigação legal (2% da RCL), o valor aprovado pelos vereadores (total das emendas) e a diferença entre os dois, acima ou abaixo, sem presumir qual dos dois está certo.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: teto legal e valor aprovado pela Câmara",
    descricao:
      "O teto das emendas (2% da RCL) aparece como a obrigação legal, e o valor efetivamente aprovado pela Câmara é informado à parte em Configurações › Exercício, podendo passar do teto. O Painel usa o aprovado como base e mostra quanto passa do teto, o limite de restos a pagar (0,5% da RCL) e o mínimo que falta pagar.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: limites legais do exercício nas Configurações",
    descricao:
      "Em Configurações › Exercício há um quadro com os limites da lei de cada ano: % do teto das emendas e % máximo de restos a pagar (sobre a RCL), RCL e valor aprovado, com as contas na hora. O Painel passa a mostrar o quanto pode ficar em restos a pagar e o mínimo que ainda falta pagar para ficar dentro da lei.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: mínimo a pagar para o limite de restos a pagar",
    descricao:
      "O Painel das Emendas ganhou o cartão do mínimo que ainda falta pagar para que os restos a pagar fiquem dentro do teto do exercício. O teto é informado em Configurações › Exercício; sem ele, o cartão avisa que o limite não foi informado.",
  },
  {
    data: "2026-11-26",
    titulo: "Emendas: meta legal do exercício no Painel",
    descricao:
      "No cartão escuro do Painel das Emendas, os valores agora mostram o aprovado, o pago, o que está em restos a pagar (empenhado e não pago, dentro da lei), o que falta empenhar e o que falta pagar. Os cartões ficam translúcidos em verde ou vermelho, e uma faixa avisa se a meta legal foi atingida.",
  },
  {
    data: "2026-11-23",
    titulo: "Permissão \"Alterar prazos\" no painel",
    descricao:
      "O painel de permissões do Compras ganhou \"Alterar prazos\" (grupo Processos). Conceda a um servidor para ele editar o prazo das atribuições em aberto do próprio setor, ou retire de uma coordenação. No Compras, quem recebe a permissão passa a ver o bloco \"Prazo\" no processo.",
  },
  {
    data: "2026-11-23",
    titulo: "Permissões de Licitações no painel",
    descricao:
      "No painel de permissões do Compras há agora o grupo Licitações: \"Atuar em processos de Licitações\" (desmarcar retira a atuação da coordenação ou do servidor) e \"Servidor atua depois da publicação do edital\" (libera o limite que o servidor tem hoje). Valem de verdade no banco e na tela do Compras.",
  },
  {
    data: "2026-11-23",
    titulo: "Permissão \"Criar processos\" no Compras",
    descricao:
      "No painel de permissões do Compras (Usuários e acessos → Editar) há agora \"Criar processos\", que vale de verdade no Compras: conceda a quem não é diretor nem coordenação de Compras, ou retire de quem teria pelo perfil. O selo \"já vem do perfil\" mostra quando a pessoa já tem a permissão sem ajuste avulso.",
  },
  {
    data: "2026-11-23",
    titulo: "Permissões do Compras num painel só",
    descricao:
      "Em Usuários e acessos → Editar, as permissões do Compras (contratos, obras e concorrência, logs) ficam num painel agrupado por assunto, com o nome da pessoa e o módulo sempre visíveis no topo enquanto você rola. Há modelos prontos (ex.: Contratos — gestão) e o botão Salvar mostra quantas mudanças estão pendentes. Quem pede editar contratos ganha ver contratos junto.",
  },
  {
    data: "2026-11-23",
    titulo: "Contratos: liberar a leitura sem mexer no banco",
    descricao:
      "Ao conceder ou editar o acesso ao Compras, o formulário agora traz \"Ver contratos\" e \"Editar contratos\" (a leitura já vem marcada para os perfis do setor de Contratos). Em Usuários e acessos, quem é do setor de Contratos e ainda não vê nenhum contrato ganha o aviso \"Liberar leitura\" na própria linha, e há um botão \"Liberar leitura a todos\" para o setor inteiro de uma vez.",
  },
  {
    data: "2026-11-23",
    titulo: "Permissões de Contratos pelo Hub",
    descricao:
      "Em Configurações → Usuários e acessos → Editar, quem tem conta no Compras ganhou o bloco \"Contratos (no Compras)\", com \"Ver contratos\" e \"Editar contratos\". O perfil do setor de Contratos sozinho não mostra os contratos: é a permissão \"ver\" que libera. Ao conceder o perfil de servidor ou coordenador de Contratos, a permissão de ver já vem marcada.",
  },
  {
    data: "2026-11-23",
    titulo: "Emendas: exportação fiel aos filtros e PDF com gráficos para apresentar",
    descricao:
      "Os arquivos exportados agora saem com exatamente as emendas que a tela mostra: o PDF e o Excel da lista levam todos os filtros (inclusive pendência, tipo de beneficiário, busca e ordem) e o cartão escolhido no Panorama. O cabeçalho informa os filtros aplicados e a quantidade de emendas (ex.: \"41 emendas, de 215 no exercício\"). Novo: \"PDF com gráficos\" na lista e no Panorama, e botão Exportar em Vereadores e Secretarias (PDF para apresentação só com gráficos, PDF completo e Excel), com gráficos nítidos para mostrar ao prefeito.",
  },
  {
    data: "2026-11-19",
    titulo: "Emendas e Pendências: o scroll do mouse funciona sobre os gráficos",
    descricao:
      "A lista ao lado da pizza deixou de ter rolagem própria, que prendia o scroll do mouse. Agora ela mostra os 7 primeiros itens e um botão \"Ver todos\" abre o resto; a página rola normalmente em qualquer ponto e os cliques nos filtros continuam iguais.",
  },
  {
    data: "2026-11-24",
    titulo: "Boas-vindas ao novo design e tutoriais atualizados",
    descricao:
      "No primeiro acesso depois da mudança, cada pessoa vê uma tela de boas-vindas (uma única vez, em qualquer navegador) mostrando o que é novo: menu lateral, gráficos que filtram a lista, resumo ao lado da lista, caixas de informação ao passar o mouse e os ajustes de zoom e modo escuro. Os tutoriais (botão “?” no alto) ganharam passos sobre isso, em todos os módulos. O Compras também ganhou o Início como painel de abertura e o menu lateral no mesmo padrão dos demais módulos, e a navegação ficou mais rápida.",
  },
  {
    data: "2026-11-23",
    titulo: "Compras e Licitações no padrão dos demais módulos",
    descricao:
      "O Compras ganhou o visual dos módulos da Central. O Início abre com um cartão do total em andamento e a barra do semáforo (clique numa faixa para ver só aqueles processos) e uma lista “Precisa da sua atenção”. Processos e Contratos viraram áreas de trabalho: gráficos à esquerda que também são filtros (prazo, setor, fase, responsável, situação, vencimento mês a mês…), a lista no meio e, ao escolher um item, o detalhe ao lado — o mesmo de antes, com as ações do ciclo do seu perfil, a edição, a linha do tempo, a conversa e os termos aditivos. Os links antigos (do painel, do sino e dos favoritos) continuam funcionando. Concluídos seguem escondidos por padrão e a ordem continua “mais recentes primeiro”. A barra lateral ficou clara, no mesmo lugar e com os mesmos itens. Relatórios, Configurações, Logs e Minha conta ganharam títulos e abas no mesmo padrão, e os filtros de Logs e dos relatórios de Produtividade e Desempenho agora aplicam na hora, sem botão “Filtrar”. A opção “Detalhe do processo: folha ou linha” saiu de Minha conta, porque o detalhe agora fica sempre ao lado da lista (no celular abre como folha).",
  },
  {
    data: "2026-11-22",
    titulo: "Requerimentos no padrão dos demais módulos, com os prazos à vista",
    descricao:
      "A tela de Requerimentos da Câmara agora funciona como Emendas, Frotas e Imóveis: dois gráficos à esquerda que também são filtros (quando vence — atrasados, até 3 dias, até 7, até 15 —, quem ainda deve resposta, situação, secretaria e vereador), a lista no meio e, ao escolher um requerimento, o detalhe ao lado com as mesmas ações de antes (distribuir, ciência, responder, prorrogar, enviar à Câmara, anular). A lista abre pelos mais urgentes, cada linha mostra o prazo (“Atrasado há 3 dias”, “Vence hoje”, “5 dias”) numa faixa colorida, e quatro números no alto dizem o que fazer: atrasados, vencem em 7 dias, a distribuir e prontos para devolver. O botão Exportar leva os filtros, a busca e a ordem da tela. De carona, no celular a folha de detalhe das áreas de trabalho (Emendas, Frotas e Imóveis) volta a abrir ocupando a tela e os números do alto ficam em duas colunas.",
  },
  {
    data: "2026-11-22",
    titulo: "Frotas e Imóveis: navegação mais rápida e menu que responde ao clique",
    descricao:
      "Trocar de tela em Frotas e em Imóveis e Consumo ficou mais ágil: os dados que várias telas usam passam a ser guardados por um minuto (o que você grava aparece na hora, sem esperar), o selo do menu deixou de carregar tabelas inteiras e o carregamento das tabelas grandes (como as contas de água e luz) acontece em paralelo. Depois de salvar, a tela não é mais refeita duas vezes. No menu, o item clicado acende e mostra um ponto pulsando enquanto a tela nova chega, e as listas e páginas de importação mostram um esqueleto parecido com a tela de verdade enquanto carregam.",
  },
  {
    data: "2026-11-22",
    titulo: "Frotas e Imóveis: listas com gráficos que filtram e resumo ao lado",
    descricao:
      "Manutenção, Veículos e Combustível (Frotas) e Imóveis, Pendências e Entregas (Imóveis) agora funcionam como as Emendas: dois gráficos à esquerda que também são filtros (clique numa fatia ou linha), a lista no meio e, ao escolher um item, um resumo ao lado só para consulta, com o botão “Abrir e editar” para a página do item. Os filtros acompanham o endereço da página e são lembrados ao voltar de uma edição; os links dos painéis continuam funcionando. Água, Luz e Vencimentos ganharam um visual mais enxuto, sem painel lateral: faixa de indicadores, gráfico mensal que preenche o cartão e tabela com cabeçalho fixo. De carona, os campos de seleção do modo escuro ficaram legíveis.",
  },
  {
    data: "2026-11-22",
    titulo: "Novo painel de abertura em Frotas e em Imóveis e Consumo",
    descricao:
      "A primeira tela dos dois módulos virou um painel de comando. Em Frotas: quanto dinheiro está parado em cada etapa da manutenção, o tempo médio parado, as NFs de combustível em andamento, a quinzena anterior, o que precisa de atenção (NF acima da OC, veículos acima do limite do valor FIPE, secretarias sem NF…), gasto por mês, manutenção × valor do veículo e os últimos movimentos. Em Imóveis e Consumo: gasto do mês em aluguel, luz e água comparado com a média, o que precisa de atenção, contas lançadas e onde faltam, contratos, entregas em andamento, gasto dos últimos 12 meses, ranking por secretaria, contas fora do padrão e o que vence nas próximas semanas. Todo número leva à lista já filtrada, e passar o mouse mostra os detalhes.",
  },
  {
    data: "2026-11-22",
    titulo: "Frotas e Imóveis e Consumo ganham o visual novo do módulo Emendas",
    descricao:
      "Os dois módulos agora têm a barra lateral recolhível (com selos de pendência e a tecla “[” para recolher), cartões em vidro, entrada suave das telas, rolagem suave e as mesmas telas de erro, página não encontrada, sem internet e carregamento lento do módulo Emendas. As frases explicativas embaixo dos títulos saíram para dar mais espaço aos dados. Em telas estreitas continua a faixa de abas de sempre. Os painéis de abertura e as listas com painel lateral de cada módulo vêm nas próximas etapas.",
  },
  {
    data: "2026-11-22",
    titulo: "Confirmações e avisos agora aparecem num cartão no centro da tela",
    descricao:
      "Excluir, apagar, cancelar, desfazer, remover e bloquear passaram a pedir confirmação num cartão no centro da tela, com o fundo escurecido, no lugar da caixa do navegador. Quando é preciso justificar (excluir lançamento, desfazer andamento, excluir emenda), o campo de texto está no próprio cartão, com a contagem de caracteres. Esc ou o clique no fundo cancelam. Vale para Emendas, Frotas, Imóveis e Configurações. No painel da emenda, o fluxo de fases ficou numa linha só e o triângulo de alerta agora mostra, ao deixar o mouse parado, qual é o problema.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: novo Painel de abertura, com o que importa à vista",
    descricao:
      "O Painel do módulo virou uma tela de comando. No alto, o total indicado partido em pago, empenhado a pagar e sem empenhar, com a situação das emendas, o ritmo de pagamento necessário até 31/12 e a régua do exercício. Ao lado, “Precisa da sua atenção”: pendências graves, divulgação incompleta, propostas a aprovar, emendas paradas, restos a pagar e relatórios a vencer, cada um com a quantidade e um clique para a tela já filtrada. Abaixo, um cartão por tipo de execução, o ritmo dos pagamentos no ano com a meta, onde as emendas estão no fluxo, a execução por vereador, a Saúde e as secretarias, os últimos lançamentos e o que vence nas próximas semanas. A comparação com outro exercício continua no fim da tela.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: caixa de informações abre depois de 1 segundo e também no título da emenda",
    descricao:
      "A caixa que aparece ao deixar o mouse parado sobre um dado agora espera 1 segundo (antes, meio segundo), para não aparecer sem querer. Ela também abre sobre o título da emenda: na lista mostra os valores e as etapas, e no painel da emenda mostra o objeto completo, o beneficiário, a secretaria e o vereador.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: botão de ação do painel da emenda ficou menor e subiu para o canto",
    descricao:
      "“Registrar andamento” e “Lançar movimento” deixaram de ocupar uma linha inteira abaixo das abas, principalmente em notebooks. Agora são um botão pequeno (“+ Andamento” e “+ Movimento”) no canto do cabeçalho do painel, ao lado de Expandir e Fechar, e o espaço que ele ocupava vai para os dados.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: telas de erro, sem internet e carregamento lento; rolagem que desacelera",
    descricao:
      "Quando uma tela de Emendas dá erro, agora aparece um aviso claro com o código para copiar, “Tentar de novo” e o caminho de volta, com o menu e o cabeçalho no lugar. Se a conexão cair com a tela aberta, um aviso no topo avisa que gravar pode falhar e some sozinho quando a internet volta; sem internet ao abrir, a tela diz isso em vez de um erro genérico. Emenda inexistente ou de outra secretaria tem página própria, e o carregamento lento ganhou uma linha de progresso e avisos depois de 3 s e de 10 s. A lista de emendas agora desacelera suavemente até a linha mais próxima quando você para de rolar, e uma margem com degradê no fim impede que palavras sejam cortadas na borda do painel.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: botão “Limpar filtros” e rolagem das listas sem trancos",
    descricao:
      "No alto da área de gráficos de Emendas, Pendências, Conformidade e Panorama há agora um botão discreto “Limpar filtros” (apagado enquanto não há filtro, com a contagem quando há). O ajuste das linhas ao parar de rolar ficou mais leve: só encaixa quando a rolagem para perto do início de uma linha, em vez de puxar a cada giro da roda.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: navegação mais rápida e fluida",
    descricao:
      "Abrir e fechar o painel da emenda ao lado da lista, trocar de emenda e mudar de aba ficou bem mais suave: o deslizar das colunas é mais curto (0,4 s) e não trava mais, a lista de mais de 200 emendas só desenha o que está na tela, escolher uma emenda não refaz mais os gráficos nem as outras linhas, e as animações de entrada das telas ficaram mais curtas.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: rolagem suave, sem linhas cortadas",
    descricao:
      "As listas de Emendas, Pendências, Conformidade e Panorama, os gráficos, o painel de gráficos e o painel da emenda agora rolam deslizando, e a lista sempre para com uma linha inteira no topo, sem item cortado ao meio. Quem prefere menos movimento no sistema continua com a rolagem normal.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: telas mais enxutas e gráficos da Conformidade que se ajustam à tela",
    descricao:
      "As frases explicativas embaixo dos títulos saíram das telas de Emendas (Pendências, Panorama, Aprovações, Relatórios, Configurações, Portal público e outras), dando mais espaço aos dados. Na Conformidade, a base legal fica na linha do título e o “Como usar” abre num quadro curto. O painel de gráficos da esquerda agora rola por dentro quando a tela é baixa, em vez de cortar o segundo gráfico; vale também para Emendas e Pendências.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: caixas de informações nos indicadores e gráficos, e botão de voltar ao topo",
    descricao:
      "A caixa clara que já aparecia na barra de fases da lista agora aparece também nos dados consolidados: indicadores (Emendas, Indicado, Empenhado, Pago, andamento médio e a barra de execução), linhas e fatias dos gráficos de Emendas, Pendências e Conformidade, cartões do Panorama, cartões e linhas por vereador do Painel, e as fases e a barra financeira do Resumo no painel da emenda. Ela só abre depois de uma pequena pausa com o mouse parado, então não pipoca enquanto você atravessa a tela. As listas de Emendas, Pendências, Conformidade e Panorama ganharam um botão discreto de voltar ao topo, que aparece depois de rolar.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: Conformidade na área de trabalho, Pendências com dois gráficos e apagar propostas",
    descricao:
      "A tela de Conformidade passou para o mesmo padrão de Emendas, Pendências e Panorama: indicadores e dois gráficos de filtro à esquerda (item exigido, secretaria, tipo ou execução), a lista de emendas com itens a completar ao lado e os detalhes da emenda à direita, na aba Parceria. Pendências também ganhou dois gráficos combináveis (área, gravidade, assunto, motivo, secretaria, tipo ou documentos faltando). No painel da emenda, todas as abas aparecem na faixa (sem “Mais” nem o menu de três pontos) e “Corrigir cadastro” fica no cabeçalho. O fluxo de fases agrupa o Repasse em Pagamento e Execução e monitoramento em Execução e prestação, e a pendência de datas fora de ordem do repasse antes do extrato passou a indicar a saída orientada pelo Controle Interno: o despacho saneador. Em Aprovações, o gestor pode apagar propostas (uma a uma, marcadas ou todas as decididas), inclusive as em conflito, que antes ficavam presas na lista.",
  },
  {
    data: "2026-11-22",
    titulo: "Emendas: Pendências e Panorama na mesma área de trabalho, folha no celular e gravação mais rápida",
    descricao:
      "Pendências e Panorama agora seguem o mesmo padrão da lista de Emendas: o painel de gráficos ou cartões filtra, a lista responde ao lado e, ao escolher uma pendência ou emenda, os detalhes abrem à direita (Pendências abre na aba Pendências; Panorama, no Financeiro). Em telas com menos de 1024 px o detalhe abre como uma folha por cima da lista, em vez de levar para outra página. Depois de gravar um andamento ou lançamento, a emenda e a lista se atualizam na hora e o restante da tela se revalida em segundo plano. As cores do dinheiro são as mesmas em todo o módulo (indicado cinza-azulado, empenhado azul, pago verde, a pagar âmbar), e o violeta ficou só para a marca e a seleção. O botão provisório Original/Novo foi removido: o novo visual é o único. No painel da emenda saiu o botão repetido de Registrar andamento e o atalho de abrir a página inteira (há o botão Expandir).",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas: barra de fases na lista e painel da emenda com “Próximo passo”",
    descricao:
      "Na lista de Emendas, o anel de percentual deu lugar a uma barra de até seis etapas (Planejamento, Formalização, Empenho, Pagamento, Prestação de contas e Encerramento) com a frase “próximo: …”; o percentual e as etapas aparecem ao passar o mouse. No painel da emenda, o Resumo agora diz o que fazer (por exemplo, “Fechar o empenho: faltam R$ 0,60”) e traz o fluxo em linha, uma barra única do dinheiro (pago, a pagar, sem empenhar) e os dados cadastrais recolhidos. A aba Financeiro passou para o segundo lugar, Andamentos, Parceria e Histórico ficaram em “Mais”, o botão da ação principal fica no topo (Registrar andamento ou Lançar movimento) e há um botão Expandir para trabalhar com o painel em tela cheia. Os botões de remanejar e de registrar impedimento saíram do painel (remanejamento é feito em Configurações). Nos gráficos, a rosca ficou menor e os nomes não são mais cortados.",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas: painel da emenda com abas completas e resumo do andamento ao passar o mouse",
    descricao:
      "No painel que abre ao lado da lista de Emendas, o valor da emenda foi para dentro de “Execução financeira” e uma faixa de abas deu lugar ao que antes exigia abrir a emenda: Resumo, Fases, Documentação, Pendências, Financeiro, Andamentos, Parceria e Histórico, com os mesmos dados e as mesmas ações (registrar andamento ou impedimento, lançar movimento, ligar documentos). Os dados completos só são carregados na primeira vez que você abre uma aba (ou passa o mouse na faixa). O Resumo ficou com as duas colunas equilibradas, sem o grande espaço vazio. Na lista, ao passar o mouse sobre o percentual de andamento aparece uma caixa com os valores (empenhado, pago, a pagar, sem empenhar) e as etapas principais do fluxo.",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas: resumo da emenda sem rolagem longa e gráficos que se ajustam aos dados",
    descricao:
      "O resumo da emenda que abre ao lado da lista foi reorganizado para caber em notebooks: cabeçalho mais compacto, execução financeira e pendências numa coluna e o fluxo de fases na outra (quando há largura), sem a longa rolagem de antes. Nos dois gráficos de filtro, a altura de cada um passa a acompanhar a quantidade de linhas que tem (ex.: Beneficiário com poucas categorias ocupa menos espaço que Vereador com 16), e a rosca e as linhas crescem ou diminuem para preencher a área, sem faixa em branco em telas grandes e sem rolar nas pequenas.",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas: menu lateral recolhível e dois gráficos de filtro lado a lado",
    descricao:
      "O menu lateral do módulo Emendas ficou mais estreito e pode ser recolhido numa faixa só de ícones (botão no topo do menu ou a tecla [); a escolha fica lembrada. Na lista de Emendas, o cabeçalho caiu para uma linha e a área dos gráficos ganhou dois gráficos de filtro empilhados, cada um com a sua dimensão (etapa, vereador, secretaria, situação financeira…): clique numa fatia de um e veja o outro já recalculado, combinando filtros com facilidade. Os gráficos ficaram maiores e a lista, mais larga.",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas: lista em área de trabalho, sem rolar a página",
    descricao:
      "Na lista de Emendas (visual novo, telas largas) a página não rola mais: os gráficos e filtros ficam à esquerda e a lista à direita, cada um rolando por dentro, então o resultado do filtro aparece na hora ao lado. Ao clicar numa emenda, os gráficos recolhem numa faixa, a lista desliza para o lugar deles e o resumo da emenda (andamento, financeiro, fases e pendências) abre à direita. Os filtros continuam valendo (aparecem como etiquetas no topo da lista) e a faixa devolve os gráficos. Setas ↑ ↓ trocam de emenda, Esc fecha o resumo e “Abrir emenda completa” leva à página de sempre.",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas: clique na linha para abrir a emenda, e gráficos e tabelas com movimento",
    descricao:
      "Na lista de Emendas (e no Panorama e na página do vereador) basta clicar em qualquer ponto da linha para abrir a emenda; Ctrl ou Cmd + clique abre em outra aba. Ao passar o mouse, a linha acende, o título destaca e aparece uma seta. Os gráficos agora se desenham ao abrir (barras que enchem, pizza que abre fatia por fatia, curva que traça, percentual que conta), as linhas das tabelas entram em sequência, e ao passar o mouse num item do ranking ele se destaca, os outros recuam e a fatia correspondente da pizza cresce. Botões sobem levemente ao passar o mouse e afundam ao clicar. Quem prefere menos movimento no sistema operacional não vê as animações.",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas com visual novo: menu lateral, andamento em % e comparação entre anos",
    descricao:
      "O módulo Emendas ganhou um menu lateral com as seções agrupadas (em telas pequenas continua a faixa de abas), títulos e cartões no mesmo padrão em todas as abas e movimento suave ao abrir e trocar de tela. Na lista, cada emenda mostra um anel com o percentual de andamento (fases concluídas ÷ fases do tipo), a fase seguinte e dá para ordenar por maior ou menor andamento; o mesmo anel aparece no detalhe da emenda e há um indicador de andamento médio no topo da lista. No Painel há um quadro de comparação entre exercícios, que compara valor indicado, empenhado, pago e a curva de pagamentos assim que existir mais de um ano. Nada mudou nas regras, permissões e fluxos.",
  },
  {
    data: "2026-11-19",
    titulo: "Busca de emendas mostra primeiro a que você digitou",
    descricao:
      "Ao buscar na lista de Emendas e em Pendências, a emenda cujo número é exatamente o digitado aparece no topo, seguida das que começam com ele, das que o contêm e das que combinam pelo texto (objeto, beneficiário, vereador, secretaria). Escolhendo outra ordem em “Ordenar por”, a ordem escolhida vale.",
  },
  {
    data: "2026-11-19",
    titulo: "Trocar de aba nas Emendas ficou mais rápido",
    descricao:
      "Lista, Painel, Pendências, Conformidade, Panorama, Vereadores e Secretarias reaproveitam, por até 1 minuto, os dados que a aba anterior já carregou, em vez de consultar o banco do zero a cada troca. Cada pessoa tem o seu cache e continua vendo só o que as suas permissões liberam; ao gravar qualquer coisa, os dados são atualizados na hora. Uma alteração feita direto no banco pode levar até 1 minuto para aparecer.",
  },
  {
    data: "2026-11-19",
    titulo: "Emendas: filtro Beneficiário, Panorama e Conformidade mais claros",
    descricao:
      "A aba “Beneficiário” do painel da lista de Emendas voltou a mostrar as categorias (OSC, Saúde/SUS, consórcio, ente público, órgão municipal, pessoa física): a lista não trazia essa informação. O Panorama aproveita melhor a tela, com os quatro quadros lado a lado e o quadro por secretaria, vereador ou tipo em abas. A Conformidade ganhou uma explicação do que a tela faz e como usar, e as emendas mostram o nome do item que falta em vez do número romano.",
  },
  {
    data: "2026-11-19",
    titulo: "Telas de emenda e de imóvel abrem mais rápido",
    descricao:
      "Os detalhes da emenda e do imóvel passaram a buscar o que precisam de uma vez só, em vez de uma coisa depois da outra. Também ficaram mais firmes as validações dos pedidos de acesso e do login direto, e saiu código sem uso.",
  },
  {
    data: "2026-11-23",
    titulo: "Filtros iguais em toda a plataforma",
    descricao:
      "Todas as listas e painéis agora filtram do mesmo jeito: o clique responde na hora, o recorte vai para o endereço da página (dá para compartilhar o link) e, ao abrir um item e voltar, a tela reaparece com os mesmos filtros. Vale para Emendas (lista, painel, pendências e conformidade), Frotas, Imóveis e Feedback. Para limpar, use “Limpar” ou “Limpar tudo”.",
  },
  {
    data: "2026-11-23",
    titulo: "Emendas: filtros que não se perdem, painel mais claro e telas mais rápidas",
    descricao:
      "Ao abrir uma emenda e voltar, a lista de Emendas (e a de Pendências) volta com os mesmos filtros, e os cliques no gráfico respondem na hora. Os indicadores ficaram autoexplicativos: “Pago” mostra quanto vem de emendas totalmente pagas e de pagas em parte, uma legenda diz o que é pago, empenhado e sem empenho do valor indicado, e as medidas viram “Valor indicado” (valor total da emenda) e “Valor pago”. A aba que tem filtro mostra o valor escolhido, com a cor dele. A linha de filtros ativos não faz mais o gráfico pular. A navegação ficou mais rápida: voltar a uma tela já aberta é instantâneo e cada página faz uma consulta de login a menos.",
  },
  {
    data: "2026-11-22",
    titulo: "Zoom do texto em toda a plataforma",
    descricao:
      "Um botão discreto “Aa”, ao lado do modo escuro no cabeçalho, aumenta o tamanho das letras de toda a plataforma em seis passos (100% a 200%), com − e + e atalhos de teclado (+, − e 0) com o painel aberto. A escolha fica guardada neste navegador e já vem aplicada ao abrir a página. É inteligente: se a tela for estreita, o zoom é limitado ao que ainda cabe (no celular, até 125%) e volta ao valor escolhido quando a tela cresce. Nas páginas sem cabeçalho (login, portal da transparência) o botão aparece no canto inferior direito. Também dá para ajustar em Minha conta → Aparência. Também mudou o uso do espaço: na aba Emendas a caixa de filtros saiu e o painel de gráficos ficou, com todos os filtros nas abas dele (clicar numa fatia, linha ou aba filtra) e os filtros ativos em chips; em Pendências os seletores repetidos também saíram. O seletor de exercício foi para o cabeçalho, “Nova emenda” e “Exportar” foram para a linha do título, o conteúdo dos módulos ficou mais largo e as margens menores em todas as telas, sem palavras cortadas.",
  },
  {
    data: "2026-11-21",
    titulo: "Emendas: gráficos na lista, motivo das pendências e abas mais visíveis",
    descricao:
      "A aba Emendas ganhou um painel com pizza e ranking acima da lista: indicadores (emendas, valor indicado, empenhado e pago) e visões por etapa, tipo, vereador, secretaria, situação financeira, beneficiário, Saúde e pendência. Ele responde a todos os filtros que já existiam, e clicar numa fatia ou linha filtra a lista (no celular os filtros ficam recolhidos). Nas Pendências, cada assunto agora mostra o motivo exato — por exemplo, qual data está fora de ordem (pagamento antes do extrato, empenho antes do termo), quais itens da publicidade faltam, se a vigência está terminando ou encerrada —, com nova aba e filtro Motivo, chips nos cartões e no detalhe da emenda e uma aba no Excel. As abas do topo de Emendas, Frotas e Imóveis ficaram maiores, com a aba atual em destaque na cor do módulo.",
  },
  {
    data: "2026-11-20",
    titulo: "Emendas: gestor master e proteção do exercício encerrado",
    descricao:
      "O administrador da Central pode designar um gestor master (Configurações › Usuários e permissões), que passa a decidir o encerramento das emendas, a abertura e o fechamento do exercício e as importações de planilha. Enquanto nenhum for designado, todos os gestores seguem decidindo. Exercício encerrado agora é protegido: só entram pagamentos e anulações de restos a pagar; os demais lançamentos, remanejamentos e cadastros exigem reabrir o exercício.",
  },
  {
    data: "2026-11-19",
    titulo: "Emendas: assistente de exercício, ajustes pós-exequibilidade e cadastro de entidade pelo CNPJ",
    descricao:
      "Em Configurações › Exercício há um assistente que mostra o que falta para o ano estar pronto (parâmetros, vereadores, emendas aprovadas e ajustes) e permite abrir um novo exercício copiando a cota e os dados do anterior, e fechar o anterior conferindo as emendas sem situação. Em Importar, a planilha atualizada depois da análise de exequibilidade é comparada com o cadastro: só o que mudou aparece, você marca o que aplicar e cada mudança vira remanejamento com ato e motivo. No cadastro de beneficiários, \"Preencher pelo CNPJ\" traz nome, endereço, contato, representante e categoria da Receita, sem digitar.",
  },
  {
    data: "2026-11-19",
    titulo: "Emendas: seletor de exercício em todas as telas e restos a pagar no ano seguinte",
    descricao:
      "O módulo agora tem o seletor Exercício acima de todas as telas: escolher 2026 ou 2027 muda Painel, Emendas, Pendências, Panorama, Relatórios, Portal e Configurações de uma vez, e a escolha fica guardada. O Panorama da execução passou a mostrar os restos a pagar de exercícios anteriores; quando o empenho de um restos a pagar é todo pago, a emenda passa sozinha a cumprida. Também foi criado o guia de funcionalidades do módulo (docs/guia-funcionalidades-emendas.md), base para o tutorial.",
  },
  {
    data: "2026-11-19",
    titulo: "Emendas: situação de encerramento e Panorama da execução",
    descricao:
      "Cada emenda agora pode ser encerrada pelo gestor: cumprida, cumprida com economia (ou com devolução de saldo, no repasse), não cumprida ou em restos a pagar. Para marcar como cumprida é preciso ligar o documento que comprova: a nota fiscal com atesto (execução direta) ou a prestação de contas (repasse), que ficam na aba Documentação. O valor não empenhado volta ao caixa e a emenda continua contando como cumprida; restos a pagar vale só para empenho não pago. A tela Saldos virou Panorama da execução: cartões que filtram a lista de emendas (empenhado, pago, sem empenho, cumpridas, restos a pagar, empenho a anular, devoluções, excesso), quadros por secretaria, vereador e tipo, e o relatório completo em Excel e PDF para a prestação de contas e a conciliação com a Contabilidade. O Painel ganhou um resumo com o link.",
  },
  {
    data: "2026-11-18",
    titulo: "Emendas: aba Financeiro mais enxuta",
    descricao:
      "Os valores aparecem uma vez só, em cinco cartões alinhados (valor da emenda, empenhado, pago, a pagar e sem empenhar); o cartão de liquidado saiu. Cada cartão tem uma interrogação com a explicação, e as ações da conciliação com o IPM viraram botões sob o cartão a que se referem (registrar saldo não executado, solicitar anulação do saldo, informar a fonte do excesso). Cada botão só aparece quando aquele valor ocorre, e a justificativa ou os dados só abrem depois do clique.",
  },
  {
    data: "2026-11-18",
    titulo: "Emendas: painel de conciliação mais claro, \"Desfazer\" e nova tela de Saldos",
    descricao:
      "O painel \"Conciliação com o IPM\" ganhou novo visual: o quadro de valores (emenda, empenhado, pago e diferença), cada situação com etiqueta e cor, os passos da anulação do saldo do empenho e botões maiores no celular. Cada registro agora pode ser desfeito (\"Desfazer\"). Nova tela Saldos, no menu do módulo, soma os saldos de todas as emendas para a Contabilidade: saldo não executado (registrado e a registrar), empenho a anular no IPM e excesso sobre a emenda com a fonte, com resumo por secretaria, filtros e Excel.",
  },
  {
    data: "2026-11-18",
    titulo: "Emendas: valor contábil exato e conciliação com o IPM",
    descricao:
      "Seguindo a orientação do Controle Interno, empenhado e pago não são mais arredondados (o botão \"Arredondar centavos\" saiu e os arredondamentos antigos foram apagados). Na aba Financeiro, quando há diferença para o valor da emenda, aparece o painel \"Conciliação com o IPM\": registrar o saldo não executado, indicar a anulação do saldo do empenho a fazer no IPM e, se o executado passou do valor da emenda, a fonte de recurso do excesso. Cada campo só aparece quando se aplica. Há também três pendências novas: saldo a registrar, saldo do empenho a anular e excesso sem fonte.",
  },
  {
    data: "2026-11-18",
    titulo: "Frotas: \"Ligar veículos à FIPE\" em lote",
    descricao:
      "O botão \"Atualizar valores da FIPE\" só refaz o valor de quem já está ligado à FIPE, e nenhum veículo estava. Agora há o botão \"Ligar veículos à FIPE\": ele procura sozinho a marca, o modelo e o ano de cada veículo sem vínculo, grava o valor e lista os que precisam de escolha na mão (modelo duvidoso, marca ou ano não encontrados). Veículos alugados, máquinas e valores digitados na mão ficam de fora.",
  },
  {
    data: "2026-11-18",
    titulo: "Frotas: tela Manutenção × FIPE e atualização da FIPE mais confiável",
    descricao:
      "Nova tela \"Manutenção × FIPE\" no Frotas: para cada veículo, quanto já se gastou em manutenção (no período escolhido e acumulado, ano a ano) comparado ao valor na tabela FIPE, com alerta de atenção e de avaliar baixa ou troca. Veículos sem valor na FIPE aparecem à parte, com o gasto. O botão \"Atualizar valores da FIPE\" agora consulta em lotes pequenos e continua sozinho até terminar, e mostra o motivo quando a FIPE recusa a consulta.",
  },
  {
    data: "2026-11-18",
    titulo: "Emendas: objeto lido da descrição da planilha",
    descricao:
      "A pendência \"Objeto pouco descritivo\" não enxergava a descrição da planilha (as telas não a carregam). Agora, quando o objeto só nomeia o órgão e a descrição já traz a finalidade, não há pendência; os objetos de 8 emendas foram reescritos a partir da descrição.",
  },
  {
    data: "2026-11-18",
    titulo: "Emendas: preenchimento pelo PDF e \"sem andamento\" mais justo",
    descricao:
      "Ao ligar um termo, extrato ou convênio do Drive, dá para escolher o mesmo PDF: a plataforma lê o texto e preenche o nº do termo e a data de publicação quando estiverem vazios e forem inequívocos (o arquivo não é guardado; PDF que é imagem continua manual). Quando o PDF não pode ser lido, é imagem, tem número ou data diferente do cadastro, está repetido ou falta o dado correspondente, um aviso aparece ao lado do documento na aba Documentação. Além disso, \"sem andamento\" passou a considerar qualquer fase depois da indicação e da análise (plano, processo, termo, empenho): termo ou processo cadastrado também contam.",
  },
  {
    data: "2026-11-17",
    titulo: "Emendas: categoria do beneficiário, cadastro de novo beneficiário e leitura de documento",
    descricao:
      "Em Configurações › Beneficiários agora dá para cadastrar um beneficiário novo (botão \"Novo beneficiário\") e escolher a categoria: organização da sociedade civil, hospital ou instituição do SUS, consórcio público, outro ente público, órgão da Prefeitura ou pessoa física. A categoria sugere o tipo de execução e o instrumento da emenda (consórcio e ente público → convênio) e aparece na lista, no detalhe, no filtro das emendas, no relatório por beneficiário e no portal público. Ao cadastrar, dá para importar os dados de um PDF (cartão do CNPJ, estatuto, plano de trabalho): a plataforma só lê o texto para preencher o formulário e não guarda o arquivo. Também foram incluídos endereço, e-mail, telefone e representante (uso interno) e um alerta quando o instrumento não combina com a categoria.",
  },
  {
    data: "2026-11-17",
    titulo: "Emendas: instrumento da parceria (convênio / contrato de rateio) para entes e consórcios",
    descricao:
      "Em Parceria e execução, as emendas de entes e consórcios ganharam o campo \"Instrumento da parceria\": termo de fomento (padrão) ou convênio (contrato de rateio com consórcio público). No convênio, deixam de ser cobrados o termo de fomento, o plano de trabalho e o extrato do art. 38 da Lei 13.019; passam a ser exigidos o próprio convênio (novo tipo de anexo \"Convênio / contrato de rateio\") e a sua publicação. A fase do plano de trabalho fica como \"não se aplica\" e os alertas citam o fundamento certo. As 3 emendas do Cisum (93, 126 e 162) já estão marcadas como convênio.",
  },
  {
    data: "2026-11-17",
    titulo: "Emendas: painel de Pendências com gráfico maior e mais equilibrado",
    descricao:
      "O gráfico de pizza ficou maior e a lista ao lado agora mostra uma barra proporcional e a porcentagem de cada item, com mais espaço entre os blocos. O botão \"Nova emenda\" passou para a linha do título da tela de Pendências, acima do Exportar.",
  },
  {
    data: "2026-11-17",
    titulo: "Emendas: painel de Pendências mais compacto, com gráfico de pizza",
    descricao:
      "O painel de Pendências agora cabe numa caixa só, com os filtros, os números principais e, logo abaixo, abas para ver as pendências por área, gravidade, assunto, secretaria, tipo ou documentos faltando, em gráfico de pizza e em lista. Dá para alternar entre quantidade e valor em R$. Clicar numa fatia ou numa linha filtra a lista, que agora aparece logo abaixo, sem precisar rolar a tela.",
  },
  {
    data: "2026-11-17",
    titulo: "Emendas: painel de Pendências com gráficos",
    descricao:
      "A tela de Pendências ganhou uma visão geral no topo: quantas pendências existem, quantas são altas, quantas emendas e quanto dinheiro elas envolvem, com gráficos por gravidade, área, assunto, secretaria e tipo de execução, e a lista de documentos que ainda faltam (termo, plano, extrato e anuência do SUS). Clique numa barra para filtrar a lista; os filtros também mudam os gráficos. Em Exportar há o Excel com os totais e a lista, e o PDF para imprimir o painel.",
  },
  {
    data: "2026-11-16",
    titulo: "Emendas de vereador afastado seguem normais",
    descricao:
      "A emenda de um vereador que saiu do exercício continua válida e sem alerta próprio: a situação do vereador aparece só no cadastro dele.",
  },
  {
    data: "2026-11-16",
    titulo: "Emendas: documentos do Drive passam a contar nas pendências",
    descricao:
      "Plano de trabalho, anuência do SUS e relatório de gestão ligados no Drive agora valem como entregues na conformidade e nas pendências das emendas.",
  },
  {
    data: "2026-11-16",
    titulo: "Emendas: identificador contábil confirmado pela Contabilidade",
    descricao: "O identificador contábil de cada emenda é a subação da dotação (ex.: 2.087.0201 - EP02) junto com o elemento de despesa (ex.: 43, da natureza 3.3.50.43). Só o código da subação se repete entre emendas; com o elemento, as 215 emendas de 2026 ficam únicas. O identificador é montado automaticamente a partir da dotação e da natureza (aparece assim na emenda, na conformidade, no portal e nas exportações), então não é preciso digitar nada e não há mais pendência por esse item.",
  },
  {
    data: "2026-11-16",
    titulo: "Emendas: alerta de datas mais claro e sem a fase \"Enviada para pagamento\"",
    descricao: "O alerta de \"datas fora de ordem\" na linha do tempo agora mostra o motivo completo ao passar o mouse em qualquer etapa (não só no ícone). A regra também mudou: empenho antes da publicação do extrato deixou de ser apontado, porque é normal; passou a ser apontado o pagamento antes do extrato, que a Lei 13.019 (art. 38) não permite. A fase \"Enviada para pagamento\" saiu da linha do tempo (nenhuma emenda a usava como etapa); o campo \"Envio para pagamento\" também saiu da tela e da exportação (as datas já cadastradas continuam guardadas no banco).",
  },
  {
    data: "2026-11-14",
    titulo: "Emendas: envio de anexos desativado",
    descricao: "A aba Anexos saiu do detalhe da emenda e o envio de arquivos ao sistema foi bloqueado, para que nenhum documento ocupe o banco de dados. Os documentos ficam no Drive da Prefeitura e são ligados pela aba Documentação (cole o link do arquivo). Os anexos já enviados antes continuam guardados e o portal segue mostrando os que já eram públicos.",
  },
  {
    data: "2026-11-14",
    titulo: "Emendas: cadastro de documentos do Drive pela própria tela",
    descricao: "Na aba Documentação da emenda, o gestor agora liga um documento colando o link do arquivo no Drive: escolhe o tipo (termo, plano de trabalho, extrato, anuência do SUS, relatório de gestão), cola o link e clica em Ligar. Só o endereço do arquivo é guardado; o olho com a ficha e o \"Ver documento original\" aparecem na hora. Links de pasta são recusados, e dá para remover o vínculo (o arquivo continua no Drive). Só os cinco tipos exigidos por lei vão ao portal da transparência.",
  },
  {
    data: "2026-11-14",
    titulo: "Emendas: documentos exigidos por lei, com ficha e link para o original",
    descricao: "A aba Documentação do detalhe da emenda agora lista só os documentos que a lei exige (termo de fomento, plano de trabalho, extrato publicado, anuência do SUS quando houver e relatório de gestão), com a base legal de cada um. Onde o arquivo existe, aparece o ícone do olho: abre a ficha com os dados principais, montados do próprio cadastro, e o botão \"Ver documento original\" abre só aquele arquivo no Drive da Prefeitura. Nenhum arquivo ocupa espaço no banco. No portal da transparência, a ficha de cada emenda ganhou a seção \"Documentos de publicação\", com a mesma ficha e o link do original. Só termo, plano, extrato, anuência e relatório de gestão vão a público; certidões, documentos pessoais e orçamentos ficam restritos, e CPF, RG e endereço de pessoa física foram retirados das cópias públicas. A lista antiga de itens de documentação saiu da tela (os dados continuam guardados).",
  },
  {
    data: "2026-11-13",
    titulo: "Emendas: o pagamento é medido contra o que foi empenhado",
    descricao: "A bolinha do pagamento fica verde e cheia quando tudo o que foi empenhado já foi pago, mesmo que o empenho ainda seja parcial em relação ao valor da emenda (que continua amarela). Exemplo: emenda 57, com R$ 86.903,96 empenhados e pagos de R$ 86.916,33. O pagamento só fica parcial quando falta pagar parte do empenhado. A aba Financeiro mostra \"A pagar (do empenhado)\" e o arredondamento de pagamento passou a ser contado sobre o empenhado.",
  },
  {
    data: "2026-11-13",
    titulo: "Emendas: localidade, gestor e identificador contábil vindos de dados que já existiam",
    descricao: "A localidade das 44 emendas que faltavam foi lida da descrição de cada uma (bairro, rua, distrito, unidade ou município). O gestor de 5 emendas de escola veio da planilha da Educação. E o identificador contábil deixou de ser cobrado: a dotação própria de cada emenda (ex.: 2.087.0201 - EP02) já o identifica e passa a valer no cadastro, no detalhe e no portal público.",
  },
  {
    data: "2026-11-13",
    titulo: "Emendas: arredondamento de centavos, com o valor real preservado",
    descricao: "Diferenças de até R$ 1,00 entre o valor da emenda e o empenhado/pago deixam de manter a fase como parcial. O lançamento real não muda (o empenhado e o pago seguem iguais ao IPM, e é isso que o portal público mostra): grava-se um registro discreto de arredondamento, com o valor real na observação, que apenas faz a fase contar como completa. Na aba Financeiro, o gestor vê o registro em cinza, pode desfazê-lo a qualquer momento (\"Desfazer\") ou aplicá-lo em outra emenda (\"Arredondar centavos\"). Já aplicado em 10 emendas (18, 21, 31, 64, 68, 119, 161, 166, 188, 198). Diferenças maiores que R$ 1,00 (como R$ 12,37 na 57 e R$ 15,74 na 97) não são arredondadas.",
  },
  {
    data: "2026-11-13",
    titulo: "Emendas: valor de cada lançamento financeiro pode ser corrigido",
    descricao: "Na aba Financeiro, o lápis de cada empenho, liquidação, pagamento ou anulação agora também altera o valor (além do número e da data). Para uma emenda que no IPM tem vários empenhos: corrija o valor do lançamento existente e use \"Registrar\" para incluir os demais. O sistema confere o saldo (empenho até o valor da emenda; pagamento até o empenhado) e a fase da emenda é atualizada sozinha. Para secretarias com permissão, a correção de valor vai para aprovação do gestor.",
  },
  {
    data: "2026-11-13",
    titulo: "Emendas: valor da emenda pode ser alterado no Remanejar",
    descricao: "O diálogo \"Remanejar\" agora tem o campo Valor (R$), junto com destinação, dotação e objeto. A mudança fica no histórico com ato e motivo. O sistema recusa valor abaixo do que já foi empenhado e valor que faça o vereador passar da cota. \"Corrigir cadastro\" continua permitindo ajustar o valor sem ato e motivo.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: \"Sem andamento\" volta a aparecer onde de fato não há nada",
    descricao: "Corrigido um efeito da mudança anterior: a fase da LOA e o parecer da secretaria (que são do exercício, não da emenda) passaram a contar como andamento e escondiam o aviso. Agora só lançamentos, fases preenchidas, termo e processo contam. O partido do Ricardo Geraldo Dias (PV) foi registrado.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: autor afastado sinalizado e dados do Município no exercício",
    descricao: "As emendas de vereador fora do exercício (como as do Ricardo Geraldo Dias, cassado e substituído pelo Alex Leite de Freitas) agora mostram o selo \"Autor afastado\" na lista e no detalhe e geram uma pendência de acompanhamento enquanto não forem concluídas; a emenda continua no nome do autor original. O nome e o CNPJ da Prefeitura passaram a constar no exercício 2026. A finalidade e as metas do plano de trabalho de 206 emendas foram preenchidas a partir do texto de cada descrição, e podem ser editadas.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: pendências refletem o que de fato existe e somem sozinhas",
    descricao: "O aviso \"Sem andamento\" deixou de aparecer em emendas que já têm empenho, pagamento, fase concluída ou processo, mesmo quando a etapa guardada ainda estava em \"Indicada\". Seis emendas totalmente empenhadas tiveram a etapa corrigida para \"Empenhada\" e a 191 (sem lançamentos) voltou para \"Indicada\". Nome do Município e unidade parlamentar passaram a constar no exercício. As pendências são recalculadas a cada abertura da tela: ao corrigir o dado, a pendência desaparece sem dar baixa.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: processo e contrato do Compras passam a valer como dado da emenda",
    descricao: "Sete emendas da Saúde ganharam o número do processo que estava nas notas da planilha, e 10 emendas foram ligadas ao processo correspondente no Compras. Quando a emenda está ligada a um processo do Compras, o número do processo e do contrato aparece no portal público e deixa de ser cobrado como pendente. Ao digitar o número do processo na execução, o gestor passa a ter o vínculo feito sozinho quando só existe um processo com aquele número.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: dados que já estavam no texto da emenda passaram a preencher o cadastro",
    descricao: "O CNPJ de 53 entidades beneficiárias (conferido pelos dígitos verificadores) e o endereço/localidade de 164 emendas foram lidos do texto das próprias emendas e gravados nos cadastros, deixando de aparecer como pendentes. Ao salvar uma emenda nova ou editada, o sistema faz isso sozinho, sem sobrescrever o que já foi preenchido. Unidades da própria prefeitura (postos, escolas, obras) foram reclassificadas como órgão público e não exigem CNPJ próprio.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: desfazer um andamento registrado por engano",
    descricao: "Na aba Andamentos, o gestor ganhou o botão \"Desfazer\" em cada andamento (com justificativa obrigatória). A etapa da emenda volta ao andamento anterior e a exclusão fica registrada no Histórico com quem fez e o motivo.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: substituição de vereador e cadastros com documento obrigatório",
    descricao: "Em Configurações › Vereadores, \"Substituir\" tira o vereador do exercício (as emendas dele continuam no nome dele) e cadastra quem entra, sem emendas e com partido. Nomes completos atualizados. Não é mais possível salvar vereador sem partido, entidade ou órgão sem CNPJ válido, nem pessoa física sem CPF válido (o CPF nunca aparece no portal público).",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: sem liquidação como fase, conclusão protegida e andamento alinhado ao Financeiro",
    descricao: "Liquidação e recebimento deixaram de ser fases da execução. \"Concluída\" só pode ser marcada quando todas as outras fases estão completas (tela e servidor). Registrar andamento de empenho ou pagamento agora exige o valor e lança o movimento na aba Financeiro (com bloqueio por saldo e aprovação para secretarias); a etapa avança sozinha quando o total fecha. Na lista do Financeiro, empenho é azul, pagamento verde e anulação âmbar.",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: três símbolos de andamento e botão para anular uma fase",
    descricao: "Bolinha verde com V = concluída (inclusive a presumida pela etapa atual); amarela vazada com V = parcial ou em andamento; triângulo amarelo vazado com ! = alerta; cinza tracejada = não iniciada. A linha fica amarela entre fases em andamento. Fases preenchidas por engano podem ser anuladas pelo gestor em Atualizar › \"Anular preenchimento e voltar a fase para pendente\" (a etapa da emenda é recalculada).",
  },
  {
    data: "2026-11-12",
    titulo: "Emendas: etapas no topo da emenda com bolinha verde, parcial e alerta",
    descricao: "A linha de etapas no alto da emenda agora usa as mesmas regras da aba Fases: bolinha verde com V (concluída), amarela vazada com V (parcial, com saldo a empenhar, liquidar ou pagar), triângulo amarelo vazado com ! (alerta) e linha amarela entre etapas parciais. Ao passar o mouse aparece o resumo da situação.",
  },
  {
    data: "2026-11-11",
    titulo: "Portal da Transparência: itens que só valem antes da execução",
    descricao: "Nas emendas ainda sem empenho ou pagamento, o portal público passou a mostrar \"Será divulgado antes da execução\" (em vez de \"Não informado\") para cronograma, gestor, termo, processo, contrato, extrato, banco e conta, anuência do SUS e plano de trabalho, conforme o art. 7º, § 2º, da IN TCE-MG 05/2025. Na tela de verificação, esses itens ficam como aviso informativo para as emendas sem execução e continuam como atenção para as já em execução.",
  },
  {
    data: "2026-11-12",
    titulo: "Portal da Transparência: brasão grande ao fundo do cabeçalho",
    descricao: "A marca-d'água do cabeçalho do portal público agora é o brasão em triângulo, grande e centralizado atrás dos dados, com folga acima e abaixo. No celular e no tablet ela também fica centralizada.",
  },
  {
    data: "2026-11-12",
    titulo: "Portal da Transparência: marca-d'água no formato do brasão",
    descricao: "A marca-d'água do cabeçalho do portal público deixou de ser um círculo e passou a mostrar o brasão em formato de triângulo, discreto ao fundo. No celular e no tablet ela fica centralizada, para continuar visível em telas menores.",
  },
  {
    data: "2026-11-12",
    titulo: "Portal da Transparência: brasão inteiro no cabeçalho",
    descricao: "A moldura do brasão no cabeçalho do portal público cortava a palavra \"Prefeitura\" da imagem. O brasão agora aparece completo, com margem interna e fundo no mesmo tom da imagem.",
  },
  {
    data: "2026-11-11",
    titulo: "Portal da Transparência: títulos em linguagem formal",
    descricao: "Os títulos dos blocos do portal público das emendas passaram a usar linguagem institucional: \"Situação da execução de cada emenda\", \"Forma de execução dos recursos\" e \"Execução financeira por vereador\".",
  },
  {
    data: "2026-11-11",
    titulo: "Portal da Transparência: cabeçalho com a identidade da Prefeitura",
    descricao: "O cabeçalho do portal público das emendas ganhou o azul-marinho da identidade da Prefeitura, o brasão e o nome em tamanho maior e enquadrados, e o brasão em marca-d'água discreta ao fundo, como no interior da plataforma. A caixinha de informações ao passar o mouse também ficou com fundo sólido, para ler melhor.",
  },
  {
    data: "2026-11-11",
    titulo: "Emendas: novo Portal da Transparência e publicação com verificação",
    descricao: "O portal público das emendas foi refeito: painel com o valor pago, empenhado e ainda não empenhado, gráficos por situação, tipo, vereador e secretaria e curva dos pagamentos, todos mudando com os filtros (também ao clicar nas barras), detalhe de cada emenda com os itens do art. 7º da IN TCE-MG 05/2025, guia de uso, tour guiado e boletim por e-mail com confirmação. Os dados se atualizam sozinhos, sem recarregar. Dentro do módulo, o item Portal público mostra os alertas antes de ir ao ar (críticos, de atenção e informativos, com o número de cada emenda) e só o administrador da Central decide quando publicar; o portal só exibe exercícios publicados.",
  },
  {
    data: "2026-11-11",
    titulo: "Emendas: fases parciais, alertas e balão de resumo",
    descricao: "Na linha do tempo da emenda, a bolinha verde com V é fase concluída; amarela vazada com V é parcial (ainda há saldo a empenhar, liquidar ou pagar); amarela vazada com ! é alerta. A linha entre fases parciais fica amarela e, ao passar o mouse, aparece o resumo da situação. Empenho, liquidação e pagamento acima do disponível são bloqueados, e o formulário mostra o saldo. Pagamento só fecha a fase quando cobre o valor da emenda.",
  },
  {
    data: "2026-11-11",
    titulo: "Emendas: processo de compra em uma fase só, e o vínculo junto das fases",
    descricao: "Na execução direta, DFD, preços, licitação e contrato viraram uma fase única, \"Processo de compra ou licitação\", que mostra só se o processo foi iniciado ou concluído. O campo para vincular o processo do Compras agora fica no topo da aba Fases, sem rolar a tela, e mostra apenas número, situação e o link para o Compras. Excluir um lançamento parcial também acerta a etapa.",
  },
  {
    data: "2026-11-11",
    titulo: "Emendas: fases acompanham o Compras e os lançamentos; telas se atualizam sozinhas",
    descricao: "Ao vincular o processo do Compras, as fases de demanda, preços, contratação e contrato da execução direta se preenchem sozinhas. Empenho, liquidação e pagamento só fecham a fase quando o total lançado cobre o valor disponível (parcial aparece em andamento). Painel de parceria e anexos agora seguem o tipo da emenda (direta, OSC ou ente). E todas as telas atualizam a cada 30 segundos e ao chegar um aviso, sem recarregar a página.",
  },
  {
    data: "2026-11-10",
    titulo: "Emendas: secretarias podem propor correção de empenho e pagamento",
    descricao: "Em Configurações › Exercício, o gestor liga ou desliga a opção. Ligada, a secretaria corrige número e data de empenhos, liquidações e pagamentos das emendas que edita, e a correção vai para Aprovações.",
  },
  {
    data: "2026-11-10",
    titulo: "Emendas: lançamentos de secretaria passam por aprovação",
    descricao: "Empenho, liquidação e pagamento lançados por perfil de secretaria agora vão para a tela Aprovações e só valem depois que o gestor aprova. Gestor e administrador continuam lançando direto.",
  },
  {
    data: "2026-11-10",
    titulo: "Sino de avisos sempre visível",
    descricao: "O painel de avisos e o aviso novo que aparece no canto abriam atrás dos cartões ou fora da tela. Agora ficam por cima de tudo, com fundo sólido.",
  },
  {
    data: "2026-11-10",
    titulo: "Emendas: histórico vira registro completo (quem, quando e o quê)",
    descricao: "A aba Histórico da emenda agora lista também lançamentos financeiros, andamentos, impedimentos e anexos criados, alterados ou excluídos, com nome de quem fez, data e hora. Nas exclusões aparece a justificativa informada.",
  },
  {
    data: "2026-11-10",
    titulo: "Emendas: excluir pagamento atualiza a linha do tempo",
    descricao: "Ao excluir o único empenho, liquidação ou pagamento de uma emenda, a etapa e a linha do tempo voltam ao que os lançamentos restantes comprovam, e o andamento correspondente sai do histórico. Antes a emenda continuava marcada como paga.",
  },
  {
    data: "2026-11-10",
    titulo: "Emendas: excluir lançamento e excluir emenda",
    descricao:
      "Na aba Financeiro, o ícone de lixeira exclui um empenho, liquidação ou pagamento lançado por engano. No fim da tela da emenda, “Excluir emenda” apaga a emenda inteira (exige digitar o número para confirmar). Só gestores; é obrigatório justificar (mínimo de 10 caracteres) e a justificativa fica guardada junto com o registro de auditoria.",
  },
  {
    data: "2026-11-07",
    titulo: "Imóveis: dados das planilhas de água e luz já cadastrados",
    descricao:
      "As planilhas de controle da Energisa e da COPASA de 2026 foram carregadas: 245 imóveis (nome do setor e endereço), 333 unidades de consumo e 2.620 contas, com as secretarias de cada aba. O que a planilha não traz ou deixa em dúvida (vínculo, contrato e aluguel, endereço genérico, possível imóvel repetido entre água e luz, conta zerada) aparece em Pendências como “Cadastro para revisar”. Abra o imóvel, corrija e marque “revisado” para o aviso sair.",
  },
  {
    data: "2026-11-06",
    titulo: "Endereço preenchido pelo CEP",
    descricao:
      "No cadastro de imóvel, digite o CEP e o endereço (rua, bairro, cidade e UF) é preenchido sozinho; depois é só informar o número e o complemento. O endereço continua editável à mão, e o CEP fica registrado no próprio texto do endereço.",
  },
  {
    data: "2026-11-06",
    titulo: "Novo módulo: Imóveis e Consumo",
    descricao:
      "Controle dos aluguéis, das contas de água e luz e da entrega dos imóveis de todas as secretarias, no mesmo lugar. O painel mostra o gasto mensal e o que precisa de atenção: contrato perto do fim, consumo ou valor fora do normal, conta sem lançamento ou em atraso, e imóvel entregue com água ou luz ainda ligada. As contas podem ser digitadas ou lidas de PDFs da concessionária; contrato, comprovante de troca de titularidade e laudo de vistoria também podem ser lidos de PDF para preencher o cadastro, sem guardar o arquivo. As planilhas de controle de água (COPASA) e luz (Energisa) também podem ser importadas: o sistema mostra o que vai entrar, você confere e importa. Imóveis agora têm vínculo (alugado, próprio ou cedido) e os alertas funcionam também só com o valor da conta. Os limites dos alertas são configuráveis. Cada secretaria vê só os próprios imóveis e pendências. Peça o acesso pelo card do módulo na tela inicial.",
  },
  {
    data: "2026-11-06",
    titulo: "Filtros mudam na hora, sem botão \"Filtrar\"",
    descricao:
      "Em Frotas (Notas de combustível, Veículos e Manutenção) e em Feedback, escolher uma opção na lista ou marcar uma caixa já atualiza a tela. Nos campos de busca, a lista atualiza assim que você para de digitar. O botão \"Limpar\" continua disponível. Em Emendas, a busca também passa a ficar no endereço da página, para compartilhar o resultado por link.",
  },
  {
    data: "2026-11-05",
    titulo: "Emendas: correção de empenho, liquidação e pagamento mais clara",
    descricao:
      "Na aba Financeiro, ao completar o número ou a data de um lançamento, o botão de salvar (✓) ganhou destaque, o aviso de erro aparece na própria linha e o sistema confirma que a gravação aconteceu de fato. O mesmo cuidado vale para as demais edições do módulo.",
  },
  {
    data: "2026-11-06",
    titulo: "Sua aparência acompanha você e o modo escuro ficou mais legível no celular",
    descricao:
      "O estilo (Apple ou Clássico) e o modo de cor agora ficam salvos na sua conta: ao entrar em outro computador ou navegador, a Central, o Compras e o Requerimentos já aparecem do jeito que você escolheu. No celular, o modo escuro ganhou cartões mais firmes, textos secundários mais claros e fontes pequenas maiores.",
  },
  {
    data: "2026-11-05",
    titulo: "Configurações iguais em todos os módulos e Aparência (Apple ou Clássico) em todos",
    descricao:
      "As Configurações do Frotas e do Emendas agora abrem num índice de cards, com abas para trocar de área, igual à Central, ao Compras e ao Requerimentos. O Requerimentos ganhou \"Minha conta\" (clique no seu nome) com aparência e troca de senha, e o Numera ganhou a janela Aparência no seu nome. Em todos os módulos você escolhe o estilo (Apple ou Clássico) e o modo de cor (automático, claro ou escuro).",
  },
  {
    data: "2026-11-05",
    titulo: "Visual Apple (vidro e cantos arredondados) em toda a Central",
    descricao:
      "A Central, o Emendas e o Frotas passaram para o mesmo visual do Compras: cartões em vidro translúcido, títulos grandes, botões em cápsula e o cabeçalho translúcido, mantendo a faixa de cor de cada módulo no topo. Quem preferir o visual anterior escolhe \"Clássico\" em Minha conta → Aparência.",
  },
  {
    data: "2026-11-05",
    titulo: "Modo escuro na Central, no Emendas e no Frotas",
    descricao:
      "Agora dá para trocar entre claro e escuro pelo botão de lua/sol no cabeçalho, igual ao Compras. Em Minha conta → Aparência você também pode deixar no Automático (segue o tema do aparelho). A escolha fica guardada neste navegador.",
  },
  {
    data: "2026-11-05",
    titulo: "O mesmo botão para voltar à Central em todos os módulos",
    descricao:
      "Compras, Requerimentos e Numera passaram a ter o mesmo cabeçalho da Central, do Emendas e do Frotas: o botão \"← Central\" à esquerda, ao lado do nome do módulo, e à direita os avisos, o feedback e a ajuda na mesma ordem e no mesmo tamanho, seguidos do seu nome e de Sair. No Compras saiu o segundo atalho para a Central que ficava na barra lateral.",
  },
  {
    data: "2026-11-05",
    titulo: "Frotas: OC, NF e Contabilidade em etapas, colunas da exportação e orçamentos em PDF",
    descricao:
      "Na manutenção, a OC, a NF da oficina e o envio à Contabilidade agora são registrados em etapas separadas, cada uma quando acontece (saíram \"OC enviada à secretaria\" e \"documentos de volta ao Frotas\"). Se a NF passar do valor da OC, o aviso fica na tela, na lista, no painel de alertas e na exportação até ser corrigido. Em Exportar → \"Escolher colunas…\" você decide o que aparece nos arquivos (tudo por padrão; a escolha fica guardada na sua conta e vale em qualquer computador). Novo: \"Importar PDFs\" cria vários orçamentos de uma vez, lendo o texto dos PDFs para você conferir (os PDFs não são guardados). Também corrigidas palavras cortadas nos menus de navegação do celular.",
  },
  {
    data: "2026-11-04",
    titulo: "Visual padronizado em todos os módulos",
    descricao:
      "O cabeçalho agora é o mesmo em toda a Central: brasão, botão “← Central” para voltar, o nome do módulo com a cor dele e, à direita, os mesmos botões de sino, feedback e ajuda (antes cada um tinha tamanho e forma diferentes). Botões e a navegação dos módulos seguem um só padrão, com a cor de cada módulo, foco visível para quem usa o teclado, alvos maiores no celular e um atalho “Pular para o conteúdo”. No celular, o painel de avisos e o menu Exportar não ficam mais cortados. Em Configurações → Usuários e acessos, o administrador aparece com acesso pleno a todos os módulos.",
  },
  {
    data: "2026-11-04",
    titulo: "Frotas: exportação e avisos no sino",
    descricao:
      "Em todas as telas do Frotas há um botão Exportar: veículos, NFs de combustível e manutenções saem em Excel, PDF ou CSV exatamente como estão filtrados na tela; a Análise exporta o custo × valor do veículo e o gasto por secretaria; o Painel exporta as pendências e a remessa à Contabilidade (a relação imprimível do que o Setor de Frotas tem em mãos para mandar). Além disso, o sino da Central passou a avisar o Setor de Frotas, toda manhã, de documento parado há muitos dias, orçamento esperando análise, secretaria sem NF na quinzena e veículo que passou do limite de custo em relação ao seu valor.",
  },
  {
    data: "2026-11-04",
    titulo: "Frotas: novo módulo para o Setor de Frotas",
    descricao:
      "O Frotas agora está na Central. Reúne o cadastro dos veículos (próprios, de convênio e alugados, com o valor da tabela FIPE), o controle das notas fiscais de combustível por secretaria a cada quinzena e a manutenção, do orçamento da secretaria à OC do IPM, à NF da oficina e à Contabilidade. O painel destaca o que está parado há muitos dias e a análise mostra quanto cada veículo gasta em manutenção em relação ao que vale. O acesso é concedido em Configurações → Usuários e acessos.",
  },
  {
    data: "2026-11-03",
    titulo: "Frotas e novos módulos a caminho",
    descricao: "A tela inicial passou a mostrar os próximos módulos: Frotas e mais um, ainda por anunciar. São só um aviso por enquanto, sem acesso.",
  },
  {
    data: "2026-11-03",
    titulo: "Nova tela inicial",
    descricao:
      "A tela inicial ganhou um visual novo: saudação pelo horário, cartões maiores com ícone e cor de cada módulo, aviso de pedidos de acesso mais claro e módulos sem acesso com botão de solicitar. O funcionamento é o mesmo.",
  },
  {
    data: "2026-11-03",
    titulo: "Emendas: mais filtros e pendências por assunto",
    descricao:
      "Novas pendências financeiras (empenho, liquidação e pagamento sem data, empenho sem número, pago sem empenho, paga sem pagamento lançado, sem beneficiário). Em Pendências: filtro por área, assunto com contagem e busca. Na lista: situação financeira (paga, paga em parte, empenhada sem pagamento, sem empenho, sem data de pagamento), pendência por assunto, Saúde e remanejadas. Os filtros valem também na exportação (exceto o de assunto da pendência).",
  },
  {
    data: "2026-11-03",
    titulo: "Texto ilegível no modo escuro do navegador",
    descricao:
      "A Central só tem tema claro e agora avisa isso ao navegador, que deixa de escurecer a página sozinho (o modo escuro automático do Chrome/Edge deixava as letras cinza muito claras). Se você usa uma extensão de modo escuro (como Dark Reader), desative-a para este site.",
  },
  {
    data: "2026-10-29",
    titulo: "Emendas: adequação à IN TCE-MG 05/2025 e à Recomendação MPC-MG 01/2025",
    descricao:
      "Nova tela Conformidade (item a item do art. 7º, por emenda) e novo bloco Transparência na emenda (localidade, cronograma previsto, finalidade e metas do plano de trabalho, anuência do SUS, identificador contábil). Novas pendências: publicidade incompleta (alta se já houve empenho ou pagamento — o sistema avisa, não bloqueia), conta repetida ou fora de banco oficial e relatório de gestão (prazo 30/06). Anexos ganharam Relatório de gestão e Anuência do SUS. O portal público passou a mostrar partido, descrição, localidade, gestor responsável, banco e conta, GND, datas de cada empenho/pagamento, processo e contrato, e a oferecer o plano de trabalho e os relatórios em PDF. Em Configurações › Exercício há os dados do Município e da Câmara.",
  },
  {
    data: "2026-10-29",
    titulo: "Emendas: botão único “Exportar”",
    descricao:
      "Na lista de Emendas e em cada relatório, os botões de download viraram um só “Exportar”, que abre as opções (Excel, PDF, CSV). Em Relatórios, o menu do topo também baixa todos os relatórios em PDF ou imprime a página.",
  },
  {
    data: "2026-10-29",
    titulo: "Emendas: exportação em PDF",
    descricao:
      "A lista de Emendas ganhou “Exportar PDF” (respeita os filtros e as permissões de quem exporta) e a tela de Relatórios ganhou “Baixar PDF” em cada relatório e “Baixar todos em PDF”. Os PDFs saem em paisagem, com total e rodapé de página.",
  },
  {
    data: "2026-10-29",
    titulo: "Emendas: ajustes após o teste de uso",
    descricao:
      "Pendências: cada cartão mostra “Abrir emenda nº …”, e as pendências justificadas podem ser vistas (com a data da justificativa) marcando “Mostrar justificadas”. Nova pendência “Objeto pouco descritivo” e o cadastro passa a exigir ao menos 15 caracteres no objeto. Painel: aviso claro de que pagamentos sem data ficam fora da curva (e por isso ela difere do total pago). Nome do vereador igual na lista e nos filtros. Telas de Emendas e Pendências ganham esqueleto de carregamento.",
  },
  {
    data: "2026-10-29",
    titulo: "Emendas: base legal à vista",
    descricao:
      "Pendências, fases, documentos, impedimento, lançamentos financeiros, parceria (extrato, conta, vigência), Saúde (“?” no indicador), exequibilidade, relatórios e portal público agora citam a lei que fundamenta cada exigência (CF art. 166 por simetria, Leis 4.320, 13.019, 14.133, LAI, LRF e IN TCE-MG 05/2025). Os percentuais e prazos próprios do município seguem a Lei Orgânica: confira com o jurídico.",
  },
  {
    data: "2026-10-28",
    titulo: "Emendas: ajustes após o primeiro teste",
    descricao:
      "O selo de pendências na lista agora diz “1 pendência” em vez de só o número. A parcela da cota na Saúde por vereador mostra uma casa decimal (49,6% deixa de aparecer como 50%). O painel explica por que a divisão por natureza da despesa pode diferir dos cartões por tipo de execução.",
  },
  {
    data: "2026-10-28",
    titulo: "Emendas: os três números do processo ficam separados e explicados",
    descricao:
      "O quadro “Processo no Compras” agora mostra, em linhas separadas, o número do processo (Compras), da licitação e do contrato (setor de Contratos), cada um com a fase da emenda em que vale. A busca também acha pelo número do contrato, e a lista de sugestões ficou mais larga, com o objeto em até 3 linhas.",
  },
  {
    data: "2026-10-28",
    titulo: "Emendas: busca de processos do Compras com sugestões",
    descricao:
      "No vínculo com o Compras, o campo agora sugere processos pelo objeto da emenda e filtra enquanto você digita (parte do número ou palavras do objeto). Um “?” explica que processo e licitação são o mesmo processo com dois números. Nas fases DFD/ETP/TR, pesquisa de preços, contratação e contrato, o campo de documento traz atalhos com os números do processo vinculado.",
  },
  {
    data: "2026-10-29",
    titulo: "Emendas: vínculo com o Compras passa por aprovação e mais proteções",
    descricao:
      "Quem não é gestor agora envia o vínculo de um processo do Compras para aprovação do gestor (antes ligava direto), para que o cadastro de Emendas não sirva de atalho para ver processos de outros setores. Por trás: as propostas só aplicam campos e valores conhecidos, o checklist só aceita itens do tipo da emenda e uma biblioteca de validação foi atualizada por uma falha de segurança.",
  },
  {
    data: "2026-10-29",
    titulo: "Emendas: editor de fases e documentos e impedimento em lote",
    descricao:
      "Em Configurações › “Fases e documentos por tipo”, o gestor agora cria, renomeia, reordena, ativa e remove as fases e os itens do checklist de cada tipo (direta, OSC e ente), sem depender de SQL; fase já usada em emendas só pode ser desativada. Em Configurações › Exequibilidade, depois de registrar o parecer da secretaria, dá para marcar de uma vez as emendas não exequíveis e registrar o impedimento técnico em todas, com a justificativa do parecer.",
  },
  {
    data: "2026-10-28",
    titulo: "Cards da Central do mesmo tamanho e cores mais visíveis nas Emendas",
    descricao:
      "Os cards de módulos na tela inicial agora têm sempre a mesma altura, com o botão alinhado embaixo. Nas Emendas, cada linha da lista ganhou uma faixa de cor mais larga e um leve fundo na cor do tipo (direta, OSC ou ente), e o selo do tipo virou uma etiqueta colorida; o mesmo vale no painel e no portal público.",
  },
  {
    data: "2026-10-28",
    titulo: "Emendas: atalho para o portal público",
    descricao:
      "Ao lado de Configurações, o menu do módulo Emendas ganhou o botão “Portal público”, que abre em outra aba a página de transparência que o cidadão vê, sem senha.",
  },
  {
    data: "2026-10-28",
    titulo: "Emendas: portal público de transparência e relatórios",
    descricao:
      "Qualquer pessoa, sem senha, pode consultar as emendas impositivas em /transparencia/emendas: quem indicou, objeto, valor, beneficiário, fase, empenhado e pago, com busca e filtros por vereador, tipo e secretaria, e dados abertos em CSV e JSON. A conta bancária aparece mascarada e não há dado pessoal. Dentro do módulo, a nova tela Relatórios traz execução por vereador e por secretaria, recursos por beneficiário, parcerias com prestação de contas e impedimentos em aberto, para imprimir ou baixar em CSV (apoio à IN TCE-MG 05/2025).",
  },
  {
    data: "2026-10-27",
    titulo: "Emendas: aprovações, importação do controle e ligação com o Compras",
    descricao:
      "Alterações em dado já preenchido (feitas por uma secretaria ou vindas de uma importação) agora esperam a aprovação do gestor na nova tela Aprovações, com o valor de hoje e o proposto lado a lado; a secretaria acompanha em “Minhas propostas”. Campo vazio continua sendo preenchido na hora. Em Configurações › Importar, o arquivo JSON exportado do HTML de controle gera as propostas (termo, vigência, extrato, conta, gestores, fases e documentos) sem apagar nada do que já existe. No detalhe da emenda, informar o número do processo (2026/0062) ou da licitação (136/2026) traz os dados do Compras e abre o processo lá com um clique.",
  },
  {
    data: "2026-10-27",
    titulo: "Emendas: tipos de execução, fases, documentação e pendências",
    descricao:
      "Cada emenda agora tem um tipo (execução direta, repasse a OSC ou entes e conveniadas), marcado por uma faixa de cor na lista, com abas Consolidado/Direta/OSC/Ente e um cartão por tipo no Painel. No detalhe da emenda há as abas Fases (cada fase com situação, data e documento; empenho, pagamento, termo, extrato, LOA e parecer vêm sozinhos dos outros cadastros, sem digitar de novo), Documentação (checklist por tipo, com a base legal) e Pendências (o que merece atenção do gestor, com opção de justificar). A nova tela Pendências lista tudo por gravidade, tipo e secretaria. Em Configurações › Exercício ficam a data de aprovação da LOA e o prazo de exequibilidade, uma vez só para o ano todo; em Configurações › Exequibilidade, o parecer de cada secretaria.",
  },
  {
    data: "2026-10-25",
    titulo: "Links de e-mail com um clique de confirmação",
    descricao:
      "Os links de redefinir senha e de primeiro acesso agora abrem uma página com o botão “Continuar”. Antivírus e prévias de e-mail abriam o link antes da pessoa e gastavam o código de uso único, o que causava o aviso de “link inválido”. Para entrar, basta tocar no botão.",
  },
  {
    data: "2026-10-24",
    titulo: "Mais rapidez e mais segurança",
    descricao:
      "Filtrar o painel e a lista de Emendas agora é instantâneo: os cliques não vão mais ao servidor, só trocar o exercício busca dados novos. A verificação de acesso do módulo ficou mais rápida, as telas mostram um esqueleto enquanto carregam (e uma mensagem amigável se algo falhar) e salvar uma ação na emenda não recarrega a página duas vezes. Por trás: atualização do Next.js com correções de segurança, proteção contra a plataforma ser aberta dentro de outro site, avisos que não aparecem para quem entra depois no mesmo computador e buscas por nome/e-mail mais estritas.",
  },
  {
    data: "2026-10-24",
    titulo: "Emendas: atualizadas pela planilha de cumprimento",
    descricao:
      "As 87 emendas da planilha de cumprimento de 2026 foram atualizadas na plataforma: empenhos e datas de pagamento corrigidos, pagamentos e empenhos que faltavam, e a fase de cada uma. Cada emenda ganhou o bloco “Parceria e execução” (termo de parceria, vigência, publicação do extrato, envio para pagamento, conta bancária e gestores), editável por quem registra a execução, com alerta quando a vigência está acabando ou o extrato ainda não foi publicado. Duas fases novas no fluxo: Termo de parceria (repasse) e Enviada para pagamento. A exportação para Excel traz as colunas novas.",
  },
  {
    data: "2026-10-23",
    titulo: "Avisos ao vivo em toda a plataforma",
    descricao:
      "Novo sino no cabeçalho da Central e do Requerimentos: os avisos chegam na hora, sem atualizar a página, com um alerta no canto da tela. Cada card de módulo na Início mostra quantos avisos não lidos vieram dele. No Requerimentos, o Gabinete e o Admin são avisados quando uma secretaria dá ciência, responde ou pede prorrogação; a secretaria é avisada quando recebe um requerimento, quando há documento novo e quando ele é devolvido à Câmara; e todos recebem lembrete 3 dias antes do prazo e no dia do vencimento. A lista de requerimentos mostra a situação de cada secretaria (aguardando ciência, ciente, respondida) e se atualiza sozinha. No Emendas, gestores são avisados de andamentos, impedimentos, empenhos e pagamentos; na Central, admins são avisados de cada pedido de acesso. Os avisos do Compras continuam no próprio Compras e passam a contar no selo do card a partir de hoje.",
  },
  {
    data: "2026-10-22",
    titulo: "Emendas: fases do fluxo editáveis",
    descricao:
      "Em Emendas → Configurações → Fases do fluxo, o administrador e o gestor podem adicionar, renomear, recolorir, reordenar, desativar ou excluir as fases do fluxo, com um fluxo para repasse a entidade e outro para aplicação direta. Indicada, Empenhada, Liquidada, Paga e Concluída são fixas (alimentam os totais de empenhado e pago). Desativar uma fase tira ela das novas opções sem perder o histórico; só uma fase nunca usada pode ser excluída. Painel, lista, detalhe e exportação passam a usar as fases configuradas. Também mudou: as permissões do módulo agora são definidas só pelo administrador ou pelo gestor — o admin de secretaria deixou de ajustar a própria equipe.",
  },
  {
    data: "2026-10-21",
    titulo: "Solicitar acesso a um módulo com um clique",
    descricao:
      "Na tela inicial, os módulos que você ainda não tem continuam aparecendo, em cinza, com o botão “Solicitar acesso”. Basta clicar para enviar o pedido ao administrador — sem preencher nada, porque seu nome e e-mail já vêm da sua conta. Enquanto o pedido não for decidido, o card mostra “Solicitação enviada — aguardando aprovação”, e o mesmo pedido não é enviado duas vezes.",
  },
  {
    data: "2026-10-21",
    titulo: "Link de primeiro acesso que não expira até ser usado",
    descricao:
      "Quem acaba de ganhar acesso recebe um único link para definir a senha, que vale para todos os módulos (a senha do Numera acompanha a da Central). Em Configurações → Usuários e acessos, o link fica visível sob o nome da pessoa enquanto ela não acessar, com botão de copiar, e some sozinho depois do primeiro acesso. O link também é enviado por e-mail à pessoa assim que a conta é criada, e o administrador pode reenviá-lo a qualquer momento pelo botão “Enviar por e-mail”. Para quem já estava na lista e ainda não entrou, há o botão “Gerar link de primeiro acesso”. Também corrigimos o destino logo após o login pela tela inicial de entrada, que podia cair numa página inexistente.",
  },
  {
    data: "2026-10-21",
    titulo: "Novo módulo: Emendas Impositivas",
    descricao:
      "As emendas dos vereadores agora são acompanhadas dentro da própria Central, sem segundo login: painel com execução por vereador e por secretaria, funil de etapas, curva de pagamentos e alertas (paradas, impedidas, empenho repetido…); lista com a situação de cada emenda; detalhe com andamentos, empenhos e pagamentos, documentos anexados e histórico de remanejamentos. O sistema confere a cota de cada vereador e a regra dos 50% na Saúde. Cada pessoa vê e edita só as secretarias liberadas para ela — o acesso é concedido pela Central, como nos outros módulos. A planilha de acompanhamento de 2026 pode ser importada direto em Configurações → Importar planilha.",
  },
  {
    data: "2026-09-24",
    titulo: "Correção: link de \"esqueci minha senha\" e nova tela \"Minha conta\"",
    descricao:
      "O link do e-mail de recuperação de senha levava de volta à tela de login em vez de abrir a redefinição — corrigido. Também chegou uma tela \"Minha conta\" (clique no seu nome, no topo): para quem lembra a senha atual, dá para trocá-la ali mesmo, sem sair do Hub nem depender de e-mail; \"Esqueci minha senha\" continua sendo o caminho para quem não lembra.",
  },
  {
    data: "2026-09-24",
    titulo: "Peça acesso pela Central Cataguases",
    descricao:
      "Nova página \"Solicitar acesso\", com um link direto na tela de login: preencha nome, e-mail e a quais sistemas você precisa (Compras, Numera, Requerimentos), e o administrador aprova cada um com a configuração certa (perfil e setor no Compras, perfil e secretaria no Requerimentos, nível e documentos no Numera). Se você já tem conta em algum sistema, o pedido só adiciona o que falta — nunca cria uma conta duplicada. Quando a conta é nova, você recebe um link de primeiro acesso para definir sua senha, sem depender de e-mail chegar.",
  },
  {
    data: "2026-09-22",
    titulo: "Navegação e tela de acessos melhoradas",
    descricao:
      "Toda tela do Hub (Início, Configurações, Novidades) agora tem o mesmo cabeçalho, com o brasão sempre levando à Início — antes, Configurações não tinha nenhum jeito de voltar sem usar o botão do navegador. A lista de usuários em Configurações também ficou mais clara: cada módulo virou uma coluna própria com um ícone colorido mostrando quem tem acesso a quê, em vez de rótulos de texto empilhados.",
  },
  {
    data: "2026-09-22",
    titulo: "A Central Cataguases chegou",
    descricao:
      "Um único lugar para acessar os sistemas da Prefeitura — hoje Compras/Licitações/Contratos, Numeração de Documentos e Requerimentos da Câmara. O login de cada sistema continua sendo o mesmo que você já usa: a Central só reúne os cards de acesso, sem trocar sua senha nem seus dados. Quem já tinha conta no Compras já entra aqui com o módulo liberado automaticamente; quem só tinha conta no Numera recebe acesso pelo administrador e define uma senha nova por \"Esqueci minha senha\" no primeiro acesso, já que o Numera usa um banco de dados separado.",
  },
];

/** Agrupa por mês (AAAA-MM), do mais recente ao mais antigo, mantendo a ordem dos itens. */
export function novidadesPorMes(lista: Novidade[]): { chave: string; nome: string; itens: Novidade[] }[] {
  const meses = new Map<string, Novidade[]>();
  for (const n of lista) meses.set(n.data.slice(0, 7), [...(meses.get(n.data.slice(0, 7)) ?? []), n]);
  return [...meses.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([chave, itens]) => ({ chave, nome: new Date(`${chave}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }), itens }));
}
