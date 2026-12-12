# Phase 42: Kampfrechner

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-08 (Version 0.42.0, getaggt und veröffentlicht 2026-12-08) (Wunsch des Users vom 2026-12-08)

## Ausgangslage
Vor einem Angriff muss man die Verteidigung des Ziels heute im Kopf ausrechnen: Schiffe aus dem
Aufklärungsbericht × Verteidigungswerte der Rasse × Boni (Rasse, Verteidigungsgürtel, Späher-Stationen)
plus Grundverteidigung der Quadranten, dazu ±10 % Zufall. Der Aufklärungsbericht enthält die
Forschungsstufen (`SpyIntel.research`), die Berichtsansicht zeigt sie aber nicht an.

## Ziel & Scope
Ein Kampfrechner im Spiel:
1. **Gegner eingeben:** Rasse, Quadranten, Schiffe (die Schiffstypen der gewählten Rasse), kampfrelevante
   Forschung (Verteidigungsgürtel, Verstärkte Schilde) und Gebäude (Späher-Stationen, Untergrundhangars).
2. **Gegner übernehmen:** aus einem der letzten eigenen erfolgreichen Aufklärungsberichte (Auswahlliste)
   oder per Copy & Paste eines Berichts (auch von Mitspielern). Die Felder werden befüllt und bleiben editierbar.
3. **Anzeige:** Verteidigungskraft des Gegners (Spanne durch den Zufall) mit Aufschlüsselung der Faktoren.
4. **Eigene Flotte ausprobieren:** Anzahl je eigenem Kampfschiff eingeben (vorbelegt mit den Schiffen daheim);
   eigene Rassenboni, Waffentechnologie und Späher-Stationen werden automatisch aus dem eigenen Imperium
   genommen. Anzeige: Angriffskraft, Ergebnis (sicherer Sieg / Sieg mit x % Wahrscheinlichkeit / chancenlos),
   voraussichtliche Verluste beider Seiten und eroberte Quadranten.
5. **Hilfe beim Bemessen:** je Schiffstyp die Anzahl, die zusätzlich nötig wäre, damit der Sieg sicher ist.

6. **Flotte ins Angriffsformular übernehmen** (nachträglich auf Wunsch des Users vor dem Push, noch in 0.42.0):
   Feld „Ziel“ (aus dem Bericht vorbelegt oder wählbar, setzt Rasse und Angriffs-Status); der Knopf öffnet
   `#galaxy/attack-<Ziel>` mit vorbelegter Flotte (höchstens die Schiffe daheim).

**Nicht in dieser Phase:** Spionage-Rechner; Rechnen mit Flotten, die gerade unterwegs sind.

## Entscheidungen (vom User bestätigt 2026-12-08: eigener Reiter, Siegchance in %, Einfügen per Code und als Text)
- **Formeln nur in game-core:** neue reine Funktion `simulateCombat(attacker, defender, ships)` mit einem
  schmalen Profil-Typ `CombatProfile` (Rasse, Quadranten, Schiffe, Forschung, Gebäude). Die bestehenden
  Funktionen in `combat.ts` (`getAttackMultiplier`, `getDefensePower`, `getLossModifier`, …) nehmen dieses
  Profil statt `Empire` an – `Empire` passt strukturell weiter, der echte Kampf und der Rechner nutzen
  also exakt dieselben Formeln. Ein Unit-Test prüft: Rechner-Spanne enthält das Ergebnis von `resolveBattle`.
- **Zufall:** Angriff und Verteidigung schwanken je ±`COMBAT_RANDOM_VARIANCE`. Der Rechner gibt die
  Siegwahrscheinlichkeit exakt an (zwei gleichverteilte Faktoren, geschlossene Formel) und Verluste für
  den mittleren Fall.
- **Angriffs-Status des Ziels** (gelb/rot senkt nur die Verluste des Verteidigers) und Racherecht:
  Status als Auswahlfeld, vorbelegt aus der Galaxie, wenn das Ziel bekannt ist.
- **Austauschformat:** Ein Button „Kopieren“ am Aufklärungsbericht legt einen kompakten, sprachunabhängigen
  Textblock in die Zwischenablage (Kopfzeile mit Version, dann IDs und Zahlen). `formatIntel`/`parseIntel`
  liegen in game-core (keine Anzeigetexte, gut testbar). Das Einlesen ist tolerant (Leerzeichen,
  Zeilenumbrüche, Text drumherum aus dem Chat).
