# Prüfung von Hilfe und Spielanleitung

Hilfe (`apps/web/src/i18n/de|en/help.ts`, Ansicht `views/Help.tsx`) und Spielanleitung „So wird gespielt“ (`docs/gameplay.de.md`, `docs/gameplay.md`) sind großteils von Hand geschrieben. Nur die Rassentabellen (`npm run docs`) und die Screenshots (Release-Skill, Schritt 6) werden automatisch aktualisiert. Deshalb werden die Texte regelmäßig gegen den aktuellen Spielstand geprüft (User, 2026-12-15).

**Rhythmus:** spätestens alle 3 Minor-Versionen. `apps/web/test/docs-review.test.ts` schlägt fehl, sobald die Version in `package.json` die fällige Version unten erreicht. Der Release-Skill weist darauf hin, sobald die Prüfung fällig ist. Eine Prüfung früher ansetzen, wenn eine Phase Bedienung, Ansichten oder Spielregeln deutlich umbaut.

<!-- Vom Test gelesen, Format beibehalten: -->
Fällig spätestens mit Version: 0.116.0

## Ablauf (Checkliste)
1. **Umfang bestimmen:** Die CHANGELOG-Abschnitte seit der letzten Prüfung (Tabelle unten) per `grep -n "^## \[" CHANGELOG.md` finden und nur diese lesen. Daraus die Liste der neuen, geänderten und entfernten Mechaniken, Ansichten, Reiter, Begriffe und Schaltflächen erstellen.
2. **Hilfe prüfen** (`help.ts`, nach Abschnitten per `grep -n` lesen: `faqItems`, `firstStepItems`, `glossaryItems`, `strategyItems`, `topics`):
   - Fehlt ein Thema zu einer neuen Mechanik oder Ansicht?
   - Beschreiben Texte Entferntes oder Umbenanntes (Reiter, Schaltflächen, Begriffe)?
   - Zahlen im Text (Kosten, Zeiten, Grenzen, Prozente) mit `packages/game-core/src/constants/` abgleichen. Besser: Zahl über Platzhalter aus den Konstanten einsetzen statt fest im Text.
   - Sprungmarken und Links aus anderen Ansichten auf Hilfethemen funktionieren noch (`grep -rn "#help" apps/web/src`).
3. **Spielanleitung prüfen** (`docs/gameplay.de.md` und `gameplay.md`, außerhalb von `races:start…end`): dieselben Fragen. Stimmt die Reihenfolge der ersten Schritte noch mit dem Spiel überein?
4. **Deutsch und Englisch abgleichen:** gleiche Abschnitte, gleiche Aussagen, gleiche Zahlen.
5. **Korrigieren:** Texte über den Skill `add-ui-text` ändern. Kleine Korrekturen ergeben eine Patch-Version bzw. werden in die offene Version eingearbeitet (mit Neuigkeiten-Eintrag „Hilfe/Anleitung aktualisiert“). Größere Lücken (z. B. ein neues Hilfethema mit Bildern) kommen in den Backlog oder in eine eigene Phase.
6. **Eintragen:** Zeile in der Tabelle unten ergänzen und „Fällig spätestens mit Version“ auf die geprüfte Minor-Version + 3 setzen (z. B. geprüft 0.100.x → 0.103.0). Danach `npx vitest run apps/web/test/docs-review.test.ts`.

## Erkenntnisse
- Die Hilfe ist robust bei Zahlen (alles über `HelpValues` aus den Konstanten), veraltet aber bei **neuen Funktionen**: Neue Reiter, Panels und Online-Funktionen bekamen bisher kein Hilfethema. Bei Phasen mit neuer Ansicht gleich das Hilfethema mitplanen.
- Die Anleitung `docs/gameplay*.md` enthält feste Zahlen (20 Ticks, 40 %, ±50 %, 2 %, 10 Einträge, 5 Plätze/50 Quadranten, 5 Allianzmitglieder). Bei Balancing-Änderungen an diesen Werten die Anleitung mitprüfen; Zählungen wie die Zahl der Aufträge besser ganz weglassen.

