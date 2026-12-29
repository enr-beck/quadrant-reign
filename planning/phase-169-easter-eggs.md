# Phase 169: Verstecke in der Oberfläche und Sammelalbum

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.113.1

## Ziel & Scope
- Kleine Überraschungen beim Anklicken (Wunsch des Users, 2026-12-24): Mütze, Wappen in der Kommandozentrale, Teile der Weihnachts- und Neujahrsgrafik.
- Weitere Verstecke aus einer Vorschlagsliste, vom User alle gewählt: Heimatwelt in der Werft, Komet über der Galaxie, Abspann über die Versionsnummer, Tastenfolge mit Flottenparade, Chatbefehle `/dance` und `/snowball`, Sammelalbum.
- **Nicht** im Scope: Belohnungen oder Spielregeln.

## Entscheidungen
- **Reihum statt zufällig:** Jeder Klick macht das Nächste aus der Liste, ab einem zufälligen Anfang (`createRotation`). So wiederholt sich nichts, bevor alles dran war.
- **Wappen ganzjährig**, Mütze und Festgrafiken nur mit den saisonalen Effekten. Jeder zwölfte Klick aufs Wappen: „sauber poliert“.
- **Mütze blockiert nichts:** Auf dem Handy öffnet ein Tipp auf die Mütze trotzdem die Gruppe „Imperium“; auf dem Schriftzug folgt sie dem Link nicht.
- **Heimatwelt** antwortet nach drei Klicks, bei jeder Rasse anders. **Komet:** alle 40 s mit 15 %, solange die Galaxie offen ist.
- **Tastenfolge** ↑ ↑ ↓ ↓ ← → ← → B A, nicht beim Schreiben. Ohne Tastatur nicht erreichbar.
- **Chatbefehle ohne Serveränderung:** Verschickt wird der Befehl als gewöhnliche Nachricht (`/snowball <Name>`), jeder Client macht daraus eine Szene in seiner Sprache (`chatFun.ts`, `ChatFunScene.tsx`). Ältere Versionen zeigen den Befehl als Text. In `/help` stehen sie nicht. Gespielt wird die Szene nur in den ersten 10 s nach dem Senden.
- **Album** unter Einstellungen → Spiel, je Browser (`quadrant-reign.finds`), 15 Einträge; ungefundene nennt es nicht.
- **Reduzierte Bewegung:** nur Sprüche und Farben. Die Neuigkeiten verraten nur einen Teil.

## Technik
- `game/easterEggs.ts` Meldungen (`showEgg`, `discover`) und Reihenfolge · `EggStage.tsx` Ebene über der Ansicht, auch für die Pakete vom Schlitten · `game/finds.ts` Album · `SantaHat.tsx`, `OwnCrest.tsx`, `Homeplanet.tsx`, `Comet.tsx`, `VersionCredits.tsx`, `FindsPanel.tsx`, `useParadeKeys.ts` · `eggs.css`; Klickflächen der Festgrafiken in `HolidayGreeting.tsx` (`winter-hits`) und `winter.css` · Texte `eggs` in `app.ts` aller Sprachen.

## Arbeitspakete
- [x] Mütze, Wappen, Festgrafiken
- [x] Heimatwelt, Komet, Abspann, Tastenfolge, Album
- [x] Texte in allen acht Sprachen
- [x] Unit- und Browser-Tests, Desktop und Smartphone
- [x] Version 0.113.1, CHANGELOG, Neuigkeiten
- [x] Voller E2E-Lauf auf GitHub, Tag

## Statuslog
- 2026-12-24: Umsetzung; Typecheck, Unit-Tests und Build grün. Browser-Tests lokal grün (easter-eggs, settings, emblem, accessibility in Chromium; mobile/start-nav gezielt mit 412 und 360 px). WebKit läuft auf GitHub.
- 2026-12-24: PRs #53, #54, #55 gemerged (`8a9ebb2`), CI und voller E2E-Lauf (alle drei Projekte) grün. Screenshots erneuert (`9df6dbd`), Tag `v0.113.1` (User); Release, Deploy web und Pages grün. Übersicht, Einzelspiel und Oberfläche von Prisma auf 0.113.1, im Browser ohne Fehler (Server Prisma bleibt 0.113.0, Patch-Tag). Deploy auf Vega/Altair vom User gewählt.
- 2026-12-27: v0.113.1 auf Vega/Altair freigegeben (Lauf 51486866928, Freigabe durch den User), beide Welten gesund.
- 2026-12-27: Vega und Altair vom User freigegeben und auf `v0.113.1` deployt (Lauf 51486866928, grün). Server und Oberfläche beider Welten 0.113.1, `ok`, Protokoll 57; Weltseiten im Browser ohne Fehler, WebSocket verbunden.
- 2026-12-29: Smartphone-Test „Verstecke“ scheiterte zufällig, wenn der erste Mützentrick der Schlitten war (fliegt 13 s über den Rand, Layoutprüfung wartet 5 s). Mit festem Zufallswert nachgestellt; `layoutReport` nimmt Schlitten, Flotten und Funken jetzt aus der Randprüfung aus, danach 10 von 10 Läufen mit Schlitten grün.

## Offene Punkte
- Keine (PRs #53 und #54, ebenfalls 0.113.1, sind eingearbeitet).
