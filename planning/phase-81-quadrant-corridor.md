# Phase 81: Angriffskorridor nach Raumquadranten

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-11 (Version 0.76.0; User: „testweise“)

## Ausgangslage
Der Größenkorridor (Angriff und Spionage) vergleicht die Punkte: Ziele brauchen mindestens `SIZE_CORRIDOR_MIN` (50 %) der
eigenen Punkte, nach oben ist er seit Phase 47 offen (`SIZE_CORRIDOR_MAX = Infinity`). Punkte enthalten Quadranten,
Einrichtungen und Schiffe, sodass z. B. eine große Flotte den Korridor verschiebt. Der User will testweise die Zahl der
Raumquadranten (RQ) als Grundlage. Die Quadrantenzahl fremder Imperien ist heute geheim (nur aus Aufklärungsberichten,
Spalte „Quadranten (Aufklärung)“ in Galaxie und Rangliste).

## Ziel & Scope
- Korridor vergleicht die Raumquadranten: Ziel braucht mindestens `SIZE_CORRIDOR_MIN` × eigene Quadranten (Grenze
  eingeschlossen), nach oben weiter offen. Gilt für Angriff und Spionage (gemeinsame Prüfung `checkTarget`), damit auch für
  KI, Server und Client (dieselbe Funktion).
- Quadrantenzahl wird öffentlich: neues Feld `quadrants` in `PublicEmpire` (`toPublicEmpire`), Protokollversion 35 → 36.
- Web: Galaxie (Korridor-Anzeige „eigene Quadranten · erreichbar ab …“, Grund bei nicht erreichbaren Imperien),
  Quadranten-Spalten in Galaxie und Rangliste zeigen die öffentliche Zahl statt des Aufklärungsstands; Texte und Hilfe
  („Punktekorridor“ → Quadrantenkorridor), `docs/gameplay*.md`.
- **Nicht** im Scope: Größenschutz bei den Verlusten (Phase 46, `getSizeProtectionFactor`) bleibt nach Punkten; kein
  Schalter zwischen Punkten und Quadranten (Entscheidung des Users); Racherecht unverändert (hebt den Korridor auf).

## Entscheidungen
- **Grundlage:** Raumquadranten (`Empire.quadrants`, Gesamtzahl inkl. bebauter). Ohne Schalter; zurück nur per neuer Version.
- **Sichtbarkeit:** Quadrantenzahl aller Imperien öffentlich (User). Die Aufklärung behält Ressourcen, Einrichtungen, Schiffe
  und Forschung; die Quadrantenzahl im Aufklärungsbericht bleibt (historischer Stand).
- **Angriff und Spionage:** ein gemeinsamer Korridor wie bisher (User).
- **Größenschutz (Verluste):** bleibt nach Punkten (nicht genannt, daher unverändert).
- **Grenzwert:** `SIZE_CORRIDOR_MIN` bleibt 0,5, gilt nun für Quadranten.
- **Version:** 0.76.0 (nächste Minor nach 0.75.0), weil Spielregel, Spielersicht und Protokoll betroffen; Protokollversion 35 → 36.
  Kein Spielstand-Format betroffen (`PublicEmpire` wird je Sicht berechnet), keine Migration.

## Arbeitspakete
- [x] game-core: `PublicEmpire.quadrants`, `toPublicEmpire`; Korridor-Funktionen auf Quadranten (`getQuadrantCorridor`,
  `checkQuadrantCorridor`, `checkSizeCorridor`), `checkTarget`; Kommentare in `constants.ts`
- [x] Unit-Tests: Grenze eingeschlossen, darunter `TARGET_TOO_SMALL`, Punkte spielen keine Rolle mehr (viele Punkte, wenig
  Quadranten und umgekehrt), Spionage gleich, Racherecht hebt auf, KI-Ziele folgen dem Korridor, Spielersicht enthält Quadranten
- [x] Server/Protokoll: `PROTOCOL_VERSION` 36; Server-Tests, die die Sicht prüfen
- [x] Web: Galaxie (Korridorzeile, Gründe, Spalten), Rangliste (Spalte), Texte `i18n/de|en` (views, help)
- [x] Hilfe und `docs/gameplay*.md`
- [x] Simulation vorher/nachher (`npm run simulate`), Wirkung auf Angriffe und KI-Wachstum festhalten
- [x] Browser-Tests Galaxie/Rangliste (Desktop, mobile, iphone), Screenshots prüfen
- [x] Version 0.76.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt. Entscheidungen mit dem User: Quadrantenzahl öffentlich, Korridor für Angriff und Spionage,
  ohne Schalter; Größenschutz bleibt nach Punkten.
- 2026-12-11: Umgesetzt. game-core: `PublicEmpire.quadrants`, `getQuadrantCorridor`/`checkQuadrantCorridor`/`checkSizeCorridor`
  (Quadranten), `checkTarget` nutzt sie; Protokoll 36. Tests: neue Fälle in `protection.test.ts` (Punkte zählen nicht, Grenze,
  Spionage, öffentliche Sicht), `view.test.ts`/`ranking.test.ts` um `quadrants` ergänzt, `fleets.test.ts` ohne die
  Punkte-Krücke. Web: Galaxie (Korridorzeile, Gründe), `QuadrantCell` zeigt die öffentliche Zahl (`knownQuadrants` und die
  Texte „~“/„?“ entfernt), Ranglisten-Hinweis, Hilfe, `docs/gameplay*.md`. Typecheck grün, Unit-Tests 1.287 grün (game-core
  770, Server 216). E2E Chromium: `game`, `revenge`, `admin`, `online`, `routes` komplett (86 grün); mobile/iphone:
  Galaxie/Rangliste/Info-Knöpfe (18) und „alle Ansichten“ (4) grün, Screenshots geprüft.
  Simulation (5 Seeds × 1200 Ticks, 20 KI, je 10 passive/aktive Spieler), vorher → nachher: KI-Angriffe je KI und 100 Ticks
  4,66 → 4,63, KI-Quadranten am Ende 3.242 → 3.213, aktive Spieler 4.871 → 4.881. Neu: passive Spieler (50 Quadranten, kaum
  Punkte) werden früh erreichbar: 0 → 18 Angriffe, 3 → 58 Aufklärungen, 0 → 30 Diebstähle (erster Angriff Tick 184).

## Offene Punkte
- Auswertung nach einigen Tagen live: Wer greift wen an, profitieren Flotten-lastige Imperien (viele Punkte, wenige Quadranten)?
- Beobachten: Neue bzw. wenig ausgebaute Imperien sind nach dem Anfängerschutz früher erreichbar (Simulation: passive Spieler).
  Falls das live stört: Anfängerschutz verlängern oder `SIZE_CORRIDOR_MIN` anheben (Balancing, per Simulation prüfen).