## Verlauf
| Datum | Geprüfte Version | Ergebnis |
|---|---|---|
| 2026-12-15 | – | Prüfung eingeführt |
| 2026-12-15 | 0.98.0 | Erste vollständige Prüfung (Neuigkeiten 0.85–0.98). Hilfe: neues Thema *Allianzen* (fehlte ganz), *Online-Partien* um Seasons/Hall of Fame/Chat-Reaktionen ergänzt, Bedienung um Kommandozentrale/Benachrichtigungen, Spionage/Kampf/Schutzregeln um Flotten im Anflug, Spionagerechner, heimkehrende Flotten, Etiketten in der Galaxie, Glossar um Allianz/Season. Anleitung: falsche Auftragszahl (13/8 statt 28/11, jetzt ohne Zahl), Einrichtungstabelle unvollständig (5 von 10), Nexium/Kampfrechner/Allianzen/Seasons fehlten, Ziehgriff der Warteschlange, Nexium-Markt, „Raumquadranten“. Zahlen der Hilfe kommen aus den Konstanten und waren korrekt. |
| 2026-12-16 | 0.101.0 | Prüfung der Neuigkeiten 0.99–0.101. Hilfe: Darstellungsgröße unter Einstellungen → Darstellung ergänzt, neuer Absatz zu Datenschutzerklärung und Impressum (Bedienung), Chat-Thema verweist für die Aufbewahrungsfristen auf die Datenschutzerklärung. Anleitung: Hinweis auf Datenschutzerklärung und Impressum unter „Hilfe und Neuigkeiten“. Wappenfarben, Aufklärungs-Code („Bericht kopieren“) und Kampfrechner stimmen; die Flotten-Rücklage der KI (0.101.0) beschreiben Hilfe und Anleitung nicht, da sie KI-Interna nicht erklären. Zahlen unverändert. |
| 2026-12-16 | 0.104.0 | Prüfung der Neuigkeiten 0.102–0.104. Hilfe (alle 8 Sprachen) und Anleitung: Versionsanzeige neben Datenschutzerklärung und Impressum ergänzt. Schattenkurier (0.102.0) steht in der Anleitung richtig (erzeugte Rassentabelle), Hilfe erwähnt keine Bunker-Umgehung; Sprachauswahl ist allgemein beschrieben und passt zu acht Sprachen; Kontextmenü/Neuladen der App (0.102.1) brauchen keine Erklärung. KI-Verhalten (Aufbau im Schutz 0.103.0, Wiederaufbau und Aufklärung 0.104.0) beschreiben Hilfe und Anleitung wie bisher nicht. Zahlen unverändert. |
| 2026-12-19 | 0.107.0 | Prüfung der Neuigkeiten 0.105–0.107. Hilfe (alle 8 Sprachen), Ansicht Warteschlange und Anleitung: Strenge Warteschlange wartet seit 0.106.0 auch auf Nexium (stand nur für Credits und Titanium da). Mitgliederliste der Allianz um die Rasse ergänzt. Meisterstufen, Einsatzreserve, Nexium-Synthese (mit Wirtschaftsentwicklung) und Ausbaustufen sind in Hilfe und Anleitung beschrieben. Die Admin-Ansicht beschreiben beide wie bisher nicht. |
| 2026-12-20 | 0.110.0 | Prüfung der Neuigkeiten 0.108–0.110. Hilfe (alle 8 Sprachen) und Anleitung: Höhe der Panels in der Kommandozentrale und der Tick-Knopf auf dem Smartphone (zeigt seit 0.109.1 den aktuellen Tick) ergänzt. „Nur ein Ausbau gleichzeitig“ und die Spionageverluste nach Kräfteverhältnis (0.108.0) stehen schon darin. Hervorhebung von Verbündeten in der Rangliste erklärt sich selbst; KI-Verhalten und Server-Log beschreiben beide wie bisher nicht. Zahlen unverändert. |
| 2026-12-20 | 0.110.0 | Prüfung der Neuigkeiten 0.108–0.110. Hilfe (alle 8 Sprachen) und Anleitung: Hervorhebung der eigenen Allianz in der Rangliste (0.108.0) ergänzt; Hinweis, dass der Klick auf „QUADRANT REIGN“ nur am Desktop geht (Titel auf dem Smartphone seit 0.109.1 ausgeblendet); Welten, Weltauswahl im Spiel und Eröffnung (0.110.0) beschrieben. Nur ein Ausbau gleichzeitig (0.108.0) und Spionageverluste nach Kräfteverhältnis (0.108.0) standen schon richtig drin; KI-Verfolgung davonziehender Rivalen beschreiben Hilfe und Anleitung wie bisher nicht. Zahlen unverändert. |
| 2026-12-23 | 0.113.0 | Prüfung der Neuigkeiten 0.111–0.113 (beim Umzug von Phase 159 nach 0.113.0). Hilfe (alle 8 Sprachen) und Anleitung: Versionsanzeige je Welt in der Weltauswahl (0.112.0) ergänzt. Anleitung: Push-Meldungen (0.112.0) unter „Während du weg warst“ ergänzt (Hilfe hatte sie schon). Rassen-Stil (0.113.0) steht in der Hilfe unter Bedienung; die Anleitung beschreibt Darstellungseinstellungen bewusst nicht. Spionage-Limit je Ziel und Tick (Phase 159) steht in Hilfe und Anleitung. Nächste Prüfung spätestens mit 0.116.0. |
