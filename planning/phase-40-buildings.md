# Phase 40: Drei neue Einrichtungen – Nanitenfabrik, Ressourcenbunker, Untergrundhangar

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-08 (Version 0.40.0) (Wunsch des Users vom 2026-12-08)

## Ziel & Scope
Die drei Einrichtungen aus der Vorlage (`planning/reference/star-attack-buildings.html`), die noch fehlen, kommen dazu. Eigene IDs, Namen in den Sprachdateien:

| ID | Deutsch | Englisch | Wirkung laut Vorlage |
|---|---|---|---|
| `naniteFactory` | Nanitenfabrik | Nanite Factory | Je % bebauter Quadranten −1 % Kosten für Einrichtungen, je 5 % −1 Tick Bauzeit; höchstens −20 % und −4 Ticks |
| `resourceBunker` | Ressourcenbunker | Resource Bunker | Je Bunker sind 5.000 Credits und 1.500 Titanium vor Sonden und Diebstahl geschützt |
| `undergroundHangar` | Untergrundhangar | Underground Hangar | Je Hangar 4 Schiffe weniger Kampfverluste |

**Nicht in dieser Phase:** neue Forschungen oder Aufträge zu den Einrichtungen.

## Entscheidungen
- **Kosten** (Vorlage nennt keine): Nanitenfabrik 3.000 Cr / 500 kt (wie Konstruktionshalle), Ressourcenbunker 2.000 Cr / 400 kt, Untergrundhangar 2.500 Cr / 600 kt. Bauzeit wie alle: `STANDARD_BUILD_TICKS`.
- **Nanitenfabrik:** Rabatt wirkt auf Einrichtungen (nicht auf Quadrantenkäufe), zusätzlich zum Rassenbonus (multiplikativ). Die Bauzeit-Verkürzung zählt volle 5 %-Stufen (abgerundet) und addiert sich zum Rassenbonus; Untergrenze bleibt `MIN_BUILD_TICKS`. Für die KI und die Anzeige gilt eine Wirkungsgrenze von 20 % der Quadranten.
- **Ressourcenbunker:** Geschützt ist `Bunker × 5.000` Credits und `Bunker × 1.500` Titanium. Der Aufklärungsbericht zeigt nur den ungeschützten Teil, Raub rechnet nur mit dem ungeschützten Teil. Gilt nicht für den Markt (eigene Ressourcen bleiben voll nutzbar).
- **Untergrundhangar:** Schützt die Schiffe **daheim** – also die Verluste des Verteidigers (Kampfschiffe). Angreifende Flotten sind nicht im Hangar. Die Ersparnis wirkt nach allen anderen Faktoren (Rasse, Schilde, Angriffs-Status). Gerettet werden zuerst die wertvollsten Schiffe (Wert wie beim Recycling). Der Kampfbericht zeigt, wie viele Schiffe die Hangars gerettet haben.
- **Spielstand-Version 14:** neue Einrichtungen mit Bestand 0 für alle Imperien. **Protokoll-Version 17** (neue Schlüssel in der Spielersicht und im Kampfbericht).
- **KI:** Alle Profile bekommen Anteile für die drei Einrichtungen; die Nanitenfabrik ist wie Späher-Station und Konstruktionshalle durch ihre Wirkungsgrenze gedeckelt.

## Arbeitspakete
- [x] AP1 game-core: Typen, Konstanten, Modifikatoren, Kampf, Spionage, Migration, KI, Tests
- [x] AP2 Web: Sprachdateien, Wirkungstext, Hilfe, Kampfbericht, Doku (`npm run docs`), E2E/Screenshots
- [x] AP3 Version 0.40.0, Changelog, Neuigkeiten

## Statuslog
- 2026-12-08: Phase angelegt.
- 2026-12-08: AP1–AP3 umgesetzt. Typecheck ok; Unit-Tests 454 (game-core, davon 12 neu in `buildings.test.ts`) + 172 + 214 grün; `npm run e2e` 132 bestanden (neu: Desktop-Test „Neue Einrichtungen“, Mobile-Test für alle vier Breiten); `npm run build -w apps/web` ok. Screenshots 40/41 (Desktop und Mobil) geprüft.

## Implementierungsnotizen
- `modifiers.ts`: `getNaniteFactoryDiscount`, `getNaniteFactoryTicks` (fließen in `getBuildingCost`/`getBuildingTicks`), `getBunkerProtection`/`getExposedResources`, `getHangarShelter`; `getBuildingEffectCap` kennt die Nanitenfabrik.
- `espionage.ts`: Aufklärung (`snapshot`) und Raub (`getTheftAmount`) nutzen `getExposedResources`; die KI wählt Raubziele ebenfalls nach dem ungeschützten Vorrat.
- `combat.ts`: `shelterLosses` nach `applyCombatLosses` beim Verteidiger; Recycling rechnet mit den Verlusten nach den Hangars. Neues Berichtsfeld `defenderSheltered`.
- KI-Mix je Profil: Nanitenfabrik 0,08, Bunker 0,03, Hangar 0,04; dafür Raumhafen/Mine bzw. Späher/Hallen etwas weniger (Summe bleibt 1).
- Nebenbei behoben: Die Quadranten-Ansicht zeigte die Grundbauzeit statt `getBuildingTicks` (fiel schon vorher bei Terranern/Sylphen auf).
- Die Gameplay-Doku (`npm run docs`) enthält keine Einrichtungstabelle – keine Änderung nötig.

## Offene Punkte
- Kosten der drei Einrichtungen sind geschätzt (Vorlage nennt keine); nach ersten Partien prüfen.
