# Phase 118: Chat – Reaktionen mit Emojis

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-13 (Version 0.91.0) (Backlog D „Chat: Reaktionen mit Emojis“, User 2026-12-13)

## Ausgangslage
Im Online-Chat (allgemein, Allianz, Räume, Direktgespräche) kann man nur mit einer eigenen Nachricht antworten. Für kurze Zustimmung („👍“) entstehen so viele Einzeiler, die den Verlauf füllen. Andere Messenger lösen das mit Reaktionen unter der Nachricht.

## Ziel & Scope
- Auf eine Chatnachricht mit einem Emoji aus einem kleinen festen Satz reagieren (👍 ❤️ 😂 😮 😢 🔥), keine freie Eingabe.
- Unter der Nachricht erscheinen Chips mit Emoji und Anzahl; die eigene Reaktion ist hervorgehoben, Tippen schaltet sie ein und aus. Die Reagierenden stehen im Tooltip (`title`) und im `aria-label` des Chips; auf dem Smartphone zeigt ein Langdruck die Liste unter der Nachricht.
- Ein Knopf „Reagieren“ (≥ 40 px auf dem Smartphone) an jeder Nachricht öffnet die Auswahl.
- Gilt für alle Kanäle: allgemeiner Chat, Räume, Direktgespräche, Allianz-Kanal.
- Reaktionen kommen beim Beitritt (`CHAT_HISTORY`), beim Betreten eines Raums und beim Nachladen älterer Nachrichten (`CHAT_OLDER_PAGE`, Phase 108) mit.
- **Nicht** im Scope: freie Emoji-Wahl, Reaktionen im Einzelspiel (dort gibt es keinen Chat), Benachrichtigung über Reaktionen auf eigene Nachrichten (zählt nicht als ungelesen), Reaktionen in der Admin-Ansicht.

## Entscheidungen
- **Kennungen statt Zeichen:** Protokoll und `chat.db` speichern Kennungen (`like`, `love`, `laugh`, `wow`, `sad`, `fire`); das Emoji dazu kennt nur das Web (`apps/web/src/game/emoticons.ts`). So bleibt game-core frei von Anzeigezeichen, und unsichtbare Zeichen wie der Variantenwähler von ❤️ gehen nicht durch die Prüfung.
- **Satz und Grenze in `constants/limits.ts`:** `CHAT_REACTIONS` (die sechs Kennungen in Anzeigereihenfolge) und `CHAT_REACTIONS_PER_MESSAGE = 3` (verschiedene Emojis je Konto und Nachricht). Das ist eine Regel, die Web und Server teilen; eine Serverkonfiguration bringt bei sechs Emojis keinen Nutzen.
- **Protokoll:** Client → Server `CHAT_REACT { messageId, emoji, on }` (ohne Antwort; Fehler als `ERROR`), Server → Client `CHAT_REACTIONS { messageId, channel, reactions }` an jeden, der die Nachricht sieht. `ChatMessage.reactions?: ChatReaction[]` mit `ChatReaction = { emoji, by: { empireId, name }[] }`, nur Emojis mit mindestens einer Reaktion, in der Reihenfolge von `CHAT_REACTIONS`. Neue Fehlercodes `REACTION_LIMIT` (Grenze erreicht). Unbekannte oder nicht sichtbare Nachrichten antworten mit `NOT_IN_CHANNEL`, damit niemand fremde Nachrichten-IDs abtasten kann. `PROTOCOL_VERSION` 45 → 46.
- **Ratenbegrenzung:** eigener Token-Eimer je Verbindung (`CHAT_REACTIONS_PER_MINUTE` 30, `CHAT_REACTION_BURST` 10 in `security.ts`/`config.ts`, Betriebsgrenze wie die Chatnachrichten). Der Eimer der Nachrichten (Burst 4) war zu knapp: Wer drei Nachrichten hintereinander mit 👍 markiert, hätte sonst nicht mehr schreiben können. Bei Überschreitung `CHAT_RATE_LIMITED`.
- **Namen:** Die Namen der Reagierenden kommen beim Lesen aus dem Spielstand (Umbenennungen erscheinen sofort), nicht aus der Tabelle.
- **Blockierte:** Reaktionen von Imperien, die der Betrachter blockiert hat, zählen für ihn nicht und stehen nicht in der Liste – wie deren Nachrichten. Deshalb rechnet der Server die Aktualisierung je Empfänger.
- **Gelöschte Nachrichten:** Reaktionen hängen an der Nachricht und verschwinden mit ihr: leerer Raum gelöscht (samt Verlauf), Konto gelöscht (seine Nachrichten und alle Reaktionen, die es vergeben hat), Aufräumen alter Nachrichten (`prune`, verwaiste Reaktionen werden mit entfernt). Ohne Nachricht hat eine Reaktion keine Bedeutung, und gelöschte Konten sollen keine Spuren hinterlassen.
- **Gemeldete Nachrichten:** Meldungen gelten in diesem Spiel einem Imperium und speichern die letzten Nachrichten als Kontext-Schnappschuss (Phase 36). Reaktionen bleiben bei einer Meldung unverändert und gehen nicht in den Kontext ein: Sie bestehen nur aus Emojis des festen Satzes und können selbst nichts Anstößiges transportieren; der Schnappschuss soll zeigen, was der Gemeldete geschrieben hat. Wer auf Nachrichten eines gemeldeten Spielers weiter reagieren will, kann das; wer ihn nicht mehr sehen will, blockiert ihn (dann verschwinden auch seine Reaktionen).
- **Datenexport:** Die eigenen Reaktionen gehen mit in den Datenexport des Kontos (`chatReactions`).
- **Version:** nächste Minor-Version 0.91.0, weil Server und Protokoll betroffen sind. v0.90.4 ist getaggt; während der Arbeit hat eine parallele Sitzung 0.90.5 (nur Client, Rassen-Embleme) ohne Tag gepusht. Eine Server-Änderung gehört nicht in eine Patch-Version (nur Minor-Tags deployen den Server), deshalb 0.91.0 auf 0.90.5; der Release-Text eines Tags enthält die Abschnitte ungetaggter Vorgänger ohnehin mit. `PROTOCOL_VERSION` 45 → 46, Exportformat 4 → 5.

