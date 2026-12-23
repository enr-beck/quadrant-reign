# Phase 163: Einstellungen in Unterseiten

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen, veröffentlicht als v0.112.3 (2026-12-23)

## Ausgangslage
Benachrichtigungen, Darstellung und App standen auf einer langen Seite untereinander. Sprache und Theme gab es nur im Menü, „Aufklärung mit der Allianz teilen“ stand unter „Darstellung“.

## Ziel & Scope
- Vier Unterseiten mit eigener Adresse, Einstellungen als Zeilen (Titel, Erklärung, Bedienelement).
- **Nicht** im Scope: neue Optionen aus dem Backlog (Kontrast, Chat, Tastenkürzel), Konto und Kommandozentrale.

## Entscheidungen
- **Aufteilung (User, 2026-12-23):** Darstellung (zuerst), Benachrichtigungen, Spiel, App. „Konto“ bleibt ein eigener Menüpunkt.
- **Navigation:** Reiter oben wie im Admin-Bereich (`.sub-tabs`), nicht links wie im Backlog: vier Seiten, und die Tabelle der Benachrichtigungen braucht die Breite.
- **Adressen:** `#settings` = Darstellung, sonst `#settings/notifications|game|app`; Unbekanntes zeigt Darstellung.
- **Sprache und Theme** stehen zusätzlich unter Darstellung und bleiben im Menü.
- **Version:** 0.112.3 (reiner Client; 0.112.2 ist getaggt). Protokoll und Spielstand bleiben.

## Technik
- `SETTINGS_SECTIONS` und `settingsSection()` in `settings.ts`, `SettingRow` in `views/Settings.tsx`, `LanguageSelect`/`ThemeSelect` in `components/SettingsMenu.tsx`.
- Neue Einstellung: `SettingRow` auf der passenden Unterseite; neue Unterseite: ID in `SETTINGS_SECTIONS` und Titel in `SettingsView`.

## Arbeitspakete
- [x] Unterseiten, Adressen, Zeilenform
- [x] Texte und Hilfe in allen acht Sprachen
- [x] Unit- und Browser-Tests, Desktop und Smartphone, Screenshots geprüft
- [x] Version 0.112.3, CHANGELOG, Neuigkeiten
- [ ] Voller E2E-Lauf auf GitHub, Tag durch den User

## Statuslog
- 2026-12-23: Aufteilung vom User bestätigt, umgesetzt. Typecheck und Unit-Tests in `apps/web` grün; 45 betroffene Browser-Tests grün (Chromium, Desktop und Smartphone).
- 2026-12-23: PR #46 gemergt (f971f1e), E2E darauf voll grün (alle drei Projekte). Screenshots neu (18f8c3c, nur Versionsnummer). Getaggt als `v0.112.3`: Release, Deploy web und Pages grün, `version.json` 0.112.3. Vega und Altair bleiben vorerst auf 0.112.2 (User: später per `/promote`; nur Client geändert); Prisma auf 0.112.0.

## Offene Punkte
- PRs #40 und #41 zielen auf 0.113.0; nach dem Merge dort CHANGELOG und Neuigkeiten zusammenführen.
