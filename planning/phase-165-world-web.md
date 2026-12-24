# Phase 165: Weltauswahl unter / und eigene Oberfläche je Welt

> Übersicht: [plan.md](plan.md) · Stand: ✅ veröffentlicht mit v0.113.0 auf allen Welten (Rest aus [Phase 157](phase-157-stable-worlds.md), „Weg 2“; Gespräch mit dem User 2026-12-23)

## Ausgangslage
- Es gibt nur eine Weboberfläche: den neuesten Tag unter `$WEB_DIR/current` (`deploy/deploy-web.sh`), für alle Welten. Die Spielserver werden dagegen je Welt deployt (`deploy/deploy.sh`, Links `$APP_DIR/worlds/<id>/current`, Phase 157).
- Der Server lässt eine Anmeldung nur zu, wenn ihre Protokollnummer genau zu seiner passt (`apps/server/src/handlers/account.ts:106`, `game.ts:10` → `PROTOCOL_MISMATCH`, „Server und Spiel haben unterschiedliche Versionen“).
- Folge: Ändert ein Minor-Tag `PROTOCOL_VERSION`, sind die Spieler von Vega/Altair ausgesperrt, bis der Job `stable-follow` freigegeben ist; Ablehnen verlängert die Sperre. Bei gleichem Protokoll, aber abweichendem `game-core` zeigt die Oberfläche andere Kosten und Regeln, als die Welt rechnet (`deploy.sh` warnt nur).
- Die Weltauswahl zeigt `SEASONS_INFO.serverVersion`, kennt aber die Protokollnummer nicht (nur in `/health`, `apps/server/src/server.ts` ~235).
- Caddy (`deploy/setup-server.sh`) leitet `path /w/<id> /w/<id>/*` komplett an den Weltserver weiter. Der Server beantwortet aber nur WebSocket und `GET /health` (`apps/server/src/server.ts` ~259, sonst 426 „WebSocket only“); `/w/<id>/` lässt sich deshalb für die Oberfläche nutzen, wenn Caddy nach Upgrade-Header trennt (wie heute schon unter `/` mit `@gameServer`).
- Dringlichkeit: Die offenen PRs #40 (Phase 159) und #41 (Phase 160) ändern das Protokoll für 0.113.0. Vega/Altair öffnen am 2027-01-01 18:00.

## Ziel & Scope
- Jede Welt bekommt die Weboberfläche genau der Version, die ihr Spielserver ausführt. Stable-Welten können beliebig lange auf ihrer Version bleiben, ohne Sperre und ohne falsche Werte.
- `/` ist nur noch die Übersicht mit Weltauswahl; jede Welt unter `/w/<id>/`, das Einzelspiel unter `/solo/`.
- Direkter Weltwechsel aus jeder Welt in jede andere, auch zwischen verschiedenen Versionen, ohne neue Anmeldung.
- **Nicht** im Scope: Abwärtskompatibilität des Servers zu älteren Protokollen; eigene Adressen (Subdomains) je Welt; Änderungen an den WebSocket-/Health-Pfaden.