## Arbeitspakete
- [x] game-core: `CHAT_REACTIONS`, `CHAT_REACTIONS_PER_MESSAGE` in `constants/limits.ts`, Typ `ChatReactionId` und `isChatReaction` in `chat.ts`, Protokoll (`CHAT_REACT`, `CHAT_REACTIONS`, `ChatMessage.reactions`, `REACTION_LIMIT`, Export), Protokolltests
- [x] Server: Tabelle `chat_reactions` (Migration 3), `ChatStore` (Reaktionen setzen/lesen/aufräumen), `ChatService.react` und Reaktionen in Verlauf/Nachladen, Handler mit Aktualisierung je Empfänger; Tests in `test/server/chat.test.ts`
- [x] Web: Zustand (`CHAT_REACTIONS` im Reducer), `ChatApi.react`, Chips und Auswahl in `ChatLog.tsx`, Langdruck, Texte de/en, Farben über Theme-Variablen; Unit-Tests Reducer
- [x] Browser-Test `e2e/online/chat.spec.ts`, Smartphone `e2e/mobile/online.spec.ts`, Screenshots prüfen
- [x] Hilfe-Text zum Chat ergänzen
- [x] Version 0.91.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-13: Phase angelegt.
- 2026-12-13: Umgesetzt. Typecheck grün, Unit-Tests 1.508/1.508 grün (neu: Protokoll `CHAT_REACT`, Dienst/Datenbank in `test/chat.test.ts` mit Allianz-Kanal, Direktgespräch, Blockierten, Löschen und Export, WebSocket-Test in `test/server/chat.test.ts`, Reducer in `apps/web/test/chat.test.ts`), Web-Build grün. Playwright: `online/chat.spec.ts` (chromium, 4/4, neu „Reaktionen auf Chatnachrichten“), `online/accounts.spec.ts -g "Daten herunterladen"` (chromium, Exportformat 5), `mobile/online.spec.ts -g "Chat passt"` (mobile 2/2, iphone 2/2). Screenshots angesehen (Desktop mit offener Auswahl und Grenze, 360 px mit Chips und Knopf neben dem Text). Doku-Screenshots aufgefrischt (Rassen-Embleme aus 0.90.5 in Start, Galaxie, Rangliste).

- 2026-12-13: Nachtrag 0.91.1 (Hinweis bei Reaktionen). Typecheck grün, Unit-Tests grün (Web 336/336, neu in `notifications.test.ts`), Web-Build grün; Playwright `online/chat.spec.ts` (chromium 4/4, Reaktionstest prüft den Hinweis und „Zum Chat“), `game/app.spec.ts -g "Benachrichtigungen|Fenster im Hintergrund"` (chromium 2/2), `mobile/start-nav.spec.ts -g "Hinweis und Einstellungen"` und `mobile/online.spec.ts -g "Chat passt"` (mobile und iphone je 4/4). Screenshot des Hinweises angesehen.

## Implementierungsnotizen
- Reaktionen hängen an `ChatMessage.reactions` und werden in `ChatService.withReactions` je Betrachter angehängt (ein SQL-Aufruf je Verlauf über `json_each`).
- Der 😊-Knopf steht ohne Reaktionen rechts neben dem Text (kein zusätzlicher Platz je Nachricht); mit Reaktionen oder offener Auswahl bekommt die Leiste eine eigene Zeile (Klasse `wide`). Am Computer erscheint er erst beim Darüberfahren bzw. mit Tastaturfokus (`hover: hover` und `pointer: fine`).
- Langdruck über eigene Pointer-Zeitmessung (500 ms), weil iOS bei langem Drücken auf Knöpfe kein `contextmenu` auslöst; das folgende Klick-Ereignis schaltet dann nichts um. Auf Touch-Geräten testet Playwright den Langdruck nicht (keine Halte-Geste), am Desktop per Maus.
- Eigener Ratenbegrenzer für Reaktionen (`CHAT_REACTIONS_PER_MINUTE`, `CHAT_REACTION_BURST`), siehe Entscheidungen.

## Nachtrag 0.91.1: Hinweis bei Reaktionen auf eigene Nachrichten (User, 2026-12-13)
- Neue Benachrichtigungsart `reactions` (Standard: Text an, Ton und System aus; in den Einstellungen wie die übrigen Arten). Erkennung nur im Client: `ownReactions` merkt sich die Reaktionen anderer auf eigene Nachrichten, `freshReactions` meldet neue. Nur bereits bekannte Nachrichten zählen (nachgeladene ältere bringen ihre Reaktionen mit), ein neuer Verlauf setzt nur den Stand. Bei offenem Chat kein Hinweis (wie bei Direktnachrichten). Kein Zähler „ungelesen“ für Reaktionen.
- Patch-Version 0.91.1, weil v0.91.0 inzwischen getaggt ist und nur der Client betroffen ist.

## Offene Punkte
- Reaktionen, die während der Abwesenheit kamen, werden nicht gemeldet (der Client kennt den vorherigen Stand nicht). Bei Bedarf eine Lesemarke je Server wie `chatNotified` ergänzen.
