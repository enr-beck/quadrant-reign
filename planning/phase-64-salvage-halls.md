# Phase 64: Bergung und Konstruktionshallen abschwächen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-10 (Version 0.64.0) (Backlog B „Exploit: Bergung + Konstruktionshallen“, live-Kampfbericht 2026-12-10)

## Ausgangslage
- Bergungsteams geben 5 % je Stufe (Stufe 10: 50 %) der Titanium-**Grundkosten** eigener zerstörter Kampfschiffe zurück (`getSalvagedTitanium`, `combat.ts`).
- Konstruktionshallen senken die Schiffskosten um 5 % je Prozent Hallenanteil, höchstens 75 % (bei 15 %, Phase 62). Ein Schiff kostet dann 25 % des Grundpreises.
- Folge: Jedes verlorene Schiff bringt +25 % Grund-Titanium Gewinn; absichtlich verlieren wird zur Titanium-Quelle. Live gesehen: Drakonid mit Bergung 10 greift an, „Bergung Angreifer 24.276.000 Titanium“. Recycling der Terraner (15 % des Grundwerts aller zerstörten Schiffe, auch eigener) verstärkt das.
- Unabhängig davon sind Hallen heute zu stark (Simulation unten: +47 % Punkte und Angriff gegenüber „ohne Hallen“; in Phase 62 waren es +11 %).

## Ziel & Scope
- Konstruktionshallen: 4 % je Prozent, höchstens 60 % (bei 15 % Hallenanteil, Vielfaches von 5 %).
- Bergungsteams: 1,5 % je Stufe (Stufe 10: 15 %).
- Invarianten-Test: Bergung + Recycling eigener Verluste ≤ bezahlter Wert (Credits + Titanium × Marktgrundkurs) für jedes Kampfschiff jeder Rasse bei maximalem Hallenrabatt und Bergung auf Höchststufe.
- **Nicht** im Scope: Bergung/Recycling nach tatsächlich bezahltem Preis (bräuchte neues Feld im Spielstand); Recycling nur auf gegnerische Verluste.

## Entscheidungen
- **Hallen 4 %/60 %/15 %** (User: Vollbonus immer bei einem Vielfachen von 5 % Fläche). Simulation 20 KI, 5 Seeds, 600 Ticks, ohne Spieler (Punkte / Angriffskraft T600, Hallenanteil):
  - ohne Hallen 14.398 / 10.095 / 0 %
  - 5 %/75 %/15 % (bisher) 21.158 (+47 %) / 14.876 (+47 %) / 13,5 %
  - **4 %/60 %/15 %** 15.319 (+6 %) / 12.824 (+27 %) / 11,5 %
  - 6 %/60 %/10 % 18.085 (+26 %) / 15.928 (+58 %) / 9,3 %
  
  4 %/60 % bleibt für die rechnende KI lohnend (baut fast bis zur Grenze), ist aber kein Muss mehr. 3 %/60 %/20 % verworfen: Eine einzelne Halle schlägt dann keinen Raumhafen mehr (vgl. Phase 62).
- **Bergung 1,5 %/Stufe:** Bei mindestens 40 % Schiffskosten (Kollektiv 34 %) ist Verlust immer ein Minus, auch für die Terraner-Begleitfregatte (40 Cr/140 Ti) mit Recycling: bezahlt ≈ 240, zurück ≈ 174 (Credits-Wert). Rechnerische Grenze ≈ 2,6 %/Stufe.
- **Version:** Minor 0.64.0, weil der Server die Regeln rechnet (nur Minor-Tags deployen den Server); Protokoll und Spielstand bleiben, keine Migration.

## Arbeitspakete
- [x] game-core: `CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT` 0,04, `CONSTRUCTION_HALL_DISCOUNT_MAX` 0,6, `RESEARCH.salvageTeams.effectPerLevel` 0,015
- [x] Unit-Tests: bestehende Hallen-/Bergungstests angepasst, Invarianten-Test neu (`tier3Research.test.ts`; schlägt mit den alten Werten an)
- [x] Hilfe/Texte lesen die Konstanten (Hilfe, Forschung, Werft); `npm run docs` unverändert
- [x] `npm run simulate` vorher/nachher
- [x] KI-Raubschwelle `AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT` 2.000 → 1.000
- [x] Version 0.64.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-10: Phase angelegt.
- 2026-12-10: Werte geändert, Tests angepasst, Invarianten-Test neu. game-core 654 Tests grün. `npm run simulate` (Standard, 5 Seeds/600 Ticks/20 KI + Spieler) vorher → nachher: KI-Angriffe je Ziel und 100 Ticks 1,97 → 1,95, Erfolg KI→KI 80 % → 76 %, erster Angriff Tick 112 → 112; Quadranten KI 1.031 → 687, Punkte KI 21.015 → 15.368, aktive Spieler 25.639 → 19.770 (Wachstum wieder etwa auf dem Stand vor dem Hallen-Boost). Auffällig: Diebstahl KI→KI 50 → 0.
- 2026-12-10: KI-Raub untersucht. Ursache nicht die Bergung (KI erforscht sie bis Tick 600 nicht), sondern die Raubschwelle 2.000 Vorrat je Quadrant: typisch sind 300–600; vorher lagen nur zwischen Tick 100 und 300 4–7 % der Reiche kurz darüber (63 Raubzüge, 20 KI/5 Seeds/600 Ticks), mit den neuen Hallen keines mehr. Schwellen getestet: 1.000 → 87 Raubzüge über die ganze Partie (4–14 % über der Schwelle), 750 → 300, 500 → 1.052. Gewählt 1.000.
- 2026-12-10: Admin-Rechte nur noch über `ADMIN_ACCOUNTS` (Benutzernamen); `ADMIN_EMPIRES` entfernt (wird beim Start mit Warnung ignoriert). Admin-Testserver der Browser-Tests nutzt den Test-Schalter `TEST_ALL_ADMINS` (jedes Konto Admin). Live soll `ADMIN_ACCOUNTS` die Konten der Imperien empire-04 und empire-05 enthalten. Server 176 Tests grün, Typecheck grün.

## Offene Punkte
- Später evtl. Bergung/Recycling nach tatsächlich bezahltem Preis (Wert je Schiffstyp im Spielstand mitführen), falls weitere Rabatte dazukommen.
