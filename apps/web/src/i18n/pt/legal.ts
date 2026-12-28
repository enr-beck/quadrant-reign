/** Política de privacidade e Impressum (fase 138). Parte dos textos em português, reunidos em ../pt.ts. */
import type { Messages } from '../de.ts';

export const legal: Messages['legal'] = {
  privacyLink: 'Privacidade',
  imprintLink: 'Impressum',
  licensesLink: 'Licenças',
  versionLabel: (version: string) => `Versão ${version}`,
  updated: 'Versão de 24 de dezembro de 2026',
  backToStart: 'Voltar ao início',
  backToGame: 'Voltar ao jogo',
  loading: 'Carregando dados …',
  missing: 'Os dados do operador ainda não foram configurados neste servidor.',
  emailLabel: 'E-mail',
  privacy: {
    title: 'Política de privacidade',
    intro:
      'Quadrant Reign é um projeto pessoal, privado e sem fins comerciais. Não há anúncios, rastreamento, serviços de análise nem cookies. Dados pessoais são tratados apenas na medida em que o jogo precisa deles. Esta página explica quais dados são esses, para quê e por quanto tempo.',
    controllerTitle: 'Controlador',
    controllerIntro: 'O controlador responsável pelo tratamento de dados (art. 4(7) do RGPD) é:',
    sections: [
      {
        title: 'Hospedagem e criptografia',
        paragraphs: [
          'O site e o servidor do jogo rodam em um servidor da Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Alemanha, em um data center na UE. A Hetzner trata os dados como operadora nos termos do art. 28 do RGPD; existe um contrato de tratamento de dados.',
          'Todas as conexões são criptografadas com TLS (HTTPS e WSS).',
        ],
      },
      {
        title: 'Acesso ao site',
        paragraphs: [
          'Quando você acessa o site, seu navegador transmite dados tecnicamente necessários, sobretudo seu endereço IP, para que a página possa ser entregue. O servidor web não mantém registros de acesso para isso. A base legal é o art. 6(1)(f) do RGPD (interesse legítimo em entregar o site).',
          'O antigo endereço em github.io só mostra um aviso de que o jogo mudou de endereço. Ele é operado pela GitHub Inc. (EUA); o GitHub trata endereços IP no acesso conforme sua própria declaração de privacidade (docs.github.com/site-policy/privacy-policies). A transferência para os EUA se baseia no EU-US Data Privacy Framework. O aviso leva os dados do jogo guardados no seu navegador ao novo endereço dentro do link; essa parte do link nunca é enviada a nenhum servidor.',
        ],
      },
      {
        title: 'Armazenamento no seu navegador',
        paragraphs: [
          'O jogo guarda no armazenamento do seu navegador (localStorage) o que precisa para funcionar: seu jogo de um jogador, seu login online, ajustes como idioma e aparência, e marcadores de leitura (por ex. mensagens e relatórios lidos). Esses dados ficam no seu dispositivo; o modo um jogador roda inteiramente no navegador. A base é o § 25(2) n.º 2 da TDDDG, porque o armazenamento é estritamente necessário para o jogo que você pediu. Você pode apagá-los a qualquer momento nas configurações do navegador.',
        ],
      },
      {
        title: 'Jogo online e conta',
        paragraphs: [
          'Para jogar online, você cria uma conta. O servidor guarda seu nome de usuário, sua senha apenas como hash irreversível e os logins dos seus dispositivos, também só como hashes; um login expira após 30 dias. Nenhum endereço de e-mail é coletado. De preferência, não use seu nome real como nome de usuário.',
          'O jogo inclui seu império com nome, brasão, raça e todas as ações de jogo. Outros jogadores veem o nome do seu império, seu brasão e seus resultados, por exemplo no ranking. A base legal é o art. 6(1)(b) do RGPD (fornecimento do jogo que você quer usar).',
          'O estado de jogo de uma temporada é guardado até o fim da temporada. Depois disso, o ranking final (nome do império, raça, brasão, pontos) e um arquivo do estado de jogo são guardados permanentemente como resultado público da temporada (art. 6(1)(f) do RGPD).',
          'O servidor também guarda suas conquistas na sua conta: quais níveis você alcançou, quando e em qual mundo, seus melhores valores e suas posições no fim das temporadas. Elas ficam guardadas até você excluir a conta (art. 6(1)(b) do RGPD).',
        ],
      },
      {
        title: 'Notificações push',
        paragraphs: [
          'Se você ativar as notificações push nas configurações, seu navegador cria uma assinatura no serviço push do fabricante (p. ex. Google Firebase Cloud Messaging no Chrome e no Edge para Android, Mozilla no Firefox, Apple no Safari, Microsoft no Edge para Windows). O servidor armazena o endereço dessa assinatura com suas chaves, sua conta, seu login no dispositivo e os tipos de evento escolhidos com seus textos. A base legal é o art. 6.º, n.º 1, alínea a do RGPD (seu consentimento ao ativar).',
          'Quando um evento escolhido acontece enquanto você não está conectado, o servidor envia uma mensagem criptografada ao serviço push, que a entrega no seu dispositivo. O serviço push vê o endereço da assinatura, o horário e o tamanho, mas não o conteúdo. Alguns provedores têm sede nos EUA; a transferência se baseia no EU-US Data Privacy Framework.',
          'A assinatura é excluída quando você desativa o push, exclui sua conta ou o serviço push a informa como inválida; ela também expira com o fim do login (sair, mudar a senha, após 30 dias sem uso). Você pode revogar o consentimento a qualquer momento nas configurações do jogo ou do navegador.',
        ],
      },
      {
        title: 'Chat, denúncias e relatórios de batalha',
        paragraphs: [
          'Mensagens de chat ficam visíveis para os destinatários no respectivo canal. Elas são apagadas após 90 dias, também depois do fim de uma temporada. Se você denunciar uma mensagem, a equipe do jogo vê a denúncia com o contexto; denúncias são apagadas 90 dias após serem feitas.',
          'Relatórios de batalha e de espionagem, assim como um registro desses eventos para a equipe do jogo, são apagados após 90 dias enquanto a temporada está em andamento. Quando uma temporada termina, os relatórios são apagados; o registro é mantido com os nomes dos impérios como parte do arquivo da temporada (art. 6(1)(f) do RGPD).',
        ],
      },
      {
        title: 'Feedback',
        paragraphs: [
          'Se você enviar feedback, o servidor guarda seu texto e dados técnicos (versão, idioma, visão aberta, largura da tela) e, no jogo online, também seu nome de usuário e império. Isso serve para melhorar o jogo (art. 6(1)(f) do RGPD). Se você excluir sua conta, o feedback é mantido sem nenhum vínculo com você.',
        ],
      },
      {
        title: 'Segurança e registro do servidor',
        paragraphs: [
          'Para proteger contra abusos (conexões, tentativas de login ou mensagens demais), o servidor trata brevemente seu endereço IP na memória. No cadastro, na troca de senha, na exclusão da conta e em logins recusados, ele grava seu endereço IP e nome de usuário no registro. Ele também anota ali solicitações suspeitas (mensagens inválidas, ações de jogo não permitidas ou recusadas com frequência incomum), resumidas por tipo e quantidade, junto com seu nome de usuário e império ou, sem login, seu endereço IP; o conteúdo delas não é gravado. O registro é apagado após 14 dias. A base legal é o art. 6(1)(f) do RGPD (segurança do jogo).',
          'O servidor faz backup dos dados do jogo a cada hora. Os backups são apagados após dois dias; até lá, podem ainda conter dados já apagados. Antes de restaurar um backup, o que é raro, o estado atual também é salvo e apagado após no máximo 14 dias. Além disso, uma cópia criptografada dos backups é guardada todos os dias em um computador do operador e apagada após 14 dias.',
        ],
      },
      {
        title: 'Excluir sua conta e exportar seus dados',
        paragraphs: [
          'Na aba “Conta” você pode baixar seus dados e excluir sua conta a qualquer momento. Na exclusão, a IA assume seus impérios em todos os mundos com um novo nome, suas mensagens de chat são removidas, inclusive as de temporadas anteriores, e o feedback e os rankings arquivados perdem o vínculo com sua conta. Os nomes de impérios nos rankings finais de temporadas passadas permanecem como resultados do jogo. Nos outros mundos isso acontece alguns segundos depois; um mundo que não esteja em execução faz isso na próxima vez que iniciar. Para isso, o servidor guarda o número interno da conta excluída e as datas de criação e exclusão, mas nenhum nome.',
        ],
      },
      {
        title: 'Destinatários',
        paragraphs: [
          'Os dados não são vendidos nem repassados a terceiros. O único destinatário é o provedor de hospedagem, como operador. Não há decisões automatizadas nem criação de perfis.',
          'Se você ativou as notificações push, o serviço push do seu navegador também recebe as mensagens criptografadas (veja “Notificações push”).',
        ],
      },
      {
        title: 'Seus direitos',
        paragraphs: [
          'Você tem direito de acesso (art. 15 do RGPD), retificação (art. 16), apagamento (art. 17), limitação do tratamento (art. 18), portabilidade dos dados (art. 20) e de se opor ao tratamento baseado em interesses legítimos (art. 21). Entre em contato pelo endereço acima.',
          'Você também pode apresentar uma reclamação a uma autoridade de controle de proteção de dados, em especial no Estado-membro da UE onde você mora.',
        ],
      },
    ],
  },
  imprint: {
    title: 'Impressum',
    lead: 'Informações conforme o § 5 da DDG (Lei alemã de Serviços Digitais)',
    note: 'Quadrant Reign é um projeto pessoal, privado e sem fins comerciais.',
  },
  licenses: {
    title: 'Licenças',
    intro: 'O jogo usa estas bibliotecas de código aberto. Aqui estão os avisos de copyright e os textos das licenças no original em inglês.',
  },
};
