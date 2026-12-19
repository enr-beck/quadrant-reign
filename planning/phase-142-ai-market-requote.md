# Phase 142: KI stellt überbotene Marktangebote neu ein

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-16 (Version 0.103.0; Backlog B, User 2026-12-14)

## Ausgangslage
Eine KI hat je Ware und Seite höchstens ein offenes Angebot. Sie zieht es heute nur zurück, wenn es `AI_MARKET_ORDER_MAX_AGE_TICKS` (120) Ticks alt ist oder (bei Titanium-Kaufgesuchen) das Ziel erreicht ist (`aiCancelOrders`, Nexium in `aiTradeNexium`). Danach stellt sie es zum Durchschnittspreis ± Marge neu ein (`aiTrade`/`aiTradeNexium`). Liegen viele bessere fremde Angebote davor, steht das Angebot bis zu 120 Ticks ungenutzt im Buch.

Code-Befunde:
- Zurückziehen ist kostenlos; die Gebühr (`MARKET_FEE` 2 %) zahlt nur, wer ein wartendes Angebot annimmt.
- Der Durchschnittspreis wird über `MARKET_REFERENCE_TICKS` (2 880) gebildet. Mit der heutigen Preisregel käme ein zurückgezogenes Angebot fast zum selben Preis wieder. Ein einfaches „zurückziehen und nach alter Regel neu einstellen“ würde also nichts ändern.
- Rangfolge im Buch (`compareOrders` in `market.ts`): Preis, bei Gleichstand das ältere Angebot (kleinere ID).
- Nexium-Kaufgesuche stellt die KI nie ein, sie kauft sofort (`keepRest: false`). Angebote im Buch gibt es also bei Titanium-Kauf, Titanium-Verkauf und Nexium-Verkauf.
- `npm run simulate` gibt heute keine Marktkennzahlen aus.

## Ziel & Scope
- Die KI erkennt überbotene eigene Angebote und stellt sie knapp vor das beste fremde Angebot, innerhalb ihrer Preisgrenzen.
- Gilt für alle Angebote, die die KI ins Buch stellt: Titanium-Kauf, Titanium-Verkauf, Nexium-Verkauf.
- `simulate` bekommt Marktkennzahlen, damit die Wirkung messbar ist.
- **Nicht** im Scope: das erste Einstellen eines Angebots (bleibt Durchschnittspreis ± Marge), Profilwerte je Strategie, Änderungen an Marktregeln für Spieler (`market.ts`), Nexium-Kaufgesuche.

## Entscheidungen
- **Auslöser „überboten“ (Menge davor):** Fremde Angebote derselben Seite mit besserem Preis (Verkauf: niedriger, Kauf: höher) haben zusammen mehr als `AI_MARKET_REQUOTE_AHEAD_FACTOR` × die eigene Restmenge. Angebote zum gleichen Preis zählen nicht. Ein einzelnes kleines Angebot davor löst also nichts aus.
- **Neuer Preis (knapp vor das beste):** einen Cent vor das beste fremde Angebot derselben Seite (Verkauf: bester Preis − 1 Cent, Kauf: + 1 Cent), begrenzt durch die bisherigen Grenzen: Verkauf nicht unter `AI_MARKET_MIN_SELL_FACTOR` × Gleichgewichtspreis (Nexium: wie in `aiTradeNexium`), Kauf nicht über `AI_MARKET_MAX_BUY_FACTOR` × Gleichgewichtspreis, immer im Preisband. Erreicht die Grenze das beste Angebot nicht, stellt die KI zur Grenze ein, sofern das ihren Preis verbessert; sonst bleibt das Angebot stehen. Die Menge wird wie bisher neu berechnet (Budget, Überschuss). Zurückziehen und neu einstellen geschieht im selben KI-Zug.
- **Bremse (Mindestalter):** Wegen Überbietung erst ab `AI_MARKET_REQUOTE_MIN_AGE_TICKS` Ticks Alter. Ein gegenseitiges Unterbieten zweier KIs geht damit höchstens einen Cent je Mindestalter weiter und endet an den Preisgrenzen.
- **Konstanten:** global in `constants/ai.ts` als Objekt `AI_MARKET_REQUOTE = { aheadFactor: 3, minAgeTicks: 40 }` (Objekt, damit `simulate --set aiRequote.<feld>=…` es ändern kann), kein Profilwert. Startwerte 2/20 nach dem Variantenvergleich auf 3/40 geändert (siehe Statuslog).
- **Höchstalter bleibt:** `AI_MARKET_ORDER_MAX_AGE_TICKS` (120) bleibt als Auffangregel für Angebote ohne Gegenseite; danach wie heute nach der normalen Preisregel neu.
- **Ersteinstellung unverändert:** Neue Angebote weiter zum Durchschnittspreis ± Marge, damit der Preis stabil bleibt; erst ein überbotenes Angebot geht vor das beste.
- **Messung:** `simulate` um Marktkennzahlen ergänzen (je Ware: gehandelte Menge, Anteil ausgeführter KI-Angebotsmenge, Zahl der Neueinstellungen wegen Überbietung, Durchschnittspreis am Ende). Referenzlauf **vor** der ersten Änderung in `game-core`/`apps/server` speichern (sonst landet er in `wip/`), danach Vergleich mit `simulate:compare` und `--set`/`--ab` für die Schwellen.
- **Version:** in die offene Version 0.103.0 eingearbeitet (Tag `v0.103.0` existiert noch nicht); Protokollversion und Spielstand bleiben unverändert.