- **Zusätzlich angezeigten Berichtstext einlesen** (Entscheidung des Users 2026-12-08: „Beides“): Wer den
  sichtbaren Bericht markiert und einfügt, bekommt die Felder ebenfalls befüllt. Das Einlesen liegt in
  `apps/web` (hängt an den Namen aus `de.ts`/`en.ts`), erkennt beide Sprachen und meldet, was es nicht
  zuordnen konnte. Die Rasse ergibt sich aus den Schiffsnamen.
- **Ort in der UI:** eigener Reiter „Kampfrechner“ (`#calculator`), Link „Im Kampfrechner öffnen“ an jedem
  erfolgreichen Aufklärungsbericht (`#calculator/<Bericht-ID>`) und in der Galaxie beim Ziel.
- **Berichtsansicht:** zeigt künftig auch die Forschungsstufen aus dem Aufklärungsbericht.
- Kein Protokoll- und Spielstandwechsel; Minor-Version 0.42.0, weil es eine größere Änderung ist.

## Arbeitspakete
- [x] AP1 game-core: `CombatProfile`, Kampffunktionen darauf umstellen, `simulateCombat` (Kräfte, Spanne,
  Siegwahrscheinlichkeit, Verluste, Eroberung, nötige Schiffe je Typ), Konstanten; Unit-Tests inkl. Abgleich
  mit `resolveBattle`
- [x] AP2 game-core: `formatIntel`/`parseIntel` (Version, Rasse, Ziel-ID optional, Tick) mit Tests
  (Rundlauf, fehlerhafte Eingaben, Text drumherum)
- [x] AP3 web: Reiter Kampfrechner (Formular Gegner, Berichtsauswahl, Einfügen, eigene Flotte, Ergebnis),
  Texte DE/EN, Hilfe-Thema
- [x] AP4 web: Berichte – Forschung anzeigen, „Kopieren“ und „Im Kampfrechner öffnen“
- [x] AP5 Tests: Playwright (Bericht übernehmen, Einfügen, Ergebnis ändert sich mit der Flotte), mobile.spec,
  Screenshots prüfen
- [x] AP6 Version 0.42.0, CHANGELOG, Neuigkeiten, README/Doku
- [x] AP7 Flotte ins Angriffsformular übernehmen (`game/attackDraft.ts`, Galaxie-Unterziel `attack-<Ziel>`), Browser-Test

## Statuslog
- 2026-12-08: Plan angelegt.
- 2026-12-08: AP1–AP6 umgesetzt. Typecheck ✅, Unit-Tests ✅ (game-core 483, server 172, web 236), `npm run build -w apps/web` ✅, `npm run e2e` ✅ (143 bestanden, 80 übersprungen = andere Engine/Breite).

## Implementierungsnotizen
- `combat.ts`: Kampffunktionen nehmen `CombatProfile` bzw. `Pick<Empire, …>`; `settleBattle` (Verluste, Hangars, Eroberung, Recycling) wird von `resolveBattle` und `simulateCombat` genutzt.
- `calculator.ts`: `getWinChance` exakt (Integral über den Clamp einer fallenden Geraden), `simulateCombat` mit Spannen, Aufschlüsselung, Ergebnis bei mittlerem Zufall und `extraForSureWin` je eigenem Kampfschiffstyp; `formatIntel`/`parseIntel` (Format `[QR-INTEL v1 race=… target=… tick=… q=… cr=… ti=… b=id:n,… s=… r=…]`).
- Web: `views/Calculator.tsx` (Stand bleibt beim Reiterwechsel im Speicher), `game/reportText.ts` (angezeigter Bericht DE/EN, Test für alle Rassen und beide Sprachen), `game/intel.ts` `reconReports`. Berichte zeigen die Forschung (`reports.researchValue`) und haben „Bericht kopieren“ (Fallback-Textfeld ohne Zwischenablage) und „Im Kampfrechner öffnen“; die Galaxie verlinkt beim Angriff.
- Gegnertabelle zeigt alle Kampfschiffe der Rasse, auch mit Verteidigung 0 (z. B. Klauenjäger), damit übernommene Schiffe sichtbar sind.

## Offene Punkte
- Später möglich: Spionage-Rechner.
