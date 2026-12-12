# Phase 94: Große Ansichten aufteilen (Wartung)

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (in der offenen Version 0.87.1, Patch ohne Verhaltensänderung)

## Ziel & Scope
- Wartungspunkt aus dem Backlog (E. Wartung): `Reports.tsx` (732 Zeilen), `Admin.tsx` (572), `Chat.tsx` (482) und `Calculator.tsx` (472) in kleinere Komponenten zerlegen, je Bereich eine Datei unter `views/<bereich>/`.
- Nur Lesbarkeit und Kontextersparnis: keine neuen Texte, keine neuen Regeln, kein geändertes Verhalten oder Markup.

## Ergebnis
| Ansicht | vorher | nachher | neue Dateien |
|---|---|---|---|
| Berichte | 732 | 146 | `views/reports/`: `Details.tsx` (Kampf-/Spionagedetails), `ShareActions.tsx` (Kopieren/Teilen, Aufklärung → Rechner), `archive.ts` (Server-Archiv, `reportsWithSub`), `IntelPanel.tsx` (Aufklärungsübersicht + Verlauf), `StatisticsPanel.tsx` |
| Admin | 572 | 105 | `views/admin/`: `draft.ts` (Eingaben/Änderungen), `AdminTable.tsx`, `AdminEmpire.tsx` (Imperium + Untertabs, `parseEmpireSub`), `AdminLogTable.tsx`, `FeedbackPanel.tsx`, `ChatReportsPanel.tsx`; `AdminEmpireDetails`, `AdminHostility`, `AdminSeasons` dorthin verschoben |
| Admin-Seasons | 509 | 11 | `views/admin/seasons/`: `shared.ts` (Unterziel, Kurz-ID, Rassenname), `SeasonEndForm.tsx` (Season-Ende, `toLocalInput`), `SeasonsOverview.tsx` (Übersicht + Archivliste), `SeasonDetailView.tsx`, `SeasonTables.tsx` (Rangliste, Rassen), `SeasonHistory.tsx` |
| Chat | 482 | 308 | `views/chat/`: `ChatTabs.tsx`, `ChatLog.tsx` (Nachrichten, Namensmenü), `ChatForm.tsx` (Eingabe, Emoji-Auswahl), `ChatPanels.tsx` (Melden, Hilfe, Blockiert) |
| Kampfrechner | 472 | 201 | `views/calculator/`: `state.ts` (Stand über Reiterwechsel), `SourcePicker.tsx`, `EnemyFields.tsx` (Gegner + Verteidigung), `FleetPanel.tsx`, `ResultPanel.tsx` |

- Der Zustand bleibt in der jeweiligen Hauptansicht (Chat: Entwurf, Menü, Meldegrund; Rechner: `CalcState`), die Teilkomponenten bekommen Werte und Rückrufe als Props. Nur die Emoji-Auswahl hält ihren Offen-Zustand jetzt selbst in `ChatForm`.
- Unit-Tests importieren `parseEmpireSub`, `adminChanges`, `parseAdminInput`, `reportsWithSub` und `AdminHostility`/`AdminSeasons` aus den neuen Pfaden.

## Statuslog
- 2026-12-12: Typecheck grün (auch mit `--noUnusedLocals` keine neuen Funde), Unit-Tests 1414/1414, Web-Build grün, Playwright chromium 37 betroffene Tests (Berichte, Aufklärung, Kampfrechner, Admin, Chat) grün, mobile 26 betroffene Tests grün; `iphone` nur auf GitHub (Cloud-Sitzung ohne WebKit).

- 2026-12-12: AdminSeasons auf Wunsch des Users nachgezogen. Typecheck, 1414 Unit-Tests, Build grün; chromium „Season“ 3/3 grün; mobile „Admin“ 5/6 – „Angriffe & Spionage … 412 px“ scheitert in der Cloud-Sitzung im Parallellauf auch auf unverändertem master (einzeln grün), also nicht durch diese Phase.

## Offene Punkte
- keine