## Arbeitspakete
- [x] `simulate`: Marktkennzahlen (Menge, Ausführungsanteil der KI-Angebote, Neueinstellungen, Endpreis) in Bericht und Archiv; Vergleich in `simulate:compare`
- [x] Referenzlauf auf unverändertem KI-Code gespeichert: `npm run simulate -- --ticks 1940 --seeds 6 --diagnose 100 --save` → `simulations/v0.103.0/2026-12-16_ed441dd_t1940-s6-ai20-p2-diag100.*`
- [x] game-core: gemeinsame Funktion für „überboten?“ und „Preis knapp vor das beste“ (`ai.ts`), genutzt in `aiCancelOrders`/`aiTrade` (Titanium) und `aiTradeNexium`; Konstanten in `constants/ai.ts`
- [x] Unit-Tests (`aiMarketRequote.test.ts`, 9 Tests): überboten mit viel Menge davor → neu knapp vor dem besten; wenig Menge davor → bleibt; jünger als Mindestalter → bleibt; Grenze verhindert Unterbieten (Verkauf unter Mindestpreis, Kauf über Höchstpreis); Kauf- und Verkaufsseite; Nexium-Verkauf; Höchstalter greift weiter
- [x] Simulation: Vergleich mit Referenzlauf, Schwellen per `--set`/`--ab` variieren, Werte festlegen, Ergebnis hier eintragen
- [x] Offene Version 0.103.0: CHANGELOG und Neuigkeiten ergänzt, Screenshots erneuert (Markt, Kommandozentrale, Start, Verlauf)

## Statuslog
- 2026-12-16: Phase angelegt, Entscheidungen mit dem User abgestimmt.
- 2026-12-16: `simulate` zählt den Markt je Ware (`simulateMarket.ts`, Abschnitt „Markt“ im Bericht, `market` in der Zusammenfassung, damit auch in `simulate:compare`); Test in `simulate.test.ts`. Typecheck ok, `simulate.test.ts` 18/18 grün (Commit ed441dd). Referenzlauf (Ø je Seed): Titanium 47,0 Mio. gehandelt, Preis am Ende 2,64; KI-Kaufgesuche 461 (97,2 Mio. eingestellt, 47 % angenommen, 234 zurückgezogen), KI-Verkaufsangebote 26 (3,2 Mio., 45 % angenommen, 22 zurückgezogen); Nexium: 6 KI-Verkaufsangebote, nichts angenommen, kein Handel. In der Simulation handeln nur KIs (aktive Spieler handeln nicht), das Buch besteht also nur aus KI-Angeboten.

