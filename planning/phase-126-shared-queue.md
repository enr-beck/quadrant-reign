# Phase 126: Gemeinsame Bau-Warteschlange

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.96.0) (Backlog „Gemeinsame Bau-Warteschlange“, live #1, #2, #3, doslow)

## Ausgangslage
Seit Phase 54 gibt es vier getrennte Warteschlangen (Quadranten, Einrichtungen, Schiffe, Forschung), je mit eigener strenger Reihenfolge; abgearbeitet in fester Reihenfolge der Arten. Spieler wollten eine Liste für alles, die sie selbst sortieren, und die Wahl, ob ein teurer Eintrag alles aufhält oder der erste machbare startet.

## Ziel & Scope
- **Eine Liste** `Empire.queue` statt `queues` je Art; Einreihen hängt hinten an, Höchstzahl bleibt `QUEUE_MAX_ENTRIES` (10) **je Art**.
- **Sortieren:** `QUEUE_MOVE` mit `up`/`down`/`top` in der ganzen Liste; `sameKind: true` springt am nächsten Eintrag derselben Art vorbei (Panels in Quadranten, Werft, Forschung zeigen weiter nur ihre Art).
- **Drag & Drop** (Entscheidung des Users vom 2026-12-14, nachgereicht in 0.96.0): Ziehen am Griff ⠿ im Reiter (ganze Liste) und in den Art-Panels (nur ihre Art); `QUEUE_MOVE` mit `direction: 'to'` und `index`.
- **Schalter** `SET_QUEUE_MODE`: `strict` (Standard) / `firstPossible`, gespeichert als `Empire.queueMode` (fehlt = strict).
- **Neuer Reiter „Warteschlange“** (Gruppe Imperium): „In Arbeit“ (laufende Aufträge, gleiches Panel wie in der Kommandozentrale) und die gemeinsame Liste mit Art-Icon, Status je Eintrag, ⤒ ↑ ↓ ✕, „Leeren“ und Schalter.
- **Nicht** im Scope: Wiederholungsaufträge, KI nutzt keine Warteschlange (bleibt so).

## Entscheidungen
- **Strenge Reihenfolge, wie genau?** Wörtlich „alles wartet auf den ersten“ würde Bau und Forschung gegenseitig blockieren (eine eingereihte Forschung wartet fast immer auf die laufende). Deshalb: Wartet ein Eintrag auf **Credits oder Titanium**, startet nichts darunter (die Ressourcen bleiben für ihn reserviert, das ist der Sinn der Reihenfolge). Wartet er auf **Platz, Kapazität oder die laufende Forschung** (betrifft nur seine Art), warten nur spätere Einträge **derselben Art**. Das entspricht für jede Art dem bisherigen Verhalten und ergänzt die Priorität über Arten hinweg.
- **Erstes machbares:** ein Durchgang von oben nach unten, jeder Eintrag wird gegen den Stand nach den schon gestarteten geprüft; die Reihenfolge entscheidet, wer bei knappen Ressourcen zuerst dran ist.
- **Verwerfen nur, wenn nichts darüber wartet:** Ein ungültiger Eintrag (z. B. Schiff ohne nötige Einrichtung, Forschung auf Höchststufe) bleibt stehen, solange ein früherer Eintrag noch wartet, denn der kann ihn noch gültig machen. Gilt in beiden Modi. Vorher wurden ungültige Einträge sofort verworfen, wenn sie oben in ihrer Art standen.
- **Eine Regel, zwei Nutzer:** `stepQueueEntry`/`planQueue` in `queues.ts` entscheidet Start/Warten/Verwerfen; der Tick ruft es mit dem jeweils neuen Stand auf, die Oberfläche zeigt mit `planQueue` eine Vorschau je Eintrag (ohne Verbrauch früherer Starts, daher „startet“ für mehrere bezahlbare Einträge möglich).
- **Höchstzahl je Art** statt einer Gesamtzahl: keine Änderung der Grenzen für bestehende Spielstände und Server-Limits (Nachrichtenzahl beim Leeren bleibt ≤ 40).
- **Spielstand 25 → 26:** Migration führt die Listen je Art zusammen (immer der kleinste nächste Kopf, damit eine umsortierte Reihenfolge je Art erhalten bleibt). Protokollversion 50 → 51.
- **Version:** in die offene Version 0.96.0 eingearbeitet (noch kein Tag).
- **Drag & Drop als Richtung `to` von `QUEUE_MOVE`** statt einer eigenen Aktion: dieselbe Prüfung, derselbe Parser und `sameKind` gelten weiter; `index` ist die Zielposition (0-basiert) in der ganzen Liste bzw. mit `sameKind` unter den Einträgen derselben Art. Der Eintrag landet vor (nach oben) bzw. hinter (nach unten) dem Eintrag, der dort steht; andere Arten bleiben, wo sie sind. Ein Zug = eine Aktion (Nachrichtenlimits). Kein neues Protokoll (Version 51 ist mit 0.96.0 noch unveröffentlicht), Feld `index` optional.
- **Prüfung:** `index` ganzzahlig und im Bereich, sonst neuer Grund `INVALID_QUEUE_POSITION`; gleiche Position = `QUEUE_CANNOT_MOVE` (die Oberfläche schickt dann nichts).
- **Web ohne Bibliothek:** `useQueueDrag` (`components/QueueDrag.tsx`, ~100 Zeilen) mit Pointer-Events am Griff (Maus, Stift, Touch), `setPointerCapture`, Einfügemarke als Linie in `--accent-strong` (vorhandene Theme-Variable, keine neue Farbe), gezogener Eintrag gedimmt, Mitscrollen am Fensterrand. `touch-action: none` nur am Griff, damit das Scrollen auf dem Smartphone bleibt. Griff ≥ 40 px, `aria-label` „<Eintrag> verschieben: ziehen oder Pfeiltasten“; Pfeiltasten am Griff verschieben um eine Stelle. ⤒ ↑ ↓ ✕ bleiben.

## Arbeitspakete
- [x] game-core: `Empire.queue`, `queueMode`, `QueueDirection` `top`, `SET_QUEUE_MODE`, `planQueue`/`stepQueueEntry`, Tick, Migration, Grund `UNKNOWN_QUEUE_MODE`
- [x] Unit-Tests (`queues.test.ts`: Liste, Verschieben, Höchstzahl je Art, Schalter, strict über Arten, firstPossible, Verwerfen erst ohne wartende Einträge darüber, Migration; bestehende Tests angepasst)
- [x] Web: Reiter „Warteschlange“ (`views/Queue.tsx`), Panels je Art mit Status aus `planQueue` und `sameKind`, Admin-Details, Hilfe, Texte DE/EN, `docs/gameplay*.md`
- [x] Tests: `render.test.tsx`, Playwright `game/buildings.spec.ts` (chromium), `mobile/build.spec.ts` (mobile, iphone); Screenshots geprüft
- [x] CHANGELOG und Neuigkeiten 0.96.0
- [x] Drag & Drop: `QUEUE_MOVE` `direction: 'to'` + `index`, Grund `INVALID_QUEUE_POSITION` (DE/EN), Parser; Unit-Tests (`queues.test.ts`: ganze Liste, sameKind, Grenzen/Ganzzahl, gleiche Position; `protocol.test.ts`)
- [x] Web: Griff ⠿ mit `useQueueDrag` im Reiter und in den Art-Panels, Einfügemarke, Pfeiltasten, Hilfe- und Panel-Text DE/EN
- [x] Playwright: `game/buildings.spec.ts` „Drag & Drop“ (Maus, Art-Panel und Reiter, Pfeiltasten), `mobile/build.spec.ts` „Touch am Griff“ (Pointer-Ereignisse mit `pointerType: 'touch'`, Griffgröße, `touch-action`, Layout); Screenshots geprüft
- [x] CHANGELOG und Neuigkeiten 0.96.0 ergänzt

## Statuslog
- 2026-12-14: umgesetzt. Typecheck grün, `npm test` 124 Dateien / 1602 Tests grün, Web-Build grün; Playwright `buildings` „Warteschlange“ (chromium, 3), `mobile/build` „Warteschlange“ und `mobile/start-nav` (mobile, iphone, 24) grün.
- 2026-12-14: Drag & Drop nachgereicht (User). Typecheck grün; Playwright `buildings` „Warteschlange“ (chromium, 4) und `mobile/build` „Warteschlange“ (mobile, iphone, 12) grün; Screenshots (Einfügemarke Desktop/iPhone, Reiter nach dem Ziehen) geprüft. Voller Lauf siehe verify unten.
- 2026-12-14: veröffentlicht als v0.96.0 (Commit 6c750cf; E2E 49362353819 vollständig grün mit chromium, mobile, iphone; Release, Pages und Deploy server grün; `/health` meldet 0.96.0, Protokoll 51).
- 2026-12-24: Nachtrag (User, 0.113.1): Das früheste Ende nennt online den Tag, wenn es nicht heute ist („Fr., 25. Dez., gegen 20:57“, `fmtDay` in `i18n.ts`); „frühestens“ steht nur noch bei der Tickzahl. Nur Client, alle acht Sprachen. Screenshots der Anleitung vor dem Tag auf dem Entwicklungsrechner prüfen.

## Offene Punkte
- Live beobachten, ob Spieler den Modus „erstes machbares“ nutzen und ob die Vorschau „startet mit dem nächsten Tick“ bei mehreren Einträgen verwirrt (sie rechnet frühere Starts nicht ab); ggf. Ressourcen in der Vorschau fortschreiben.
