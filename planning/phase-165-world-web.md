# Phase 165: Weltauswahl unter / und eigene Oberfläche je Welt

> Übersicht: [plan.md](plan.md) · Stand: 🚧 geplant (Rest aus [Phase 157](phase-157-stable-worlds.md), „Weg 2“; Gespräch mit dem User 2026-12-23)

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
- **Version:** nächste Minor-Version 0.113.0 (Deploy, Server, Protokollfeld); dieselbe Version, auf die PRs #40/#41 zielen, also dort zusammenführen. Protokollversion: nur optionale Felder, Nummer bleibt, sofern nichts anderes nötig wird.

## Arbeitspakete
Erst planen und die offenen Fragen (unten) mit dem User klären, dann umsetzen.
- [ ] Web-Builds je Ziel: Links `$WEB_DIR/worlds/<id>/current`, dazu Übersicht und solo (neuester Tag). Ein Welt-Link schaltet immer zusammen mit dem Server-Link derselben Welt auf den Build desselben Tags (normaler Deploy, `stable-follow`, `/promote`, Rollback). Edge-Deploys per `ref` (ungetaggt): passenden Build bauen oder warnen. Aufräumen löscht keinen Build, auf den ein Link zeigt (heute schützt `deploy-web.sh` nur `current`).
- [ ] Workflows (Bestand 2026-12-23: `deploy-server-run.yml` lädt nur `git archive` hoch, ohne Web-Build; `deploy-web.yml` baut die Oberfläche mit `VITE_GAME_SERVER_URL` bei jedem Tag und schaltet `$WEB_DIR/current`):
  - `deploy-server-run.yml`: Web-Build (`npm run build -w apps/web`, gleiche `vars`) zusammen mit dem Server-Archiv hochladen; `deploy.sh` schaltet Server- und Web-Link einer Welt gemeinsam. Damit passen auch `stable-follow`, `/promote`, Rollback und edge-Deploys per `ref` (ungetaggt) automatisch. Empfehlung statt Builds nach Version in `deploy-web.yml` vorzuhalten.
  - Ein Build je Version für alle Modi: Modus und Welt-id zur Laufzeit aus `location.pathname` ableiten (vite base `./`), keine Builds je Welt.
  - `deploy-web.yml`: schaltet nur Übersicht `/` und `/solo/` (neuester Tag) und erzeugt `/worlds.json`. Patch-Tags: zusätzlich die Oberfläche der edge-Welten (Server unverändert, nur Client); stable nur über `/promote` (User, 2026-12-23).
  - Gemeinsame `concurrency`-Gruppe für `deploy-web.yml` und `deploy-server-run.yml` (beide schalten Web-Links, bei Minor-Tags laufen sie parallel).
  - `ci.yml`: `test-deploy.sh` deckt die neuen Links ab; `e2e.yml` und `e2e-gate.yml` voraussichtlich unverändert, Playwright-Testserver muss die App unter `/w/<id>/` ausliefern (`playwright.config.ts`). `pages.yml` und `release.yml` unverändert.