- 2026-12-16: Umgesetzt in `ai.ts`: `aiOrderAheadAmount`, `aiOrderOutbid`, `aiRequotePrice`, `aiRequote` (zurückziehen, Menge auf dem neuen Stand berechnen, neu einstellen; sonst bleibt das alte Angebot), `aiRequoteTitanium` nach `aiCancelOrders` in `aiTrade`, Nexium-Verkauf in `aiTradeNexium` mit Untergrenze Durchschnittspreis × (1 − `AI_SELL_MAX_DISCOUNT`) (kein Gleichgewichtspreis für Nexium; nur Preisband hätte Unterbieten bis zum halben Preis erlaubt). Typecheck ok, 138 Dateien / 1.842 Unit-Tests grün. Vergleich (gleiche Einstellungen, wip-Lauf 96621ff): Titanium gehandelt 47,0 → 76,1 Mio. (+62 %), Preis am Ende 2,64 → 3,54 (+34 %, Gleichgewichtspreis ohne Boni 4); KI-Kaufgesuche 461 → 945 (angenommen 47 → 30 %), KI-Verkaufsangebote 26 → 269 (3,2 → 71,2 Mio. eingestellt, angenommen 45 → 59 %); Nexium erstmals gehandelt (2.596, Preis 97,56). KI Ø Quadranten −2,9 %, Punkte +5,3 %; aktive Spieler Quadranten −5,9 %, Punkte −4,7 %; Siegquoten der Rassen ±3 %. Je Rasse gemischt (Drakoniden +38 %, Korund +34 %, Umbriten +17 % Punkte; Kollektiv −7 %, Lumen −9 %), Streuung der Läufe sonst etwa ±10 %.
- 2026-12-16: Schwellen als Objekt `AI_MARKET_REQUOTE`, neue `--set`-Wurzel `aiRequote` (`simulateSet.ts`, `docs/cli.md`). Varianten (gleiche Einstellungen, 6 Seeds, Ø je Seed; Mindestalter/Faktor):

  | Lauf | Ti gehandelt | Preis Ende | KI-Kauf (angen.) | KI-Verkauf (angen.) | Nexium | KI Quadr./Punkte | aktiv Quadr./Punkte |
  |---|---|---|---|---|---|---|---|
  | Referenz | 47,0 Mio. | 2,64 | 461 (47 %) | 26 (45 %) | 0 | 9.421 / 274k | 9.802 / 223k |
  | 20/2 | 76,1 Mio. | 3,54 | 945 (30 %) | 269 (59 %) | 2.596 | 9.145 / 288k | 9.220 / 213k |
  | **40/3** | 74,7 Mio. | 3,50 | 786 (68 %) | 255 (72 %) | 6.647 | 8.629 / 271k | 8.988 / 213k |
  | 60/2 | 70,7 Mio. | 3,71 | 754 (80 %) | 212 (91 %) | 1.761 | 8.380 / 253k | 9.282 / 215k |
  | 20/5 | 79,2 Mio. | 3,27 | 871 (45 %) | 251 (65 %) | 8.542 | 9.015 / 283k | 8.688 / 199k |
  | 10/1 | 79,0 Mio. | 3,92 | 979 (29 %) | 303 (84 %) | 0 | 9.313 / 291k | 9.908 / 226k |

  Alle Varianten heben Handelsmenge (+50–70 %) und Preis (Ende 3,3–3,9; Gleichgewichtspreis ohne Boni 4). Längeres Mindestalter → weniger Neueinstellungen, höherer Anteil angenommener Menge; aggressiv (10/1) treibt den Preis am stärksten. Punkte der KIs und aktiven Spieler schwanken zwischen den Varianten etwa im Rahmen der üblichen Streuung (±10 %); je Rasse: Umbriten in allen Varianten besser (+3–17 %), Nyxari in allen schlechter (−2 bis −16 %), Kollektiv bei 40/3, 60/2, 20/5 −17 bis −23 %. **Gewählt 40/3:** hoher Anteil angenommener Menge auf beiden Seiten (68/72 %) bei moderatem Preisanstieg und rund 17 % weniger Kaufgesuchen als 20/2, nach 20/5 der meiste Nexium-Handel. Typecheck ok, 138 Dateien / 1.842 Unit-Tests grün (Nexium-Test auf Faktor 3 angepasst).

## Offene Punkte
- Live nach dem Deployment beobachten (zusammen mit der Live-Prüfung der Phasen 139/140): Titanium-Kurs und Handelsmenge im Admin-Bereich, ob KI-Angebote Spieler-Angebote laufend um einen Cent unterbieten (live handeln auch Spieler, in der Simulation nur KIs).
- Kollektiv in drei von vier Varianten −17 bis −23 % Punkte: vermutlich Streuung, bei der nächsten Messung der KI-Rassen mit ansehen (Backlog „Kollektiv-KI zieht den übrigen KIs davon“).
- **Live-Prüfung 2026-12-19** (Season ab 2026-12-16, Tick 500, 0.107.0, 50 KI + 2 Spieler): Titanium wird ab Tick 300 rege gehandelt (je 50 Ticks 0,9 → 2,0 Mio., Kurs 3,5–4,0). Zum Zeitpunkt der Prüfung 20 Kaufangebote, kein Verkaufsangebot: Nachfrage übersteigt das Angebot. Nexium wurde in der ganzen Season nicht gehandelt. Ein Unterbieten von Spieler-Angeboten war nicht prüfbar (keine offen).