## Entscheidungen
- **Übersicht unter `/` (User, 2026-12-23):** nur Weltauswahl plus Konto, Einstellungen, Hilfe/Anleitung, Neuigkeiten, Datenschutz/Impressum. Sie ist immer der neueste App-Build in einem „Auswahl-Modus“ (dieselbe App, kein eigenes Projekt).
- **Welten unter `/w/<id>/` (User, 2026-12-23, statt zuerst `/play/<id>/`):** gleicher Pfad wie der WebSocket der Welt, Caddy trennt nach Upgrade-Header; jede Welt, auch Prisma, mit dem Web-Build ihrer Server-Version (id aus `deploy/worlds.json`), fest auf diese Welt.
- **Einzelspiel unter `/solo/` (User, 2026-12-23, statt zuerst `/play/solo/`):** immer neueste Version, in der Weltauswahl wie eine Welt angeboten.
- **Weiterleitung (User):** Mit gespeicherter Anmeldung leitet `/` in die zuletzt gespielte Welt bzw. ins Einzelspiel. „Zur Weltauswahl“ führt zurück, ohne sofort wieder weiterzuleiten.
- **Direkter Weltwechsel (User):** Die vorhandene Auswahl „Welt: …“ im Kopf bleibt und wechselt per Seitenwechsel auf `/w/<andere-id>/` (neuer Build, ohne Umweg über `/`, ohne neue Anmeldung).
- **`/worlds.json` als Vertrag (User):** Die Liste der Welten kommt für jeden Build (alt wie neu) und die Übersicht aus einer build-unabhängigen Datei `/worlds.json` (Vorbild: `/imprint.json` aus `$PUBLIC_CONF_DIR`). Ihr Format und das Format der Sitzung in localStorage dürfen nur um Felder wachsen, nie umbenannt oder gekürzt werden; Unit-Tests halten beide fest.
- **Patch-Tags (User, 2026-12-23):** stellen Übersicht, Einzelspiel und die Oberfläche der edge-Welten (Prisma) um, ohne Server-Deploy; Vega/Altair bekommen eine neue Oberfläche nur über `/promote` bzw. einen stable-Deploy, immer zusammen mit ihrem Server.
- **Server-Pfade bleiben:** `/w/vega`, `/w/altair` und `/` (Prisma) für WebSocket und `/health` unverändert.
- **Jede Welt darf eine andere Version und ein anderes Protokoll haben (User, 2026-12-24):** gilt je Welt, nicht nur je Kanal; `deploy-server.yml` nimmt deshalb auch eine einzelne Welt als Ziel.
- **Version:** nächste Minor-Version 0.113.0 (Deploy, Server, Protokollfeld); dieselbe Version, auf die PRs #40/#41 zielen, also dort zusammenführen. Protokollversion: nur optionale Felder, Nummer bleibt, sofern nichts anderes nötig wird.

## Arbeitspakete
- [x] Web-Builds je Ziel: Links `$WEB_DIR/worlds/<id>/current`, dazu Übersicht und solo (neuester Tag). Ein Welt-Link schaltet immer zusammen mit dem Server-Link derselben Welt auf den Build desselben Tags (normaler Deploy, `stable-follow`, `/promote`, Rollback). Edge-Deploys per `ref` (ungetaggt): passenden Build bauen oder warnen. Aufräumen löscht keinen Build, auf den ein Link zeigt (heute schützt `deploy-web.sh` nur `current`).
- [x] Workflows (Bestand 2026-12-23: `deploy-server-run.yml` lädt nur `git archive` hoch, ohne Web-Build; `deploy-web.yml` baut die Oberfläche mit `VITE_GAME_SERVER_URL` bei jedem Tag und schaltet `$WEB_DIR/current`):
  - `deploy-server-run.yml`: Web-Build (`npm run build -w apps/web`, gleiche `vars`) zusammen mit dem Server-Archiv hochladen; `deploy.sh` schaltet Server- und Web-Link einer Welt gemeinsam. Damit passen auch `stable-follow`, `/promote`, Rollback und edge-Deploys per `ref` (ungetaggt) automatisch. Empfehlung statt Builds nach Version in `deploy-web.yml` vorzuhalten.
  - Ein Build je Version für alle Modi: Modus und Welt-id zur Laufzeit aus `location.pathname` ableiten (vite base `./`), keine Builds je Welt.
  - `deploy-web.yml`: schaltet nur Übersicht `/` und `/solo/` (neuester Tag) und erzeugt `/worlds.json`. Patch-Tags: zusätzlich die Oberfläche der edge-Welten (Server unverändert, nur Client); stable nur über `/promote` (User, 2026-12-23).
  - Gemeinsame `concurrency`-Gruppe für `deploy-web.yml` und `deploy-server-run.yml` (beide schalten Web-Links, bei Minor-Tags laufen sie parallel).
  - `ci.yml`: `test-deploy.sh` deckt die neuen Links ab; `e2e.yml` und `e2e-gate.yml` voraussichtlich unverändert, Playwright-Testserver muss die App unter `/w/<id>/` ausliefern (`playwright.config.ts`). `pages.yml` und `release.yml` unverändert.
