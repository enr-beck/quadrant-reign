# Phase 43: Spionage mit mehreren Schiffstypen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-08 (Version 0.43.0, getaggt und veröffentlicht 2026-12-08) (Spieler-Feedback #5, erneut lokal #10 vom 2026-12-07)

## Ausgangslage
Auf Spionagemissionen ging immer nur das Spionageschiff mit dem höchsten Spionageangriff (`getSpyShipType`).
Rassen mit zwei Spionageschiffen, deren zweites auch Spionageangriff hat (z. B. Terraner: Nachtfalke 2/1,
Signalwacht 1/2), konnten das zweite nie mitschicken. Gewünscht: „alle Sondentypen zur Auswahl wie beim Angriff“.

## Ziel & Scope
- Im Spionageformular alle eigenen Spionageschiffe mit Spionageangriff > 0 zur Auswahl, Anzahl je Typ, mehrere Typen gleichzeitig.
- Spionageschiffe ohne Spionageangriff (z. B. Ruhewächter der Sylphen) bleiben daheim und zählen nur zur Abwehr.

**Nicht in dieser Phase:** KI-Logik für gemischte Missionen (die KI baut und schickt weiter nur ihr stärkstes Spionageschiff,
damit sich das KI-Balancing nicht ändert); Anzeige der Spionezahl beim Opfer (eigener Backlog-Punkt).

## Entscheidungen
- **Aktion:** `SPY.spies` ist jetzt `ShipCounts` statt Zahl. Protokollversion 17 → 18 (Zahlform wird vom Parser abgelehnt).
- **Validierung** (`checkSpyShips`): nicht leer, bekannte Typen, eigene Rasse, `kind === 'spy'` und `spyAttack > 0`
  (sonst neuer Grund `NOT_A_SPY_AGENT`), positive ganze Anzahlen, höchstens der Bestand (`NOT_ENOUGH_SPIES`).
- **Spionageangriff:** Summe Anzahl × Spionageangriff je Typ, danach wie bisher Rasse, Tarnfelder, Missionsfaktor.
- **Verluste:** Gesamtzahl wie bisher aus `getSpyLosses` (Gesamtzahl der Spione), verteilt anteilig auf die Typen
  (`distributeSpyLosses`, größter Rest zuerst, bei Gleichstand Reihenfolge der Schiffstypen) – deterministisch, ohne PRNG.
- **Raub/Sabotage:** Obergrenzen je Spion zählen alle geschickten Schiffe.
- **Bericht:** `SpyReport.sent`/`lost` je Typ, optional (ältere Berichte im Spielstand haben sie nicht); `spiesSent`/`spiesLost`
  bleiben als Summen (Protokoll der feindlichen Aktionen, Zusammenfassung).
- `getAvailableSpies` zählt alle Schiffe, die auf Missionen gehen können.

## Arbeitspakete
- [x] game-core: `getSpyAgentTypes`, `countSpies`, `distributeSpyLosses`, `getSpyAttackPower(empire, ShipCounts, mission)`, `resolveSpyMission`
- [x] Aktion, Validierung, Reason, Protokoll (Version 18), KI unverändert im Verhalten
- [x] Unit-Tests: Agententypen, gemischter Spionageangriff, Verlustverteilung, Validierung, gemischte Mission mit Bericht, Protokoll lehnt Zahlform ab
- [x] Web: Spionageformular als Tabelle je Typ mit „Alle“, Summe und Spionageangriff; Bericht zeigt Entsandt/Verloren je Typ
- [x] Hilfe, `docs/gameplay*.md`, Browser-Tests (Desktop und Smartphone), Version 0.43.0

## Statuslog
- 2026-12-08: Umsetzung. Typecheck ok; Unit-Tests game-core 490, server 172, web 236 grün;
  E2E 148 bestanden (84 übersprungen, Breiten je Engine); Screenshots `54-spionage-mehrere-typen.png` und
  `mobile-*-43-spionage.png` geprüft.
