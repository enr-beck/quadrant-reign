# Phase 170: Achievements (Erfolge)

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.114.0 (Prisma; Vega/Altair später) · Konzept: https://claude.ai/artifact/AymnzGzS815xVrvpNJeji4

## Ausgangslage
Im Backlog stand der Wunsch nach dauerhaften Abzeichen für besondere Leistungen. Der User hat am 2026-12-24 die gewünschten Arten genannt (Punkte, Quadranten, Forschung, Gebäudestufen, Eroberung, Raub, Sabotage, Platz am Ende einer Runde, Allianz, Kampfkraft, Sammelalbum) und nach dem Konzept „Phase 1 bauen“ gewählt.

## Ziel & Scope
- 15 Achievements mit 53 Abzeichen (Bronze, Silber, Gold, Platin bzw. Medaillen) zählen, am Konto speichern, in der neuen Ansicht „Erfolge“ zeigen und bei Neuem einen Hinweis geben.
- Einzelspiel: derselbe Katalog ohne Season und Allianz, gespeichert im Browser.
- **Nicht** in dieser Phase: Abzeichen neben dem Namen (Rangliste, Chat), Sammelalbum der Verstecke am Konto, Push für neue Erfolge. Freigabe des Users steht dafür aus.

## Entscheidungen
- **Dauerhaft am Konto, über alle Welten, keine Belohnung** (Konzept, vom User freigegeben). Einmal Erreichtes bleibt.
- **Eigene gemeinsame Datenbank `achievements.db`** neben der Kontendatenbank wie `push.db`: Welten auf älteren Versionen laufen unverändert weiter; Migrationen dürfen nur ergänzen.
- **Der Spielkern rechnet nur** (`getAchievementValues`), er merkt sich nichts. Schwellen in `constants/achievements.ts`. Bestwerte statt Zähler: Nach einem Neustart werden alle Ereignisse im Spielstand noch einmal geprüft, doppelt zählen kann nichts.
- **Je Partie, nicht über alle Partien summiert:** gewonnene und abgewehrte Angriffe zählen innerhalb einer Season.
- **Beute** zählt als Credits-Wert zum Startkurs. In einer Simulation (Seed 2, 2000 Ticks, 20 KI) erreichten 11 statt 9 Imperien Gold, wenn Nexium mitzählt; Platin bleibt gleich.
- **Eingriffe der Spielleitung:** Ein Imperium, dessen Werte ein Admin geändert hat, sammelt bis zum Ende der Season nichts (`Empire.adminAdjusted`, für ältere Runden das Änderungsprotokoll). Das gilt auch für Gutschriften.
- **Allianz gegründet** zählt nur aus dem Ereignis der Gründung: Wer die Führung geerbt hat, ist kein Gründer. Gründer laufender Seasons, deren Ereignis schon aus dem Log gefallen ist, bekommen es deshalb nicht rückwirkend.
- **Rückwirkend** aus dem Season-Archiv: Platz, Punkte, Quadranten, Forschung, gewonnene und abgewehrte Angriffe. Kampfkraft, Beute und Ausbau stehen dort nicht. Medaillen nur für Seasons ab 480 Ticks; KI-Imperien belegen Plätze mit.
- **Name der Ansicht:** „Erfolge“ (en „Achievements“), Gruppe „Gemeinschaft“ hinter der Rangliste. Die Zifferntasten bleiben gleich.

## Arbeitspakete
- [x] Spielkern: Katalog, Werte, Stufen, `adminAdjusted`, Protokoll 58 (`ACHIEVEMENTS_QUERY`, `ACHIEVEMENTS`, `ACHIEVEMENTS_EARNED`)
- [x] Server: `achievements.ts`, Übernahme beendeter Seasons, Sicherung und Wiederherstellen, Konto löschen, Datenexport (Format 7), `ACHIEVEMENTS_FILE`
- [x] Oberfläche: Ansicht, Hinweis, Einzelspiel, acht Sprachen, Medaillenfarben je Theme, Datenschutztext
- [x] Tests: game-core, Server, Web, Browser (Desktop und Smartphone)
- [x] Version 0.114.0, CHANGELOG, Neuigkeiten, Spielanleitung

## Statuslog
- 2026-12-24: Phase angelegt und umgesetzt. Typecheck und Web-Build grün; Unit-Tests game-core 1205, Server 394, Web 525 grün (zwei Zeitüberschreitungen beim parallelen Lauf, einzeln wiederholt grün). Browser-Tests lokal gezielt (chromium und mobile: Erfolge, Online, Barrierefreiheit, Routen) grün; der volle Lauf mit iPhone läuft auf GitHub.
- 2026-12-28: Release vorbereitet (`e05eb2e`): Neuigkeit heißt jetzt „Erfolge und Lizenzseite“ (User), Datum auf den Tag der Veröffentlichung gesetzt. Screenshots der Anleitung neu erzeugt (26 Bilder); der Hinweis auf neue Erfolge verdeckte auf allen Bildern Inhalt und wird jetzt nur während der Aufnahme ausgeblendet (`SHOT_STYLE` in `screenshots/load.ts`). CI und voller E2E-Lauf (52378266023, alle drei Projekte) grün.
- 2026-12-28: Tag `v0.114.0` auf `e05eb2e` (User); Release, Deploy web, Pages und Deploy server (Lauf 52379229444) grün. Prisma: Server und Oberfläche 0.114.0, `/health` `ok`, Protokoll 58; `achievements.db` angelegt, drei beendete Seasons übernommen, Sicherung enthält die Datenbank. Vega und Altair bleiben auf 0.113.1 (Entscheidung des Users: später per `/promote`).
- 2026-12-31: Mit `v0.114.2` auf Vega/Altair freigegeben (User), Lauf 52968342741 grün; beide Welten vorher 0.113.1, jetzt Server und Oberfläche 0.114.2, Protokoll 58, `/health` `ok`.

## Offene Punkte
- Wortlaut des neuen Absatzes im Datenschutztext („Online-Spiel und Konto“) vom User prüfen lassen (am 2026-12-28 auf später verschoben, Text ist mit v0.114.0 online).
- Phase 2 (Backlog): Abzeichen am Namen und Sammelalbum am Konto.