- [x] `/worlds.json`: beim Deploy aus `deploy/worlds.json` erzeugt, no-cache ausgeliefert; Felder mindestens `formatVersion`, `worlds[]` mit `id`, `name`, `webPath`, `channel`, `opensAt`, Eintrag fürs Einzelspiel. Typen in game-core (nur Typen/Format). Ist die Datei nicht erreichbar, zeigt ein Build nur die eigene Welt, ohne Fehler.
- [x] Caddyfile (`setup-server.sh`): je Welt zuerst WebSocket-Upgrade und `/w/<id>/health` → Weltserver (wie bisher mit `strip_prefix`), dann `/w/<id>` ohne Schrägstrich → Weiterleitung auf `/w/<id>/` (nur für Nicht-WebSocket-Anfragen), sonst Web-Build der Welt; Prisma: Oberfläche unter `/w/prisma/`, Server weiter unter `/`. Außerdem `/` → Übersicht, `/w/<id>/` und `/solo/` → ihre Links, `/worlds.json`; Cache-Header wie bisher (`/assets/*` immutable, sonst no-cache), CSP-Meta bleibt; prüfen, dass Prismas WebSocket-Upgrade auf `/` weiter greift. Danach `setup-server.sh` einmal auf dem Server (Skill `server-ops`, nur nach Rückfrage).
- [x] App-Modi Übersicht / Welt (fest auf eine id) / Einzelspiel; Startseite oder Weltauswahl im Welt-Modus führt nach `/`; Reiter und Einstellungen je Modus ein- und ausblenden.
- [x] Direkter Weltwechsel über „Welt: …“: Welten aus `/worlds.json` samt Einzelspiel, speichert die zuletzt gespielte Welt, `location.assign` auf `webPath`; offene Eingaben (Chat-Entwurf) sichern oder warnen; auf dem Smartphone im Menü (≥ 40 px, eigenes Auswahlfeld).
- [x] Anmeldung und Sitzung: Die Übersicht (neuestes Protokoll) meldet sich über Prisma an; die Sitzung gilt für alle Welten desselben Servers und geht über localStorage an die Welt-Builds. Fallback, wenn Prisma abweicht (Anmeldung dann in der Welt); Kontoverwaltung entsprechend; Sitzungsformat per Unit-Test festhalten.
- [x] Gemeinsamer Origin: Einstellungen (alter Build trifft auf unbekannte Schlüssel und darf sie nicht löschen), „Neuigkeiten gelesen“, zuletzt gespielte Welt; Einzelspiel-Spielstände nur unter `/solo/`, vorhandene Spielstände übernehmen.
- [x] Service Worker und PWA: `sw.js` je Build nur für den eigenen Scope; der unter `/` bedient `/w/*` und `/solo/` und `/worlds.json` nicht aus dem Cache; alten Root-Service-Worker sauber ablösen; Manifest/`start_url` `/`; Update-Hinweis (`version.json`) je Build.
- [x] Umstellung: alte Lesezeichen/PWAs auf `/` werden weitergeleitet; Adressen in Chat und Web-Push (Phase 158) auf `/w/<id>/`.
- [x] Tooling und Doku: `promote-check.mjs` und Skill `promote` (Web-Version je Welt, game-core-Warnung entfällt), Skill `release` („Nach dem Tag“), `deploy/test-deploy.sh`, README, CLAUDE.md (Veröffentlichen, Vertrag `/worlds.json` und Sitzung), Hilfe und Anleitung in allen Sprachen (Skill `add-ui-text`).
- [x] Unit-Tests: App-Modi, Weltzuordnung, Weiterleitung, `/worlds.json`-Format, Sitzungsformat, neue Protokollfelder (`apps/server/test/server/seasons.test.ts`).
- [x] Browser-Tests: Übersicht → Welt, Weltwechsel über „Welt: …“ ohne neue Anmeldung, „Zur Weltauswahl“, Einzelspiel unter `/solo/` (`e2e/online/join.spec.ts`, `e2e/game/start.spec.ts`, `e2e/mobile/start-nav.spec.ts`, `e2e/mobile/online.spec.ts`; Testserver-Pfade in `playwright.config.ts`); Screenshots der Anleitung (`npm run screenshots`).
- [x] `test-deploy.sh`: Links schalten gemeinsam, Aufräumen behält genutzte Builds, Rollback, `/worlds.json` erzeugt.
- [x] Version 0.113.0, CHANGELOG, Neuigkeiten; #40/#41 ruhen (User, 2026-12-24) und werden später zusammengeführt.
- [x] Erster Live-Einsatz: Ablauf unten dokumentiert (Ausführung nur nach Freigabe); Vega/Altair vor dem 2027-01-01 auf die Version mit dieser Phase heben, damit kein Build ohne den neuen Mechanismus übrig bleibt.

