# Phase 67: Imperiums-Wappen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-11 (Version 0.67.0) (Backlog „Imperiums-Wappen beim Erstellen“, User 2026-12-10)

## Ausgangslage
Imperien sind nur über Name und Rasse erkennbar. Jedes Imperium soll ein kleines Wappen bekommen – zufällig erzeugt oder beim Erstellen selbst gestaltet – das in Rangliste, Berichten, Chat usw. erscheint.

## Ziel & Scope
- Wappen aus 3 Elementen (Grundform, Teilung/Muster, Symbol) und 3 Farben (Feld, Muster, Symbol) aus einer festen Palette.
- Gestaltung im Startbildschirm (Einzelspiel und Online-Beitritt) mit Vorschau, Wählern und „🎲 Zufall“; vorbelegt mit einem Zufallswappen.
- Im laufenden Match **nicht änderbar** (Entscheidung User 2026-12-10).
- Anzeige: Kopfzeile/Statusleiste, Rangliste, Kampf- und Spionageberichte, Berichtsarchiv/Aufklärung, Chat, Galaxie, Zielwahl beim Angriff (16/24/64 px; bei 16 px ohne Muster).
- **Nicht** im Scope: Freitext/Uploads (keine Moderation nötig), Nachbildungen realer Flaggen oder Wappen.

## Entscheidungen
- **Daten:** `Empire.emblem = { shape, pattern, symbol, colors: [Feld, Muster, Symbol] }`, nur Indizes; Anzahlen als Konstanten (`EMBLEM_SHAPE_COUNT` 5, `EMBLEM_PATTERN_COUNT` 7 mit 0 = einfarbig, `EMBLEM_SYMBOL_COUNT` 12, `EMBLEM_COLOR_COUNT` 12). Bilder, Palette und Namen liegen im Web.
- **Gültigkeit (`isValidEmblem`):** Indizes im Bereich, Symbolfarbe ≠ Feldfarbe, bei Muster auch Musterfarbe ≠ Feldfarbe. Kontrastprüfung nach Helligkeit macht zusätzlich das Web (Palette ist Webangelegenheit).
- **Zufallswappen im Kern:** `emblemFromKey(key)` mit eigenem PRNG-Zustand aus einem FNV-Hash des Schlüssels, damit `state.rng` und damit alle bisherigen Abläufe unverändert bleiben. Schlüssel: `seed:id` bei Spielstart, `rng:id` bei `addEmpire` (KI und Beitritt ohne Wahl), `id` bei der Migration.
- **Kein Ändern im Match** (User, 2026-12-10): Das Wappen wird nur beim Erstellen festgelegt (Einzelspiel-Start bzw. Online-Beitritt), damit Gegner ein Imperium dauerhaft wiedererkennen. Es gibt keine Aktion dafür; die zuerst gebaute Aktion `SET_EMBLEM` mit Abklingzeit wurde wieder entfernt.
- **Öffentlich:** `PublicEmpire.emblem` – Wappen sind für alle sichtbar.
- **Farbregel:** Die Wappen-Palette sind Spielerdaten, keine Theme-Farben. Sie bekommt eine eigene Datei im Web (z. B. `apps/web/src/emblem/palette.ts`, kein CSS); falls `ci.yml` dort anschlägt, die Ausnahme dort und in CLAUDE.md festhalten. Rand des Wappens in Themefarbe.
- **Version:** Minor 0.67.0 (Spielstand 22 → 23, Protokoll 31 → 32).

