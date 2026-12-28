/**
 * Datenschutzerklärung und Impressum (Phase 138). Teil der deutschen Texte, zusammengesetzt in ../de.ts.
 * Name, Anschrift und Kontakt des Betreibers stehen nicht hier, sondern in `imprint.json` auf dem Server.
 * Fristen und Abläufe müssen zum Code und zur Serverkonfiguration passen (Datenaufnahme in
 * planning/phase-138-privacy-imprint.md); bei Änderungen dort auch hier nachziehen.
 */

export interface LegalSection {
  title: string;
  paragraphs: readonly string[];
}

export const legal = {
  privacyLink: 'Datenschutz',
  imprintLink: 'Impressum',
  licensesLink: 'Lizenzen',
  versionLabel: (version: string) => `Version ${version}`,
  updated: 'Stand: 24. Dezember 2026',
  backToStart: 'Zurück zum Start',
  backToGame: 'Zurück zum Spiel',
  loading: 'Angaben werden geladen …',
  missing: 'Die Angaben zum Betreiber sind auf diesem Server noch nicht hinterlegt.',
  emailLabel: 'E-Mail',
  privacy: {
    title: 'Datenschutzerklärung',
    intro:
      'Quadrant Reign ist ein privates, nicht kommerzielles Hobbyprojekt. Es gibt keine Werbung, kein Tracking, keine Analysedienste und keine Cookies. Personenbezogene Daten werden nur verarbeitet, soweit das Spiel sie braucht. Hier steht, welche das sind, wofür und wie lange.',
    controllerTitle: 'Verantwortlicher',
    controllerIntro: 'Verantwortlich für die Datenverarbeitung (Art. 4 Nr. 7 DSGVO) ist:',
    sections: [
      {
        title: 'Hosting und Verschlüsselung',
        paragraphs: [
          'Webseite und Spielserver laufen auf einem Server der Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Deutschland, in einem Rechenzentrum in der EU. Hetzner verarbeitet die Daten als Auftragsverarbeiter nach Art. 28 DSGVO; ein Vertrag zur Auftragsverarbeitung ist abgeschlossen.',
          'Alle Verbindungen sind per TLS verschlüsselt (HTTPS und WSS).',
        ],
      },
      {
        title: 'Aufruf der Webseite',
        paragraphs: [
          'Beim Aufruf überträgt dein Browser technisch nötige Daten, vor allem deine IP-Adresse, um die Seite auszuliefern. Der Webserver speichert dazu keine Zugriffsprotokolle. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Auslieferung der Seite).',
          'Die frühere Adresse unter github.io zeigt nur noch einen Umzugshinweis. Sie wird von GitHub Inc. (USA) betrieben; GitHub verarbeitet beim Aufruf IP-Adressen nach eigener Datenschutzerklärung (docs.github.com/site-policy/privacy-policies). Die Übermittlung in die USA stützt sich auf das EU-US Data Privacy Framework. Der Umzugshinweis nimmt deine im Browser gespeicherten Spieldaten im Link zur neuen Adresse mit; dieser Teil des Links wird an keinen Server gesendet.',
        ],
      },
      {
        title: 'Speicherung im Browser',
        paragraphs: [
          'Das Spiel speichert im Speicher deines Browsers (localStorage), was es zum Funktionieren braucht: den Einzelspiel-Stand, die Anmeldung beim Online-Spiel, Einstellungen wie Sprache und Darstellung sowie Lesemarken (z. B. gelesene Nachrichten und Berichte). Diese Daten bleiben auf deinem Gerät; das Einzelspiel läuft vollständig im Browser. Grundlage ist § 25 Abs. 2 Nr. 2 TDDDG, weil die Speicherung für das von dir gewünschte Spiel unbedingt erforderlich ist. Löschen kannst du sie jederzeit über die Browsereinstellungen.',
        ],
      },
      {
        title: 'Online-Spiel und Konto',
        paragraphs: [
          'Für das Online-Spiel legst du ein Konto an. Gespeichert werden dein Benutzername, dein Passwort nur als nicht umkehrbarer Hash und die Anmeldungen deiner Geräte, ebenfalls nur als Hash; eine Anmeldung läuft nach 30 Tagen ab. Eine E-Mail-Adresse wird nicht erhoben. Wähle als Benutzernamen am besten keinen Klarnamen.',
          'Zum Spiel gehören dein Imperium mit Name, Wappen, Rasse und allen Spielaktionen. Andere Spieler sehen deinen Imperiumsnamen, dein Wappen und deine Spielergebnisse, etwa in der Rangliste. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung des Spiels, das du nutzen möchtest).',
          'Der Spielstand einer Season wird bis zu ihrem Ende gespeichert. Danach bleiben die Endrangliste (Imperiumsname, Rasse, Wappen, Punkte) und ein Archiv des Spielstands dauerhaft erhalten, als öffentliches Ergebnis der Season (Art. 6 Abs. 1 lit. f DSGVO).',
          'Zu deinem Konto speichert der Server außerdem deine Erfolge: welche Stufen du wann und in welcher Welt erreicht hast, deine Bestwerte und deine Plätze am Ende von Seasons. Sie bleiben gespeichert, bis du dein Konto löschst (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      {
        title: 'Push-Meldungen',
        paragraphs: [
          'Schaltest du in den Einstellungen Push-Meldungen ein, legt dein Browser beim Push-Dienst seines Herstellers ein Abo an (z. B. Google Firebase Cloud Messaging bei Chrome und Edge auf Android, Mozilla bei Firefox, Apple bei Safari, Microsoft bei Edge unter Windows). Der Server speichert die Adresse dieses Abos mit seinen Schlüsseln, deinem Konto, deiner Anmeldung auf dem Gerät und den gewählten Ereignisarten samt ihren Texten. Rechtsgrundlage ist Art. 6 Abs. 1 lit. a DSGVO (deine Einwilligung durch das Einschalten).',
          'Tritt ein gewähltes Ereignis ein, während du nicht verbunden bist, schickt der Server eine verschlüsselte Meldung an den Push-Dienst, der sie an dein Gerät zustellt. Der Push-Dienst sieht dabei die Abo-Adresse, Zeitpunkt und Größe, aber nicht den Inhalt. Die Anbieter sitzen teils in den USA; die Übermittlung stützt sich auf das EU-US Data Privacy Framework.',
          'Das Abo wird gelöscht, wenn du Push ausschaltest, dein Konto löschst oder der Push-Dienst das Abo als ungültig meldet; es verfällt außerdem mit dem Ende der Anmeldung (Abmelden, Passwortänderung, nach 30 Tagen ohne Nutzung). Den Widerruf kannst du jederzeit in den Einstellungen des Spiels oder des Browsers erklären.',
        ],
      },
      {
        title: 'Chat, Meldungen und Berichte',
        paragraphs: [
          'Chatnachrichten sehen die Empfänger im jeweiligen Kanal. Sie werden nach 90 Tagen gelöscht, auch nach dem Ende einer Season. Meldest du eine Nachricht, sieht die Spielleitung die Meldung mit dem Zusammenhang; Meldungen werden 90 Tage nach Eingang gelöscht.',
          'Kampf- und Spionageberichte sowie ein Protokoll dieser Ereignisse für die Spielleitung werden nach 90 Tagen gelöscht, solange die Season läuft. Am Ende einer Season werden die Berichte gelöscht; das Protokoll bleibt mit den Imperiumsnamen als Teil des Season-Archivs erhalten (Art. 6 Abs. 1 lit. f DSGVO).',
        ],
      },
      {
        title: 'Feedback',
        paragraphs: [
          'Schickst du Feedback, speichert der Server deinen Text und technische Angaben dazu (Version, Sprache, geöffnete Ansicht, Bildschirmbreite), beim Online-Spiel auch Benutzername und Imperium. Das dient der Verbesserung des Spiels (Art. 6 Abs. 1 lit. f DSGVO). Löschst du dein Konto, bleibt das Feedback ohne Bezug zu dir erhalten.',
        ],
      },
      {
        title: 'Sicherheit und Server-Protokoll',
        paragraphs: [
          'Zum Schutz vor Missbrauch (zu viele Verbindungen, Anmeldeversuche oder Nachrichten) verarbeitet der Server deine IP-Adresse kurzzeitig im Arbeitsspeicher. Bei Registrierung, Passwortänderung, Kontolöschung und abgelehnten Anmeldungen schreibt er IP-Adresse und Benutzernamen in sein Protokoll. Auffällige Anfragen (ungültige Nachrichten, unzulässige oder gehäuft abgelehnte Spielaktionen) hält er dort zusammengefasst mit Art und Anzahl fest, zusammen mit Benutzername und Imperium oder, ohne Anmeldung, mit der IP-Adresse; Inhalte speichert er dabei nicht. Das Protokoll wird nach 14 Tagen gelöscht. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (Sicherheit des Spiels).',
          'Der Server sichert die Spieldaten stündlich. Die Sicherungen werden nach zwei Tagen gelöscht; bis dahin können sie bereits gelöschte Daten noch enthalten. Vor dem seltenen Zurückspielen einer Sicherung wird der aktuelle Stand zusätzlich gesichert und nach höchstens 14 Tagen gelöscht. Zusätzlich wird täglich eine verschlüsselte Kopie der Sicherungen auf einem Rechner des Betreibers abgelegt und nach 14 Tagen gelöscht.',
        ],
      },
      {
        title: 'Konto löschen und Daten exportieren',
        paragraphs: [
          'Im Reiter „Konto“ kannst du deine Daten jederzeit herunterladen und dein Konto löschen. Beim Löschen übernimmt die KI in allen Welten deine Imperien unter neuem Namen, deine Chatnachrichten werden auch aus früheren Seasons entfernt, und Feedback sowie archivierte Ranglisten verlieren den Bezug zu deinem Konto. Imperiumsnamen in den Endranglisten vergangener Seasons bleiben als Spielergebnis stehen. In den anderen Welten geschieht das wenige Sekunden später; läuft eine Welt gerade nicht, holt sie es beim nächsten Start nach. Dafür merkt sich der Server die interne Nummer des gelöschten Kontos sowie die Zeitpunkte von Anlage und Löschung, aber keinen Namen.',
        ],
      },
      {
        title: 'Empfänger',
        paragraphs: [
          'Die Daten werden nicht verkauft und nicht an Dritte weitergegeben. Empfänger ist nur der Hosting-Anbieter als Auftragsverarbeiter. Es findet keine automatisierte Entscheidungsfindung und kein Profiling statt.',
          'Hast du Push-Meldungen eingeschaltet, erhält zusätzlich der Push-Dienst deines Browsers die verschlüsselten Meldungen (siehe „Push-Meldungen“).',
        ],
      },
      {
        title: 'Deine Rechte',
        paragraphs: [
          'Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen (Art. 21). Wende dich dazu an die oben genannte Adresse.',
          'Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren, insbesondere in dem EU-Staat deines Aufenthalts.',
        ],
      },
    ] as readonly LegalSection[],
  },
  imprint: {
    title: 'Impressum',
    lead: 'Angaben gemäß § 5 DDG',
    note: 'Quadrant Reign ist ein privates, nicht kommerzielles Hobbyprojekt.',
  },
  licenses: {
    title: 'Lizenzen',
    intro: 'Das Spiel nutzt diese freien Bibliotheken. Hier stehen ihre Copyright-Vermerke und Lizenztexte im englischen Original.',
  },
};