## Umsetzung
- **Modi:** `apps/web/src/mode.ts` (Pfad → Übersicht/Welt/Einzelspiel, Ziel der Weiterleitung), `site.ts` (`/worlds.json` laden; ohne Datei nur der eigene Bereich). „Zur Weltauswahl“ geht auf `/#worlds`, das nie weiterleitet.
- **Vertrag:** `game-core/src/worldsFile.ts` mit Test; `deploy/worlds-json.mjs` erzeugt die Datei, `apps/server/test/worldsJson.test.ts` hält beide zusammen. Sitzung: `game/online.ts` erhält unbekannte Felder.
- **Anmeldung:** Übersicht über den Server unter `/` (Prisma). Weicht dessen Protokoll ab (`SEASONS_INFO.protocol` oder Fehler beim Verbinden), verweist sie auf die Anmeldung in der Welt.
- **Gemeinsame Datenbanken:** `accounts.db` und `push.db` öffnet jetzt auch ein älterer Server, wenn ein neuerer das Schema schon erweitert hat (`shared` in `sqlite.ts`); Migrationen dort nur ergänzend. Vorher hätte eine zurückliegende Welt den Start verweigert. Server vor 0.113.0 können das nicht.
- **Deploy:** `deploy-server-run.yml` legt den Web-Build als `web-dist/` ins Archiv, `deploy.sh` schaltet Server- und Web-Link gemeinsam. `deploy-web.sh` nimmt edge-Welten mit, wenn Minor-Version und Protokoll zu ihrem Server passen.
- **Abweichung vom Arbeitspaket Workflows:** keine gemeinsame `concurrency`-Gruppe. GitHub hält je Gruppe nur einen wartenden Lauf und verwirft ältere; bei schnellen Tags fiele ein Deploy aus. Stattdessen nehmen beide Skripte auf dem Server dieselbe Sperre (`flock`); `deploy-server-run.yml` hat eine Gruppe je Ziel, damit eine wartende Freigabe Prisma nicht blockiert.
- **Caddy:** `PRINT_CADDYFILE=1 bash deploy/setup-server.sh …` gibt nur das Caddyfile aus; `deploy/test-caddy.mjs` prüft die Routen in CI mit einem echten Caddy.

## Erster Live-Einsatz (nur nach Freigabe des Users)
Vega/Altair müssen vor der Eröffnung am 2027-01-01 18:00 auf 0.113.0 sein. Reihenfolge einhalten: erst Caddy, dann Tag.
1. **Voraussetzung:** voller grüner E2E-Lauf für den Commit; offene PRs mit 0.113.0 geklärt.
2. **`setup-server.sh`** (Skill `server-ops`): Dateien als root kopieren und mit den bisherigen Argumenten starten (`scp deploy/setup-server.sh deploy/worlds.json deploy_key.pub root@<ip>:/root/`). Vorher `/etc/caddy/Caddyfile` sichern und mit `PRINT_CADDYFILE=1` vergleichen. Das Skript startet Vega und Altair neu und spielt Paket-Updates ein. Danach zeigt `/w/<id>/` die bisherige Oberfläche (Link auf `$WEB_DIR/current`), `/` bleibt wie vorher.
3. **Prüfen:** `/health`, `/w/vega/health`, `/w/altair/health` → `ok`; `/w/vega/`, `/w/altair/`, `/w/prisma/`, `/solo/` → 200; `/w/vega` → 302 auf `/w/vega/`; `/worlds.json` noch 404; Anmeldung in Vega und Prisma mit der bisherigen Oberfläche geht.
4. **Tag `v0.113.0`** (Skill `release`): `deploy-web.yml` stellt `/`, `/solo/` und `/worlds.json` um, `deploy-server.yml` Prisma samt Oberfläche. Vega/Altair laufen mit altem Server und neuer Oberfläche weiter (Protokoll 57 unverändert).
5. **Prüfen:** `/version.json`, `/w/prisma/version.json`, `/health` → 0.113.0; `/worlds.json` listet drei Welten und `solo`; `/` zeigt die Auswahl, mit Anmeldung folgt die Weiterleitung; alter Spielstand unter `/solo/` vorhanden; eine installierte App startet und meldet das Update.
6. **`/promote` v0.113.0 auf Vega und Altair** (Freigabe in GitHub durch den User). Danach `node deploy/promote-check.mjs`: Spalten `version` und `web` je 0.113.0. Erst ab hier haben alle Welten eigene Builds und dürfen auseinanderlaufen; vorher keine Version mit neuer Migration in `accounts.db`/`push.db` und kein neues Protokoll veröffentlichen.
7. **Zurück:** Oberfläche `ln -sfn <release> /var/www/quadrant-reign/current`; Welt per `deploy-server.yml -f target=<id> -f ref=<alter Tag>`; Caddy über die Sicherung aus Schritt 2 und `systemctl reload caddy`.