- [ ] `/worlds.json`: beim Deploy aus `deploy/worlds.json` erzeugt, no-cache ausgeliefert; Felder mindestens `formatVersion`, `worlds[]` mit `id`, `name`, `webPath`, `channel`, `opensAt`, Eintrag fürs Einzelspiel. Typen in game-core (nur Typen/Format). Ist die Datei nicht erreichbar, zeigt ein Build nur die eigene Welt, ohne Fehler.
- [ ] Caddyfile (`setup-server.sh`): je Welt zuerst WebSocket-Upgrade und `/w/<id>/health` → Weltserver (wie bisher mit `strip_prefix`), dann `/w/<id>` ohne Schrägstrich → Weiterleitung auf `/w/<id>/` (nur für Nicht-WebSocket-Anfragen), sonst Web-Build der Welt; Prisma: Oberfläche unter `/w/prisma/`, Server weiter unter `/`. Außerdem `/` → Übersicht, `/w/<id>/` und `/solo/` → ihre Links, `/worlds.json`; Cache-Header wie bisher (`/assets/*` immutable, sonst no-cache), CSP-Meta bleibt; prüfen, dass Prismas WebSocket-Upgrade auf `/` weiter greift. Danach `setup-server.sh` einmal auf dem Server (Skill `server-ops`, nur nach Rückfrage).
- [ ] App-Modi Übersicht / Welt (fest auf eine id) / Einzelspiel; Startseite oder Weltauswahl im Welt-Modus führt nach `/`; Reiter und Einstellungen je Modus ein- und ausblenden.
- [ ] Direkter Weltwechsel über „Welt: …“: Welten aus `/worlds.json` samt Einzelspiel, speichert die zuletzt gespielte Welt, `location.assign` auf `webPath`; offene Eingaben (Chat-Entwurf) sichern oder warnen; auf dem Smartphone im Menü (≥ 40 px, eigenes Auswahlfeld).
- [ ] Anmeldung und Sitzung: Die Übersicht (neuestes Protokoll) meldet sich über Prisma an; die Sitzung gilt für alle Welten desselben Servers und geht über localStorage an die Welt-Builds. Fallback, wenn Prisma abweicht (Anmeldung dann in der Welt); Kontoverwaltung entsprechend; Sitzungsformat per Unit-Test festhalten.
- [ ] Gemeinsamer Origin: Einstellungen (alter Build trifft auf unbekannte Schlüssel und darf sie nicht löschen), „Neuigkeiten gelesen“, zuletzt gespielte Welt; Einzelspiel-Spielstände nur unter `/solo/`, vorhandene Spielstände übernehmen.
- [ ] Service Worker und PWA: `sw.js` je Build nur für den eigenen Scope; der unter `/` bedient `/w/*` und `/solo/` und `/worlds.json` nicht aus dem Cache; alten Root-Service-Worker sauber ablösen; Manifest/`start_url` `/`; Update-Hinweis (`version.json`) je Build.
- [ ] Umstellung: alte Lesezeichen/PWAs auf `/` werden weitergeleitet; Adressen in Chat und Web-Push (Phase 158) auf `/w/<id>/`.
- [ ] Tooling und Doku: `promote-check.mjs` und Skill `promote` (Web-Version je Welt, game-core-Warnung entfällt), Skill `release` („Nach dem Tag“), `deploy/test-deploy.sh`, README, CLAUDE.md (Veröffentlichen, Vertrag `/worlds.json` und Sitzung), Hilfe und Anleitung in allen Sprachen (Skill `add-ui-text`).
- [ ] Unit-Tests: App-Modi, Weltzuordnung, Weiterleitung, `/worlds.json`-Format, Sitzungsformat, neue Protokollfelder (`apps/server/test/server/seasons.test.ts`).
- [ ] Browser-Tests: Übersicht → Welt, Weltwechsel über „Welt: …“ ohne neue Anmeldung, „Zur Weltauswahl“, Einzelspiel unter `/solo/` (`e2e/online/join.spec.ts`, `e2e/game/start.spec.ts`, `e2e/mobile/start-nav.spec.ts`, `e2e/mobile/online.spec.ts`; Testserver-Pfade in `playwright.config.ts`); Screenshots der Anleitung (`npm run screenshots`).
- [ ] `test-deploy.sh`: Links schalten gemeinsam, Aufräumen behält genutzte Builds, Rollback, `/worlds.json` erzeugt.
- [ ] Version 0.113.0, CHANGELOG, Neuigkeiten (`/release`); mit #40/#41 zusammenführen.
- [ ] Erster Live-Einsatz: Ablauf Schritt für Schritt hier dokumentieren; Vega/Altair vor dem 2027-01-01 auf die Version mit dieser Phase heben, damit kein Build ohne den neuen Mechanismus übrig bleibt.

## Statuslog
- 2026-12-23: Phase angelegt; Entscheidungen mit dem User geklärt (Übersicht unter `/`, Welten unter `/play/<id>/`, Einzelspiel `/play/solo/`, Weiterleitung, direkter Weltwechsel, `/worlds.json`).
- 2026-12-23: Arbeitspaket Workflows ergänzt; Patch-Tags nehmen die Oberfläche von Prisma mit, stable nur per `/promote` (User).

- 2026-12-23: Pfade geändert (User): Welten `/w/<id>/` (gleicher Pfad wie ihr WebSocket, der Server beantwortet sonst nur `/health`), Einzelspiel `/solo/`.

## Offene Punkte
- Web-Build im Server-Archiv mitliefern (Empfehlung, siehe Arbeitspaket Workflows) oder in `deploy-web.yml` nach Version vorhalten?
- Antwortet der Server auf `SEASONS_INFO` auch bei abweichendem Protokoll? Sonst sieht die Übersicht zurückliegende Welten nicht.
- Anmeldung, wenn Prisma per `ref` auf einem ungetaggten Stand mit anderem Protokoll läuft.
- Reihenfolge mit PRs #40/#41 (beide 0.113.0, Protokolländerung): diese Phase zuerst oder gemeinsam.
