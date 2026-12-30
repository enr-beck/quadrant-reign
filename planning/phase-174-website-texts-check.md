# Phase 174: Erinnerung an die Website-Texte im Pull Request

> Übersicht: [plan.md](plan.md) · Stand: 🚧 umgesetzt, Pull Request offen (Auftrag des Users vom 2026-12-30)

## Ausgangslage
`apps/web/build/website-texts.ts` stellt das Spiel auf softcapgames.com vor. Kommt eine neue Funktion dazu, werden die Texte leicht vergessen. Ob sie inhaltlich stimmen, kann ein Test nicht beurteilen; er soll nur verhindern, dass niemand daran denkt.

## Entscheidungen
- **Auslöser:** mehr Einträge unter `### Added` als im Ziel-Branch, je Version gezählt. Umformulierte Einträge zählen nicht, Unterpunkte auch nicht.
- **Grün** auch, wenn sich `website-texts.ts` geändert hat oder die PR-Beschreibung die Zeile `Website texts: not affected, because <Grund>` enthält. Der Grund braucht mindestens zwei Wörter und zehn Buchstaben; der Platzhalter, „n/a“ und Zeilen in unsichtbaren HTML-Kommentaren gelten nicht.
- **Ort:** `apps/server/src/websiteTextsCli.ts` neben `changelogCli.ts`, dessen Parser `changelogSections` es nutzt.
- **Eigener Workflow** `website-texts.yml` statt eines Jobs in `ci.yml`, weil er auch beim Bearbeiten der Beschreibung läuft (`edited`) und keinen Pfadfilter hat.
- **Umbenannte offene Version** (z. B. 0.87.1 → 0.88.0): Alle ihre Einträge zählen als neu, weil je Version verglichen wird. Dann genügt die Zeile mit dem Grund.
- **Keine neue Version**, kein CHANGELOG-Eintrag: Im Spiel ändert sich nichts.

## Arbeitspakete
- [x] Skript mit Tests für alle Fälle, auch auf einem echten Merge-Commit
- [x] Workflow, CLAUDE.md, README
- [x] An den bisherigen Merges auf `master` ausprobiert, heutige Texte geprüft

## Statuslog
- 2026-12-30: Umgesetzt. Typecheck ✓, Unit-Tests 2151/2151 ✓. Die 58 bisherigen Merges geprüft: rot genau dort, wo „Added“ gewachsen ist, auch bei rein technischen Einträgen. Die Datei mit den Texten gibt es erst seit PR #62, davor konnte kein Merge sie ändern. Seitdem: alle grün, weil ohne neuen Eintrag.
- 2026-12-30: Texte (de/en) gegen den Stand 0.114.1 gelesen: Sie stimmen. Erfolge und Push-Benachrichtigungen kommen in ihnen nicht vor; die Erfolge zeigt die Website über die Höhepunkte aus den Neuigkeiten.

## Offene Punkte
- `master` hat keine Schutzregel. Eine rote Prüfung verhindert das Mergen erst, wenn „Website texts up to date“ dort als Pflicht-Check eingetragen ist (Entscheidung des Users).
