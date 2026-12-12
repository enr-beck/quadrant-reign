# Phase 20: Ansichten über die Adresse erreichbar

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.20.0)

## Ziel & Scope
Jeder Reiter und jede eigenständige Seite hat eine eigene Adresse (Hash). Damit funktionieren Lesezeichen, Links von außen, die Zurück-Taste des Browsers zwischen Reitern und ein Neuladen im selben Reiter.

**Nicht in dieser Phase:** Unterziele außer Hilfe-Themen (z. B. ein einzelner Bericht oder eine Version in den Neuigkeiten), echte Pfade statt Hash (GitHub Pages liefert nur `index.html`).

## Entscheidungen
- **Format:**
  - `#<reiter>` mit den Reiter-IDs aus `tabs.ts`: `#overview`, `#quadrants`, `#shipyard`, `#research`, `#market`, `#galaxy`, `#ranking`, `#reports`, `#chat`, `#help`, `#news`.
  - Hilfe-Thema: `#help/<thema>`, z. B. `#help/combat`. Die alten Sprungmarken `#help-<thema>` werden weiter verstanden.
  - `#gameplay` bleibt die Spielanleitung.
- **Der Hash ist die einzige Quelle für den Reiter.** Ein Klick auf einen Reiter setzt den Hash (neuer Eintrag im Verlauf, daher geht die Zurück-Taste). Kein eigener Reiter-State mehr in `App.tsx`.
- **Leerer oder unbekannter Hash:** zeigt die Kommandozentrale. Die Adresse wird dabei nicht umgeschrieben.
- **Ohne Spiel** (Startbildschirm) bleibt ein Reiter-Hash stehen. Nach dem Spielstart oder Beitritt öffnet sich der gewünschte Reiter.
- **Neues Spiel / Partie verlassen:** Der Hash wird ohne neuen Verlaufseintrag entfernt, das nächste Spiel beginnt in der Kommandozentrale.
- **Chat im Einzelspiel:** `#chat` zeigt wie bisher die Kommandozentrale, weil es den Reiter dort nicht gibt.
- **„Zurück zum Spiel“** in der Anleitung führt in den zuletzt offenen Reiter (dessen Hash), nicht mehr auf `#`.
- **Reiter bleiben Schaltflächen** (`<button aria-current>`), keine Links: Bedienung, Barrierefreiheit und Tests bleiben gleich.
- **Nur `apps/web`:** Routing ist keine Spielregel. Die Zerlegung des Hashes (`parseRoute`, `routeHash`) ist rein und hat Unit-Tests.
- **Version:** 0.20.0. Konten und Premium rücken auf Phase 21 und 22.

## Arbeitspakete
- [x] AP1 – `route.ts`: `parseRoute`, `routeHash`, Hook `useRoute` (hashchange, Navigieren mit/ohne Verlaufseintrag); Unit-Tests
- [x] AP2 – `App.tsx`: Reiter aus dem Hash, Navigation über den Hash, Start/Verlassen, Anleitung mit Rückweg in den letzten Reiter
- [x] AP3 – Hilfe: Inhaltsverzeichnis mit `#help/<thema>`, Sprung zum Thema beim Aufruf
- [x] AP4 – Tests: Render, Browser (Direktaufruf, Zurück-Taste, Neuladen, Start mit Reiter-Hash, unbekannter Hash, Hilfe-Thema), Smartphone
- [x] AP5 – Version 0.20.0, Changelog, Neuigkeiten, Hilfe, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1 – `parseRoute`, `routeHash`, `useRoute` | ✅ | web 139 → 146 (neu: `route.test.ts`) |
| 2026-12-05 | AP2/AP3 – Reiter aus dem Hash, Start/Verlassen, Rückweg aus der Anleitung, Hilfe-Themen | ✅ | web 146 |
| 2026-12-05 | AP4 – Render-, Browser- (`routes.spec.ts`) und Smartphone-Tests | ✅ | E2E 67 bestanden |
| 2026-12-05 | AP5 – Version 0.20.0, Changelog, Neuigkeiten, Hilfe | ✅ | alle grün, Build ✅ |

## Implementierungsnotizen
- `route.ts`: `Route` = Anleitung, Reiter (+ Unterziel) oder nichts. `useRoute` liefert `go` (Verlaufseintrag; setzt den State sofort, damit die Ansicht nicht erst mit `hashchange` wechselt) und `clear` (`history.replaceState`, ohne Eintrag).
- `App.tsx`: Reiter = Hash; `navigate` der Ansichten setzt ebenfalls den Hash. `sub` geht an die Ansicht (genutzt von der Hilfe). Der Rückweg aus der Anleitung ist der letzte Hash außerhalb der Anleitung; bei Direktaufruf von `#gameplay` gibt es keinen, dann `#`.
- Nach oben gescrollt wird nur beim Wechsel zwischen Anleitung und Spiel, nicht beim Laden, sonst ginge der Sprung zu `#help/<thema>` verloren (Effekte des Elternteils laufen nach denen der Hilfe).
- Tab-Leiste: Ein Effekt verschiebt nur `scrollLeft` der Leiste zum offenen Reiter; `scrollIntoView` würde auch die Seite verschieben.
- „Neuigkeiten gelesen“ zählt erst im Spiel, nicht schon, wenn `#news` über dem Startbildschirm steht.
- Browser-Tests: Nach einem Klick auf einen Reiter vor der Zurück-Taste auf `aria-current` warten; sonst fasst React beide Wechsel zusammen und der Reiter wechselt scheinbar nie.

## Offene Punkte
- ~~Weitere Unterziele (einzelner Bericht, Version in den Neuigkeiten)~~ → Phase 21.
- ~~Nach dem Antippen von „Spiel starten“ steht die Seite auf dem Smartphone noch auf Höhe des Startknopfs~~ → behoben in Phase 21.
