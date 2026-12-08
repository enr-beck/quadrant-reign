# Phase 41: KI-Marktdynamik – Titaniumpreis mit Angebot und Nachfrage

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-08 (Version 0.41.0) (Wunsch des Users vom 2026-12-08)

## Ausgangslage
Der Durchschnittspreis für Titanium fällt nie unter 3,60 Credits: Die KI verkauft nie unter
`MARKET_BASE_PRICE × AI_MARKET_MIN_SELL_FACTOR` (4 × 0,9). Da fast nur KIs verkaufen, entstehen keine
billigeren Handelspreise. Außerdem baut die KI unabhängig vom Preis immer denselben Anteil Minen und Raumhäfen.

## Ziel & Scope
Die KI reagiert auf den Titaniumpreis wie ein wirtschaftlich denkender Spieler:
1. **Dynamische Verkaufsuntergrenze:** kein fester Mindestpreis mehr; Rabatt auf den Durchschnittspreis wächst mit dem Überschuss im Lager (Untergrenze: halber eigener Gleichgewichtspreis, siehe Entscheidungen).
2. **Gebäude-Mix nach Preis:** Ist Titanium billig (gemessen am eigenen Gleichgewichtspreis), baut die KI mehr Raumhäfen; ist es teuer, mehr Minen.
3. **Lagerziel nach Preis:** Billiges Titanium → größerer Vorrat (kauft mehr); teures → kleinerer Vorrat (verkauft früher). Schnäppchengrenze relativ zum Durchschnittspreis.

**Nicht in dieser Phase:** Abriss bestehender Gebäude durch die KI (die Verschiebung wirkt über Neubauten – gewollte Trägheit gegen Preisschwingungen); Änderungen an Spieleraktionen oder am Protokoll.

## Entscheidungen
- **Eigener Gleichgewichtspreis je Imperium:** `(SPACEPORT_CREDITS_PER_TICK × Credit-Multiplikator) / (MINE_TITANIUM_PER_TICK × Titanium-Multiplikator)`. Die Multiplikatoren (Rassenbonus + economicDevelopment bzw. deepDrilling) liegen als `getCreditsMultiplier`/`getTitaniumMultiplier` in `modifiers.ts` und werden auch von `getCreditsPerTick`/`getTitaniumPerTick` genutzt – eine Formel für Produktion und KI.
- **Mix:** Minenfaktor `1 + AI_MIX_PRICE_SLOPE × (Durchschnittspreis / Gleichgewichtspreis − 1)` (Steigung 2), begrenzt auf 0 … 1,5 – bei halbem Gleichgewichtspreis keine neuen Minen. Der Raumhafen-Anteil gleicht aus (Summe Raumhafen + Mine bleibt wie im Profil), andere Einrichtungen unverändert.
- **Lagerziel:** `AI_TITANIUM_TARGET_PER_QUADRANT × (Gleichgewichtspreis / Durchschnittspreis) ^ AI_TARGET_PRICE_ELASTICITY`, begrenzt auf `AI_TARGET_FACTOR_MIN … AI_TARGET_FACTOR_MAX`.
- **Verkaufsrabatt:** `marketMargin + AI_SELL_DISCOUNT_PER_SURPLUS × (Lager / Ziel − AI_TITANIUM_SELL_ABOVE)`, höchstens `AI_SELL_MAX_DISCOUNT`; Preis nie unter `AI_MARKET_MIN_SELL_FACTOR` (0,5) × eigener Gleichgewichtspreis und nie unter dem Preisband. Der Rabatt richtet sich nur nach dem Überschuss (vorhandenes Titanium ist schon produziert, Maßstab ist der Markt).
- **Kaufobergrenze:** Bisher höchstens 1,25 × Grundkurs. Neu: höchstens `AI_MARKET_MAX_BUY_FACTOR × Gleichgewichtspreis` (teurer kaufen lohnt nicht, selbst fördern ist dann günstiger) und innerhalb des Preisbands.
- **Schnäppchen:** Kauf ohne Mangel bis `AI_MARKET_BARGAIN_FACTOR × min(Durchschnittspreis, Gleichgewichtspreis)`.
- `MARKET_BASE_PRICE` bleibt als Startpreis und für die Kampfbewertung. `AI_MARKET_MIN_SELL_FACTOR` bezieht sich jetzt auf den eigenen Gleichgewichtspreis statt auf den Grundkurs.
- Kein neues Spielstandformat, keine Protokolländerung; trotzdem Minor-Version 0.41.0, weil sich das Serververhalten ändert.

## Arbeitspakete
- [x] AP1 game-core: Multiplikatoren auslagern, Gleichgewichtspreis, Mix, Lagerziel, Verkaufsrabatt, Konstanten
- [x] AP2 Tests: Unit-Tests je Teil (inkl. zwei KIs mit unterschiedlicher Forschung), Langzeitsimulation nur mit KIs (Preis pendelt sich ein, bricht nicht aus)
- [x] AP3 Version 0.41.0, Changelog, Neuigkeiten

## Statuslog
- 2026-12-08: Phase angelegt.
- 2026-12-08: AP1–AP3 umgesetzt. Typecheck ok; Unit-Tests 468 (game-core, davon 14 neu in `aiMarket.test.ts`) + 172 + 214 grün; `npm run e2e` 132 bestanden; `npm run build -w apps/web` ok.

## Implementierungsnotizen
- `modifiers.ts`: `getCreditsMultiplier`, `getTitaniumMultiplier` (auch von der Produktion genutzt), `getTitaniumBreakEvenPrice`.
- `ai.ts`: `aiMineFactor`, `aiPriceAdjustedMix`, `aiTitaniumTarget`, `aiSellDiscount`; `aiBuildingTargets` nimmt den Durchschnittspreis als optionalen dritten Parameter (ohne: Mix des Profils), `aiBuild` übergibt `market.referencePrice`.
- **Langzeitsimulation (8 KIs, 20.000 Ticks):** Erster Entwurf ohne jede Verkaufsuntergrenze und mit Potenz-Mix (Minimum 0,5) → Preis fiel stetig von 4 auf 0,03. Ursache: KIs fördern strukturell mehr Titanium, als sie verbrauchen; Käufe gab es fast nur als Schnäppchen bei 80 % des Durchschnitts, wodurch der Durchschnitt Tag für Tag nachgab. Mit Untergrenze 0,5 × Gleichgewichtspreis und linearem Mix pendelt sich der Preis bei ≈ 2,0 ein, und der Minenbau hört auf (Seeds 7 und 11).
- Kein neues Spielstandformat, keine Protokolländerung.

## Offene Punkte
- Steigung, Grenzen und Verkaufsuntergrenze nach ersten Partien mit Menschen prüfen.
- In reinen KI-Partien liegt der Preis dauerhaft an der Untergrenze (≈ 2,0), weil die KIs bestehende Minen nicht abreißen und Titanium kaum verbrauchen. Denkbar später: KI reißt bei dauerhaft niedrigem Preis Minen ab bzw. baut sie zu Raumhäfen um, oder Titanium-Verbrauch der KI (Schiffswahl nach Preis).