## Statuslog
- 2026-12-23: Phase angelegt; Entscheidungen mit dem User geklärt (Übersicht unter `/`, Welten unter `/play/<id>/`, Einzelspiel `/play/solo/`, Weiterleitung, direkter Weltwechsel, `/worlds.json`).
- 2026-12-23: Arbeitspaket Workflows ergänzt; Patch-Tags nehmen die Oberfläche von Prisma mit, stable nur per `/promote` (User).

- 2026-12-23: Pfade geändert (User): Welten `/w/<id>/` (gleicher Pfad wie ihr WebSocket, der Server beantwortet sonst nur `/health`), Einzelspiel `/solo/`.

- 2026-12-24: Offene Punkte geklärt: Web-Build reist im Server-Archiv mit; `SEASONS_INFO` antwortet unabhängig vom Protokoll und trägt es als neues optionales Feld; bei abweichendem Prisma Anmeldung in der Welt; #40/#41 ruhen, #49 ist gemerged (User).
- 2026-12-24: Client (Modi, `/worlds.json`, Weltwechsel, Sitzung, Service Worker, Push) umgesetzt. Typecheck und Build grün; Unit-Tests grün bis auf `apps/server/test/main.test.ts` (Beenden per SIGTERM, geht unter Windows nicht; in CI grün). Playwright lokal: `mobile`/`iphone` 348 bestanden, `chromium` nach Korrektur der angepassten Tests grün.
- 2026-12-24: Deploy-Skripte, Caddy-Routen und Workflows umgesetzt; `test-deploy.sh` (auch drei Welten mit drei Protokollen) und `test-caddy.mjs` in CI grün.
- 2026-12-24: Einzelne Welt als Deploy-Ziel und tolerante gemeinsame Datenbanken (User: jede Welt eigene Version und eigenes Protokoll). Hilfe (8 Sprachen), Anleitung, README, CLAUDE.md, Skills, CHANGELOG, Neuigkeiten und Screenshots aktualisiert.
- 2026-12-24: Gepusht (`358b053`, `2306bac`, `414128d`). PRs #50 und #52 (Phase 167) wurden parallel gemerged; auf dem gemeinsamen Stand `33fd71d` sind CI und der volle E2E-Lauf (alle drei Projekte) grün, Protokoll weiter 57.
- 2026-12-24: PR #51 (Phase 168) gemerged (`8749151`), CI und voller E2E-Lauf grün. Live-Einsatz Schritte 2–5 nach Freigabe des Users ausgeführt: `setup-server.sh` (Sicherung: `/etc/caddy/Caddyfile.before-phase-165`, `/root/setup-0.113.0`), danach Tag `v0.113.0`; Release, Deploy web, Deploy server (edge) und Pages grün, `stable-follow` wie erwartet übersprungen. Geprüft: `/health` aller Welten `ok`, WebSocket aller Welten über beide Adressen (101, fremde Herkunft 403), alle Pfade und `/worlds.json`, Übersicht, `/solo/` und die drei Welten im Browser ohne Fehler. Prisma läuft auf 0.113.0. Der Server hat Caddy 2.6.2; `test-caddy.mjs` läuft in CI jetzt mit dieser Version.
- 2026-12-24: Vega und Altair auf `v0.113.0` freigegeben (User) und deployt (Lauf 51475916103, grün). `promote-check.mjs`: alle Welten Server und Oberfläche 0.113.0, Protokoll 57, `ok`; Weltseiten im Browser ohne Fehler, WebSocket verbunden. Schritt 6 erledigt, die Welten dürfen ab jetzt auseinanderlaufen.

## Offene Punkte
- Noch nicht live geprüft: Anmeldung und Weltwechsel mit einem echten Konto, Update einer vor 0.113.0 installierten App.
- E2E-Job `chromium online` braucht durch die neuen Tests rund 4:20 min (vorher 3:30): Gruppe teilen.
