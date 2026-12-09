# Phase 57: Werte, Formeln und Zeiten offenlegen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.57.0) (Wunsch des Betreibers, 2026-12-09; Backlog P „Tooltip mit effektiven Schiffswerten“, „Zeiten und Größenordnungen verständlich machen“, Q „Berechnungen offenlegen“)

## Ausgangslage
Neue Spieler verstehen nicht, wie stark ihre Schiffe wirklich sind, wovon Dauern abhängen und auf welchen Formeln
Kampf, Spionage und Punkte beruhen (Feedback doslow, Diskussion im Live-Chat). Die Werft zeigt nur Grundwerte,
die Hilfe nennt Formeln nur verstreut und ohne die eigenen aktuellen Werte.

## Ziel & Scope
- Effektive Schiffswerte mit Aufschlüsselung (Grundwert, Rasse, Forschung, Gebäude) für Angriff, Verteidigung,
  Spionageangriff, Spionageabwehr, Kosten und Bauzeit – per ⓘ am Schiffsnamen in der Werft.
- Hilfe-Thema „Formeln & Zeiten“: eigene aktuelle Dauern (Einrichtung, Quadrantenkauf, Schiffe, Forschung je Ebene,
  Flugzeit von Flotte und Spionen) und die Formeln für Punkte, Kampfkraft, Verluste, Größenschutz, Eroberung, Spionage.
- **Nicht** im Scope: Rassenboni in die Schiffswerte verlegen (live #7, Balancing), Verluste nach Unterlegenheit abstufen.

## Entscheidungen
- Rechnung nur in `game-core` (`explain.ts`: `getShipStatsBreakdown`, `getDurationOverview`); der Client formatiert.
  Spionage-Boni als `getSpyAttackBonusParts`/`getSpyDefenseBonusParts` ausgelagert, damit Erklärung und echte
  Rechnung dieselben Bausteine nutzen. Ein Unit-Test vergleicht die Aufschlüsselung mit den Regelfunktionen für alle
  Rassen und Schiffe.
- Formeln in der Hilfe mit Zahlen aus `constants.ts` (wie die übrigen Hilfe-Themen), damit sie beim Balancing aktuell bleiben.
- Keine Protokoll- oder Spielstandänderung; trotzdem Minor-Version, weil `game-core` neue Funktionen bekommt (Phase).

## Arbeitspakete
- [x] game-core: `explain.ts`, Spionage-Boni als Bausteine, Unit-Tests
- [x] Web: ⓘ je Schiff in der Werft, Hilfe-Thema „Formeln & Zeiten“, Texte de/en
- [x] Browser-Test Desktop (`game.spec.ts`) und Smartphone (`mobile.spec.ts`), Screenshots geprüft
- [x] Version 0.57.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-09: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests 615 (game-core) + 173 (server) + 246 (web) grün,
  Web-Build ok. Playwright: „Werft erklärt effektive Schiffswerte …“, „Hilfe: Themen und Suche“ (chromium),
  „Effektive Schiffswerte und Formeln …“, „Info-Knöpfe …“ (mobile, iphone) grün.
- 2026-12-09: 0.57.1 Text- und Tonbenachrichtigungen (nur Client): Hinweise je Ereignisart, Ansicht „Einstellungen“ im Menü,
  Töne per Web Audio. Schalter als Knöpfe mit aria-pressed (native Checkboxen verletzen die Smartphone-Regeln).
  Unit-Tests (notifications, settings) grün; Playwright „Benachrichtigungen …“ (chromium), „Hinweis und Einstellungen …“,
  „alle Ansichten …“ (mobile, iphone), routes/settings (chromium) grün.

- 2026-12-09: 0.57.2 PWA (nur Client): Manifest, eigenes Symbol, theme-color nach Theme, Service Worker aus dem Build
  (Seiten zuerst Netz, Dateien zuerst Cache mit ignoreVary, version.json nie aus dem Cache). Offline-Neuladen gegen
  `vite preview` per Playwright-Skript geprüft (Tick und Anleitung offline). Unit-Tests pwa.test.ts, Playwright
  „Installierbare App …“ (chromium) grün.

## Offene Punkte
- Push-Benachrichtigungen bei geschlossenem Tab (Premium/Server) bauen auf dem Service Worker auf; noch nicht geplant.
- Ein Hinweis „App installieren“ im Spiel (beforeinstallprompt) fehlt bewusst; installiert wird über das Browser-Menü.
