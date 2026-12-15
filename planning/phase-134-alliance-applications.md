# Phase 134: Allianz-Bewerbungen und Mitgliederübersicht

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-15 (Version 0.98.0) (Backlog A, Allianz-Ideen 3 und 6 vom 2026-12-13)

## Ausgangslage
Allianzen wachsen heute nur über Einladungen des Gründers (Phase 91). Wer neu ist, muss den Gründer erst im Chat finden und anschreiben; die Liste aller Allianzen zeigt nur Kürzel, Name, Mitglieder und Punkte. In der eigenen Allianz sieht man nur Rolle und Punkte der Mitglieder; ob ein Mitglied noch spielt, ist nicht zu erkennen. Ein Gründer, der aufhört, blockiert die Allianz dauerhaft (nur er lädt ein und entfernt).

## Ziel & Scope
- **Allianz-Profil:** Beschreibung (eine Zeile, bis `ALLIANCE_DESCRIPTION_MAX_LENGTH` Zeichen) und Aufnahme-Status `open` (jeder darf direkt beitreten), `apply` (Bewerbung, Gründer entscheidet) oder `closed` (nur Einladung, wie bisher; fehlt = `closed`). Der Gründer ändert beides.
- **Beitreten / Bewerben:** Spieler ohne Allianz treten offenen Allianzen direkt bei bzw. bewerben sich bei Allianzen mit `apply`; Bewerbung zurückziehen. Der Gründer nimmt Bewerbungen an oder lehnt ab. Es gelten dieselben Regeln wie beim Annehmen einer Einladung (Obergrenze, nur Menschen, Wiedereintrittssperre, keine eigene Flotte im Anflug).
- **Mitgliederübersicht:** je Mitglied Rolle, Punkte, Quadranten, letzte Aktivität (Ticks seit der letzten eigenen Aktion) und restlicher Anfängerschutz.
- **Automatische Gründerübergabe:** Hat der Gründer `ALLIANCE_FOUNDER_INACTIVE_TICKS` lang keine Aktion ausgeführt, geht die Führung an das am längsten dabei gebliebene aktive Mitglied (Ereignis an alle Mitglieder).
- **Nicht** im Scope: Stellvertreter-Rolle (Backlog), Ressourcenhilfe (Idee 7), Bewerbungstext/Nachricht an den Gründer (dafür gibt es den Privatchat), KI-Allianzen mit Profil oder Bewerbungen.

## Entscheidungen
- **Aktivität:** neues optionales Feld `Empire.lastActionTick`, gesetzt von `applyAction` bei jeder Aktion eines menschlichen Imperiums (KI nicht, um den Stand in Simulationen nicht aufzublähen). Fehlt das Feld (Stände vor 0.98.0), setzt der Tick es für Allianzmitglieder einmalig auf den aktuellen Tick, damit niemand gleich nach dem Update als inaktiv gilt. Nur Aktionen zählen, bloßes Anmelden nicht (einfach, deterministisch, ohne Serverzustand).
- **Sichtbarkeit:** Die Aktivität sehen nur Mitglieder der eigenen Allianz (`PlayerView.allianceActivity`); Bewerbungen sieht nur die eigene Allianz vollständig, sonst nur die eigene Bewerbung (wie Einladungen).
- **Beitritt per Status:** zwei getrennte Aktionen `ALLIANCE_JOIN` (Status `open`) und `ALLIANCE_APPLY` (Status `apply`), damit Knopf und Grund eindeutig sind. Offene Einladung schlägt Status: Eingeladene nehmen weiter per `ALLIANCE_ACCEPT` an.
- **Grenzen:** höchstens `ALLIANCE_APPLICATIONS_MAX` offene Bewerbungen je Allianz und `ALLIANCE_APPLICATIONS_PER_EMPIRE_MAX` je Spieler; Bewerbungen zählen nicht zur Mitgliederobergrenze (die prüft das Annehmen). Beim Beitritt/Gründen verfallen alle eigenen Bewerbungen und Einladungen; Wechsel des Status auf `closed` verwirft offene Bewerbungen nicht (der Gründer entscheidet weiter).
- **Gründerübergabe:** an das erste Mitglied in Beitrittsreihenfolge, das selbst nicht inaktiv ist; gibt es keins, bleibt alles. Eigenes Ereignis `founderInactive` (Text nennt den Grund). Nur Allianzen menschlicher Spieler.
- **Version:** in die offene Version 0.98.0 eingearbeitet (noch nicht getaggt); Protokollversion steigt (neue Aktionen, neues Feld in der Spielersicht).

## Arbeitspakete
- [x] game-core: Typen (`Alliance.description/recruiting/applications`, `Empire.lastActionTick`, `PlayerView.allianceActivity`, Aktionen, `AllianceChange`), Regeln und Anwendung in `alliances.ts`, Gründerübergabe im Tick, Werte in `constants/limits.ts`, Gründe in `reasons.ts`
- [x] Unit-Tests: Profil, Beitreten, Bewerben/Zurückziehen/Annehmen/Ablehnen inkl. Grenzen und Sichtbarkeit, Aufräumen beim Beitritt, Aktivität, Gründerübergabe
- [x] Protokoll: neue Aktionen parsen, `PROTOCOL_VERSION` erhöhen
- [x] Web: Allianz-Ansicht (Profil bearbeiten, Bewerbungen, Liste mit Beschreibung/Status/Beitreten/Bewerben, Mitgliedertabelle erweitert), Ereignistexte, Texte in `i18n/de|en`
- [x] Hilfe: keine eigene Hilfeseite für Allianzen; Erklärung in der Ansicht (Hinweis unter der Mitgliedertabelle). Einleitungstext korrigiert („Die KI ist in keiner Allianz“ galt seit 0.96.0 nicht mehr)
- [x] Browser-Test Desktop und Smartphone, Screenshots prüfen
- [x] Offene Version 0.98.0: CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-15: Phase angelegt.
- 2026-12-15: Umgesetzt. game-core: `alliances.ts` (Profil, JOIN/APPLY/WITHDRAW, Annehmen/Ablehnen, `handOverInactiveFounders` im Tick nach `storeSharedReports`), `applyAction` → `markActive` (nur Menschen), `PlayerView.allianceActivity`, Protokoll 53. Web: Allianz-Ansicht mit Profil-, Bewerbungs-Panel, erweiterter Mitgliedertabelle; Liste aller Allianzen nach Punkten (`getAllianceRanking`, Wunsch des Users während der Umsetzung) mit Beschreibung, Status und Beitreten/Bewerben; Beschreibung auch in der Allianz-Info am Kürzel. Typecheck grün, Unit-Tests 1695 grün (game-core 1047, davon 13 neu in `alliances.test.ts`), Web-Build grün; E2E `online/trade-alliance.spec.ts` (Phase 91 und neuer Test Phase 134) chromium grün, `mobile/online.spec.ts` „Allianz passt“ mobile + iphone grün; Screenshots 46c/46d und mobile 35 geprüft (Beschreibung in der Liste umbrochen, „vor 1 Tick“ im Singular nach der ersten Sichtung korrigiert).

## Offene Punkte
- `ALLIANCE_FOUNDER_INACTIVE_TICKS` ist in Ticks festgelegt; bei sehr kurzer Tickzeit ist die Frist entsprechend kürzer.
