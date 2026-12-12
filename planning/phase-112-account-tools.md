# Phase 112: Passwort-Reset in der Admin-Ansicht, Konto ohne Imperium löschen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, offene Version 0.89.0 (Backlog D, offene Punkte aus Phase 26)

## Ausgangslage
- Passwort-Reset gibt es nur auf der Kommandozeile (`accountsCli reset-password`). Sie erreicht den laufenden Server nicht: offene Verbindungen bleiben angemeldet.
- Ein Konto ohne Imperium kann sich nicht löschen, weil der Reiter „Konto“ nur im Spiel existiert. Der Server kann es schon (`DELETE_ACCOUNT` braucht kein Imperium).

## Ziel & Scope
- Admin → neues Feld „Passwort zurücksetzen“ (Benutzername): Server setzt ein Übergangspasswort, beendet alle Sitzungen und trennt offene Verbindungen des Kontos; das Passwort sieht nur der Admin. Server-Log ohne Passwort.
- Bildschirm „Imperium gründen“ (angemeldet, ohne Imperium): Konto löschen mit Passwort.

## Entscheidungen
- **Version:** in offene Version 0.89.0; Protokollversion bleibt 45.

## Arbeitspakete
- [x] Protokoll: `ADMIN_RESET_PASSWORD` / `ADMIN_PASSWORD_RESET`
- [x] Server: Handler, Verbindungen trennen, Test in `test/server/admin.test.ts`
- [x] Web: Admin-Feld, Konto löschen ohne Imperium, Texte de/en
- [x] Browser-Tests
- [x] CHANGELOG/Neuigkeiten 0.89.0

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Protokoll `ADMIN_RESET_PASSWORD`/`ADMIN_PASSWORD_RESET` (Protokollversion bleibt 45), Handler in `handlers/account.ts` (trennt alle Verbindungen des Kontos außer der anfragenden, Log ohne Passwort), `resetPassword` liefert jetzt auch die Konto-ID. Web: Tafel „Passwort zurücksetzen“ unter Admin → Server (mit Rückfrage), `DeleteAccountForm` aus `Account.tsx` ausgelagert und auf dem Bildschirm „Imperium gründen“ eingeklappt angeboten; Meldung ACCOUNT_DELETED allgemeiner formuliert. Typecheck ok; Server `admin.test.ts` 11/11; Playwright `online.spec.ts` (Phase 112 + Konten) und `admin.spec.ts` Phase 112 (chromium), `mobile/admin.spec.ts` (mobile + iphone 16/16), `mobile/online.spec.ts` Phase 112 (mobile + iphone 4/4).

## Offene Punkte
- keine
