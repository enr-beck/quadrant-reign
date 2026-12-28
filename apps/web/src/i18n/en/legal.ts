/** Privacy policy and imprint (phase 138). Part of the English texts, assembled in ../en.ts. */
import type { Messages } from '../de.ts';

export const legal: Messages['legal'] = {
  privacyLink: 'Privacy',
  imprintLink: 'Imprint',
  licensesLink: 'Licenses',
  versionLabel: (version: string) => `Version ${version}`,
  updated: 'As of 24 December 2026',
  backToStart: 'Back to start',
  backToGame: 'Back to the game',
  loading: 'Loading details …',
  missing: 'The operator details have not been set up on this server yet.',
  emailLabel: 'Email',
  privacy: {
    title: 'Privacy policy',
    intro:
      'Quadrant Reign is a private, non-commercial hobby project. There are no ads, no tracking, no analytics services and no cookies. Personal data is processed only as far as the game needs it. This page explains which data that is, what for and for how long.',
    controllerTitle: 'Controller',
    controllerIntro: 'The controller responsible for data processing (Art. 4(7) GDPR) is:',
    sections: [
      {
        title: 'Hosting and encryption',
        paragraphs: [
          'The website and the game server run on a server of Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Germany, in a data centre in the EU. Hetzner processes the data as a processor under Art. 28 GDPR; a data processing agreement is in place.',
          'All connections are encrypted with TLS (HTTPS and WSS).',
        ],
      },
      {
        title: 'Visiting the website',
        paragraphs: [
          'When you visit the site, your browser transmits technically necessary data, above all your IP address, so the page can be delivered. The web server keeps no access logs for this. The legal basis is Art. 6(1)(f) GDPR (legitimate interest in delivering the site).',
          'The former address on github.io only shows a notice that the game has moved. It is run by GitHub Inc. (USA); GitHub processes IP addresses on access according to its own privacy statement (docs.github.com/site-policy/privacy-policies). The transfer to the USA is based on the EU-US Data Privacy Framework. The notice carries the game data stored in your browser to the new address inside the link; that part of the link is never sent to any server.',
        ],
      },
      {
        title: 'Storage in your browser',
        paragraphs: [
          'The game keeps what it needs to work in your browser storage (localStorage): your single-player game, your online sign-in, settings such as language and appearance, and read markers (e.g. read messages and reports). This data stays on your device; single-player runs entirely in the browser. The basis is Section 25(2) no. 2 TDDDG, because the storage is strictly necessary for the game you asked for. You can delete it at any time in your browser settings.',
        ],
      },
      {
        title: 'Online play and account',
        paragraphs: [
          'For online play you create an account. The server stores your username, your password only as an irreversible hash, and the sign-ins of your devices, also only as hashes; a sign-in expires after 30 days. No email address is collected. Preferably do not use your real name as username.',
          'The game includes your empire with its name, emblem, race and all game actions. Other players see your empire name, your emblem and your results, for example in the ranking. The legal basis is Art. 6(1)(b) GDPR (providing the game you want to use).',
          'The game state of a season is kept until the season ends. After that, the final ranking (empire name, race, emblem, points) and an archive of the game state are kept permanently as the public result of the season (Art. 6(1)(f) GDPR).',
          'The server also stores your achievements with your account: which tiers you reached when and in which world, your best values and your ranks at the end of seasons. They are kept until you delete your account (Art. 6(1)(b) GDPR).',
        ],
      },
      {
        title: 'Push notifications',
        paragraphs: [
          'If you turn on push notifications in the settings, your browser creates a subscription with its vendor’s push service (e.g. Google Firebase Cloud Messaging for Chrome and Edge on Android, Mozilla for Firefox, Apple for Safari, Microsoft for Edge on Windows). The server stores the address of this subscription with its keys, your account, your login on the device and the chosen event types including their texts. The legal basis is Art. 6(1)(a) GDPR (your consent by turning it on).',
          'When a chosen event happens while you are not connected, the server sends an encrypted message to the push service, which delivers it to your device. The push service sees the subscription address, time and size, but not the content. Some providers are based in the USA; the transfer is based on the EU-US Data Privacy Framework.',
          'The subscription is deleted when you turn off push, delete your account or the push service reports it as invalid; it also lapses when your login ends (logging out, changing your password, after 30 days without use). You can withdraw your consent at any time in the game’s or the browser’s settings.',
        ],
      },
      {
        title: 'Chat, reports and battle reports',
        paragraphs: [
          'Chat messages are visible to the recipients in the respective channel. They are deleted after 90 days, also after a season has ended. If you report a message, the game staff see the report with its context; reports are deleted 90 days after they were made.',
          'Battle and espionage reports, as well as a log of these events for the game staff, are deleted after 90 days while the season is running. When a season ends, the reports are deleted; the log is kept with the empire names as part of the season archive (Art. 6(1)(f) GDPR).',
        ],
      },
      {
        title: 'Feedback',
        paragraphs: [
          'If you send feedback, the server stores your text and technical details (version, language, open view, screen width), and for online play also your username and empire. This serves to improve the game (Art. 6(1)(f) GDPR). If you delete your account, the feedback is kept without any link to you.',
        ],
      },
      {
        title: 'Security and server log',
        paragraphs: [
          'To protect against abuse (too many connections, sign-in attempts or messages), the server briefly processes your IP address in memory. On registration, password change, account deletion and rejected sign-ins it writes your IP address and username to its log. It also records suspicious requests there (invalid messages, game actions that are not allowed or are rejected unusually often), summarized by type and number, together with your username and empire or, if you are not signed in, your IP address; it does not store their content. The log is deleted after 14 days. The legal basis is Art. 6(1)(f) GDPR (security of the game).',
          'The server backs up the game data every hour. Backups are deleted after two days; until then they may still contain data that has already been deleted. Before a backup is restored, which is rare, the current state is backed up as well and deleted after 14 days at most. In addition, an encrypted copy of the backups is stored on a computer of the operator every day and deleted after 14 days.',
        ],
      },
      {
        title: 'Deleting your account and exporting your data',
        paragraphs: [
          'In the “Account” tab you can download your data and delete your account at any time. On deletion the AI takes over your empires in all worlds under a new name, your chat messages are removed, including those from earlier seasons, and feedback and archived rankings lose their link to your account. Empire names in the final rankings of past seasons remain as game results. In the other worlds this happens a few seconds later; a world that is not running catches up when it next starts. For this the server remembers the internal number of the deleted account and when it was created and deleted, but no name.',
        ],
      },
      {
        title: 'Recipients',
        paragraphs: [
          'The data is not sold and not passed on to third parties. The only recipient is the hosting provider as processor. There is no automated decision-making and no profiling.',
          'If you have turned on push notifications, your browser’s push service additionally receives the encrypted messages (see “Push notifications”).',
        ],
      },
      {
        title: 'Your rights',
        paragraphs: [
          'You have the right of access (Art. 15 GDPR), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20) and to object to processing based on legitimate interests (Art. 21). Please contact the address above.',
          'You can also lodge a complaint with a data protection supervisory authority, in particular in the EU member state where you live.',
        ],
      },
    ],
  },
  imprint: {
    title: 'Imprint',
    lead: 'Information pursuant to Section 5 DDG (German Digital Services Act)',
    note: 'Quadrant Reign is a private, non-commercial hobby project.',
  },
  licenses: {
    title: 'Licenses',
    intro: 'The game uses these open source libraries. These are their copyright notices and license texts.',
  },
};
