/** Politique de confidentialité et mentions légales (phase 138). Partie des textes français, assemblés dans ../fr.ts. */
import type { Messages } from '../de.ts';

export const legal: Messages['legal'] = {
  privacyLink: 'Confidentialité',
  imprintLink: 'Mentions légales',
  licensesLink: 'Licences',
  versionLabel: (version: string) => `Version ${version}`,
  updated: 'Version du 24 décembre 2026',
  backToStart: 'Retour à l’accueil',
  backToGame: 'Retour au jeu',
  loading: 'Chargement des informations …',
  missing: 'Les informations sur l’exploitant n’ont pas encore été configurées sur ce serveur.',
  emailLabel: 'E-mail',
  privacy: {
    title: 'Politique de confidentialité',
    intro:
      'Quadrant Reign est un projet de loisir privé et non commercial. Il n’y a ni publicité, ni pistage, ni service d’analyse, ni cookies. Les données personnelles ne sont traitées que dans la mesure où le jeu en a besoin. Cette page explique de quelles données il s’agit, dans quel but et pour combien de temps.',
    controllerTitle: 'Responsable du traitement',
    controllerIntro: 'Le responsable du traitement des données (art. 4, point 7, RGPD) est :',
    sections: [
      {
        title: 'Hébergement et chiffrement',
        paragraphs: [
          'Le site web et le serveur de jeu fonctionnent sur un serveur de Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Allemagne, dans un centre de données situé dans l’UE. Hetzner traite les données en tant que sous-traitant au sens de l’art. 28 RGPD ; un contrat de sous-traitance a été conclu.',
          'Toutes les connexions sont chiffrées par TLS (HTTPS et WSS).',
        ],
      },
      {
        title: 'Consultation du site',
        paragraphs: [
          'Lorsque vous consultez le site, votre navigateur transmet des données techniquement nécessaires, notamment votre adresse IP, afin que la page puisse être livrée. Le serveur web ne tient aucun journal d’accès à cet effet. La base juridique est l’art. 6, par. 1, point f, RGPD (intérêt légitime à la mise à disposition du site).',
          'L’ancienne adresse sur github.io affiche seulement un avis indiquant que le jeu a déménagé. Elle est exploitée par GitHub Inc. (États-Unis) ; GitHub traite les adresses IP lors de l’accès selon sa propre déclaration de confidentialité (docs.github.com/site-policy/privacy-policies). Le transfert vers les États-Unis repose sur le cadre de protection des données UE-États-Unis (EU-US Data Privacy Framework). L’avis transporte les données de jeu stockées dans votre navigateur vers la nouvelle adresse à l’intérieur du lien ; cette partie du lien n’est jamais envoyée à un serveur.',
        ],
      },
      {
        title: 'Stockage dans votre navigateur',
        paragraphs: [
          'Le jeu conserve ce dont il a besoin pour fonctionner dans le stockage de votre navigateur (localStorage) : votre partie solo, votre connexion en ligne, des paramètres comme la langue et l’apparence, ainsi que des marqueurs de lecture (p. ex. messages et rapports lus). Ces données restent sur votre appareil ; le mode solo fonctionne entièrement dans le navigateur. La base est l’article 25, paragraphe 2, n° 2, de la TDDDG (loi allemande), car ce stockage est strictement nécessaire au jeu que vous avez demandé. Vous pouvez le supprimer à tout moment dans les paramètres de votre navigateur.',
        ],
      },
      {
        title: 'Jeu en ligne et compte',
        paragraphs: [
          'Pour jouer en ligne, vous créez un compte. Le serveur stocke votre nom d’utilisateur, votre mot de passe uniquement sous forme de hachage irréversible, et les connexions de vos appareils, également sous forme de hachage uniquement ; une connexion expire après 30 jours. Aucune adresse e-mail n’est collectée. N’utilisez de préférence pas votre vrai nom comme nom d’utilisateur.',
          'Le jeu comprend votre empire avec son nom, son blason, sa race et toutes les actions de jeu. Les autres joueurs voient le nom de votre empire, votre blason et vos résultats, par exemple dans le classement. La base juridique est l’art. 6, par. 1, point b, RGPD (fourniture du jeu que vous souhaitez utiliser).',
          'L’état de jeu d’une saison est conservé jusqu’à la fin de la saison. Ensuite, le classement final (nom de l’empire, race, blason, points) et une archive de l’état de jeu sont conservés durablement comme résultat public de la saison (art. 6, par. 1, point f, RGPD).',
          'Le serveur stocke également vos succès avec votre compte : quels paliers vous avez atteints, quand et dans quel monde, vos meilleures valeurs et vos rangs en fin de saison. Ils sont conservés jusqu’à la suppression de votre compte (art. 6, par. 1, point b, RGPD).',
        ],
      },
      {
        title: 'Notifications push',
        paragraphs: [
          'Si tu actives les notifications push dans les paramètres, ton navigateur crée un abonnement auprès du service push de son éditeur (p. ex. Google Firebase Cloud Messaging pour Chrome et Edge sur Android, Mozilla pour Firefox, Apple pour Safari, Microsoft pour Edge sous Windows). Le serveur enregistre l’adresse de cet abonnement avec ses clés, ton compte, ta connexion sur l’appareil et les types d’événements choisis avec leurs textes. La base juridique est l’art. 6, par. 1, point a du RGPD (ton consentement par l’activation).',
          'Lorsqu’un événement choisi se produit pendant que tu n’es pas connecté, le serveur envoie un message chiffré au service push, qui le remet à ton appareil. Le service push voit l’adresse de l’abonnement, l’heure et la taille, mais pas le contenu. Certains fournisseurs sont établis aux États-Unis ; le transfert repose sur le cadre de protection des données UE-États-Unis (Data Privacy Framework).',
          'L’abonnement est supprimé lorsque tu désactives le push, supprimes ton compte ou que le service push le signale comme invalide ; il expire aussi à la fin de ta connexion (déconnexion, changement de mot de passe, après 30 jours sans utilisation). Tu peux retirer ton consentement à tout moment dans les paramètres du jeu ou du navigateur.',
        ],
      },
      {
        title: 'Chat, signalements et rapports de combat',
        paragraphs: [
          'Les messages du chat sont visibles par les destinataires du canal concerné. Ils sont supprimés après 90 jours, y compris après la fin d’une saison. Si vous signalez un message, l’équipe du jeu voit le signalement avec son contexte ; les signalements sont supprimés 90 jours après avoir été faits.',
          'Les rapports de combat et d’espionnage, ainsi qu’un journal de ces événements pour l’équipe du jeu, sont supprimés après 90 jours pendant la saison. À la fin d’une saison, les rapports sont supprimés ; le journal est conservé avec les noms des empires dans l’archive de la saison (art. 6, par. 1, point f, RGPD).',
        ],
      },
      {
        title: 'Retours',
        paragraphs: [
          'Si vous envoyez un retour, le serveur stocke votre texte et des informations techniques (version, langue, vue ouverte, largeur d’écran), et en ligne également votre nom d’utilisateur et votre empire. Cela sert à améliorer le jeu (art. 6, par. 1, point f, RGPD). Si vous supprimez votre compte, le retour est conservé sans aucun lien avec vous.',
        ],
      },
      {
        title: 'Sécurité et journal du serveur',
        paragraphs: [
          'Pour se protéger des abus (trop de connexions, de tentatives de connexion ou de messages), le serveur traite brièvement votre adresse IP en mémoire. Lors d’une inscription, d’un changement de mot de passe, d’une suppression de compte et de connexions refusées, il inscrit votre adresse IP et votre nom d’utilisateur dans son journal. Il y consigne aussi les requêtes suspectes (messages non valides, actions de jeu non autorisées ou refusées anormalement souvent), résumées par type et par nombre, avec votre nom d’utilisateur et votre empire ou, sans connexion à un compte, votre adresse IP ; leur contenu n’est pas enregistré. Le journal est supprimé après 14 jours. La base juridique est l’art. 6, par. 1, point f, RGPD (sécurité du jeu).',
          'Le serveur sauvegarde les données de jeu toutes les heures. Les sauvegardes sont supprimées après deux jours ; jusque-là, elles peuvent encore contenir des données déjà supprimées. Avant la restauration d’une sauvegarde, ce qui est rare, l’état actuel est lui aussi sauvegardé, puis supprimé au plus tard après 14 jours. En outre, une copie chiffrée des sauvegardes est déposée chaque jour sur un ordinateur de l’exploitant et supprimée après 14 jours.',
        ],
      },
      {
        title: 'Supprimer votre compte et exporter vos données',
        paragraphs: [
          'Dans l’onglet « Compte », vous pouvez à tout moment télécharger vos données et supprimer votre compte. Lors de la suppression, l’IA reprend vos empires dans tous les mondes sous un nouveau nom, vos messages de chat sont effacés, y compris ceux des saisons passées, et les retours ainsi que les classements archivés perdent leur lien avec votre compte. Les noms d’empire figurant dans les classements finaux des saisons passées restent en tant que résultats de jeu. Dans les autres mondes, cela se fait quelques secondes plus tard ; un monde à l’arrêt le fait à son prochain démarrage. Pour cela, le serveur conserve le numéro interne du compte supprimé ainsi que les dates de création et de suppression, mais aucun nom.',
        ],
      },
      {
        title: 'Destinataires',
        paragraphs: [
          'Les données ne sont ni vendues ni transmises à des tiers. Le seul destinataire est l’hébergeur en tant que sous-traitant. Il n’y a aucune prise de décision automatisée ni aucun profilage.',
          'Si tu as activé les notifications push, le service push de ton navigateur reçoit en plus les messages chiffrés (voir « Notifications push »).',
        ],
      },
      {
        title: 'Vos droits',
        paragraphs: [
          'Vous disposez d’un droit d’accès (art. 15 RGPD), de rectification (art. 16), d’effacement (art. 17), de limitation du traitement (art. 18), de portabilité des données (art. 20) et d’opposition aux traitements fondés sur l’intérêt légitime (art. 21). Veuillez contacter l’adresse ci-dessus.',
          'Vous pouvez également introduire une réclamation auprès d’une autorité de contrôle de la protection des données, en particulier dans l’État membre de l’UE où vous résidez.',
        ],
      },
    ],
  },
  imprint: {
    title: 'Mentions légales',
    lead: 'Informations conformément à l’article 5 de la DDG (loi allemande sur les services numériques)',
    note: 'Quadrant Reign est un projet de loisir privé et non commercial.',
  },
  licenses: {
    title: 'Licences',
    intro: 'Le jeu utilise ces bibliothèques libres. Voici leurs mentions de copyright et leurs textes de licence, en version originale anglaise.',
  },
};