## Arbeitspakete
- [x] game-core: Typ `Emblem`, `emblem.ts` (`isValidEmblem`, `parseEmblem`, `rollEmblem`, `emblemFromKey`), Konstanten, `PlayerSetup.emblem` (optional), Erzeugung in `createInitialState`/`addEmpire`, `PublicEmpire.emblem`
- [x] Migration 22 → 23 (vorhandenes gültiges Wappen bleibt, sonst aus der ID)
- [x] Unit-Tests `game-core/test/emblem.test.ts` (Gültigkeit, Zufall, Erstellung, Sicht, keine Änderungsaktion im Protokoll, Migration)
- [x] Protokoll/Server: `JOIN` mit optionalem `emblem` (`parseClientMessage` prüft die Struktur mit `parseEmblem`, falsche Struktur → ungültige Nachricht); `Room.createEmpire`/`join`/`joinAccount` prüfen mit `isValidEmblem` (Fehlercode `INVALID_EMBLEM`, Texte in `de.ts`/`en.ts`) und geben es an `addEmpire` weiter; ohne Wappen Zufallswappen; beim Wiederverbinden wird ein mitgeschicktes Wappen ignoriert. Tests in `room.test.ts` und `protocol.test.ts`.
- [x] Web: SVG-Komponente `Emblem` (5 Formen, 7 Muster per `clipPath`, 12 eigene Symbole im Stil von `Icon.tsx`; Größen 16/24/64), Palette, Namen der Elemente in `de.ts`/`en.ts`
- [x] Web: Editor im Startbildschirm (`NewGame.tsx`, auch Online-Beitritt): Vorschau, Wähler (Kacheln ≥ 40 px), Farbfelder, „🎲 Zufall“ (Würfeln im Web darf `Math.random` nutzen), Einzelspiel übergibt `emblem` an `createInitialState`
- [x] Web: Anzeige – Rangliste, Galaxie (Zieltabellen = Zielwahl), Aufklärungsübersicht in „Berichte“, Chat (16 px vor dem Namen), eigenes Wappen in der Kommandozentrale (Imperiumstafel, 40 px), Kampf- und Spionageberichte (Angreifer, Verteidiger, neue Zeile „Ziel“, enttarnter Auftraggeber; 24 px über `EmpireTag` in `Reports.tsx`)
- [x] Browser-Tests: ✅ `e2e/emblem.spec.ts` (Gestalten, Farbsperre, Würfeln, gleiches Bild in der Rangliste); ✅ `mobile.spec.ts` „Startbildschirm passt“ deckt den Editor mit ab (mobile/iphone grün); ✅ Galaxie, Kommandozentrale und Berichte in `emblem.spec.ts`; ✅ Online-Beitritt mit eigenem Wappen, Sicht des Mitspielers und Chat-Wappen in `online.spec.ts`; ✅ Screenshots aller Formen im hellen Theme (`emblem.spec.ts`)
- [x] Hilfe/Anleitung kurz ergänzen (Hilfe „Grundlagen“, `docs/gameplay*.md` „Ein Spiel beginnen“)
- [x] Version 0.67.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-10: Phase angelegt. game-core-Teil umgesetzt (Daten, Aktion, Migration, Tests). Typecheck grün; Unit-Tests grün (game-core 685, Server 185, Web 296). Server und Web nutzen bisher nur die automatisch vergebenen Wappen; noch keine Anzeige.
- 2026-12-10: Auf Wunsch des Users kein Ändern im Match: `SET_EMBLEM`, Abklingzeit, `emblemChangedTick` und die Gründe `INVALID_EMBLEM`/`EMBLEM_COOLDOWN` entfernt. Typecheck grün; Unit-Tests grün (game-core 681, Server 185, Web 296).
- 2026-12-11: Online-Beitritt mit Wappen (Protokoll und Server). Typecheck grün; Unit-Tests grün (game-core 682, Server 186, Web 296). Nächster Schritt: Web (SVG-Komponente, Editor, Anzeige).
- 2026-12-11: Web: `components/Emblem.tsx` (Palette, 5 Formen, 7 Muster, 12 Symbole), `components/EmblemEditor.tsx` im Startbildschirm (Einzelspiel und Online), Wappen wird an `createInitialState` bzw. im `JOIN` übergeben, Anzeige in der Rangliste. Typecheck, Unit-Tests, Web-Build grün; E2E `emblem.spec.ts` (chromium) und `mobile.spec.ts` Startbildschirm/Rangliste (mobile, iphone) grün. Screenshot geprüft.
- 2026-12-11: Wappen in Galaxie, Aufklärungsübersicht und Chat. Typecheck und Web-Build grün; E2E `emblem.spec.ts` (chromium, 2 Tests) und `mobile.spec.ts` Galaxie/Aufklärungsübersicht (mobile, iphone) grün.
- 2026-12-11: Eigenes Wappen in der Kommandozentrale. Typecheck und Web-Build grün; E2E `emblem.spec.ts` (chromium, 3 Tests) und `mobile.spec.ts` „Update-Hinweis … Start und Spiel“ (mobile, iphone) grün.
- 2026-12-11: Wappen in Kampf- und Spionageberichten. Typecheck, Web-Unit-Tests (296) und Web-Build grün; E2E `emblem.spec.ts` (chromium, 4 Tests) und `mobile.spec.ts` Kampf-/Aufklärungs-/Abwehrbericht (mobile, iphone) grün. Screenshot geprüft.
- 2026-12-11: Online-Test (Beitritt mit Wappen, Galaxie des Mitspielers, Chat) und Screenshots im hellen Theme. Dabei Fehler gefunden: Symbol „Mond“ war unsichtbar (Innenbogen kleiner als halbe Sehne → SVG skaliert ihn zum selben Halbkreis); neu gezeichnet. Typecheck und Web-Build grün; E2E `emblem.spec.ts` (chromium, 5 Tests, 3× wiederholt) und `online.spec.ts` Wappen-Test grün.
- 2026-12-11: Hilfe und Spielanleitung ergänzt. Typecheck grün; Unit-Tests grün (game-core 682, Server 186, Web 296); Web-Build und E2E „Hilfe: Themen und Suche“ (chromium) grün. Offen: nur noch Version 0.67.0 (`/release`).
- 2026-12-11: Version 0.67.0 (package.json, CHANGELOG, Neuigkeiten). Phase abgeschlossen; Tag erst nach grünem vollständigem E2E-Lauf auf `master`.
- 2026-12-11: E2E auf GitHub rot: „Spionage, Angriff und Kampfbericht“ las den Zielnamen per `textContent` aus der Galaxie-Zelle, seit dem Wappen mit führendem Leerzeichen. Test trimmt jetzt; lokal grün.

## Offene Punkte
- Tag `v0.67.0` (deployt auch den Server: Spielstand 23, Protokoll 32) erst nach vollständigem grünem E2E-Lauf auf `master` und nur auf Wunsch des Users.
