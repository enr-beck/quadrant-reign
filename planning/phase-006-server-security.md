# Phase 6: Absicherung des Online-Modus

> Lebendes Dokument: Plan, aktueller Stand und Implementierungsnotizen für Phase 6.
> Nach jedem abgeschlossenen Arbeitspaket (AP) aktualisieren: Checkliste, Statuslog, Notizen.
> Übergeordneter Fahrplan: [plan.md](plan.md) · Vorphasen: [phase-004-multiplayer-server.md](phase-004-multiplayer-server.md), [phase-005-i18n-themes.md](phase-005-i18n-themes.md) · Regeln: [../CLAUDE.md](../CLAUDE.md)

**Status:** ✅ Abgeschlossen (2026-12-05) – 185 Kern-, 46 Server-, 70 Web-Tests, 15 Browser-Tests grün; Typecheck und Build grün
**Aktuelles AP:** – (nächster Schritt: Balancing oder Accounts)

---

## 1. Ziel & Scope

Der Spielserver kann öffentlich erreichbar betrieben werden, ohne dass einzelne Clients ihn überlasten, fremde Webseiten ihn nutzen oder ein gestohlener Spielstand Zugänge preisgibt.

**In Phase 6:**
- Origin-Prüfung beim Verbindungsaufbau (Liste erlaubter Webseiten)
- Begrenzungen: Verbindungen gesamt und pro IP, Nachrichtenrate pro Verbindung, neue Imperien pro IP und Stunde
- Verbindungen ohne Beitritt werden nach kurzer Zeit getrennt; tote Verbindungen per Ping/Pong erkannt
- Tokens nur als Hash (SHA-256) in der Speicherdatei, Vergleich in konstanter Zeit; alte Spielstände werden beim Laden umgestellt
- TLS: optional direkt im Server (Zertifikat + Schlüssel), sonst hinter einem Reverse-Proxy; IP aus `X-Forwarded-For` nur bei `TRUST_PROXY=1`
- Web: verbindet sich von HTTPS-Seiten standardmäßig per `wss://`; Texte für die neuen Fehlercodes

**Explizit NICHT in Phase 6:**
- Accounts mit Passwort / E-Mail, Lobby mit mehreren Partien (das Token bleibt die Identität)
- Umgang mit inaktiven Spielern (Spielregel, kein Sicherheitsthema)
- Sicherheits-Header / Content-Security-Policy für das Ausliefern des Web-Clients (gehört zum Webserver des Deployments)

---

## 2. Entscheidungen

| # | Entscheidung | Begründung |
|---|---|---|
| E1 | Keine Accounts; Token bleibt Identität, wird aber nur gehasht gespeichert | Accounts bräuchten Registrierung, Passwort-Hashing, Wiederherstellung und UI – eigene Phase. Das Token (192 Bit Zufall) ist nicht erratbar; eine geleakte Speicherdatei verrät keine Zugänge mehr |
| E2 | SHA-256 statt Passwort-Hash (scrypt/argon2) | Tokens sind zufällig und lang, kein Wörterbuchangriff möglich; ein langsamer Hash brächte nur Last |
| E3 | Origin-Prüfung per Liste `ALLOWED_ORIGINS`; ohne Angabe nur `localhost`/`127.0.0.1`/`[::1]` (jeder Port); `*` erlaubt alle | Sicher als Standard, lokale Entwicklung funktioniert ohne Konfiguration. Clients ohne Origin-Header (keine Browser) sind erlaubt – sie könnten den Header ohnehin fälschen; die übrigen Limits gelten für sie genauso |
| E4 | Nachrichtenrate als Token-Bucket pro Verbindung; zu viele Nachrichten → `ERROR RATE_LIMITED`, anhaltendes Fluten → Trennung mit Code 1008 | Normale Bedienung (einzelne Klicks) wird nie gebremst, Skripte schon |
| E5 | Verbindungsgrenzen werden schon beim HTTP-Upgrade geprüft (403 Origin, 429 pro IP, 503 Server voll) | Abgelehnte Verbindungen kosten keinen WebSocket |
| E6 | Neue Imperien pro IP und Stunde begrenzt (Standard 5); Wiederverbinden zählt nicht | Verhindert, dass ein Einzelner die Partie mit Imperien füllt (`MAX_PLAYERS`) |
| E7 | Limits und Zeiten sind Serverkonfiguration (Umgebungsvariablen in `config.ts`), nicht `game-core/constants.ts` | Betriebsparameter, keine Spielregeln |
| E8 | TLS optional über `TLS_CERT_FILE` + `TLS_KEY_FILE`; empfohlen ist ein Reverse-Proxy | Beides möglich ohne zusätzliche Abhängigkeit |
| E9 | Speicherformat 2 (`tokenHash` statt `token`); Format 1 wird beim Laden gehasht | Bestehende Partien und Zugänge bleiben gültig |

---

## 3. Arbeitspakete

- [x] **AP1 – Bausteine (`security.ts`)**
  Token-Bucket, Zähler pro IP (Verbindungen, Beitritte im Zeitfenster), Origin-Prüfung, Client-IP, Token-Hash und Vergleich. Unit-Tests mit eingespeister Zeit.

- [x] **AP2 – Token-Hashing & Speicherformat 2**
  `GameRoom` speichert nur Hashes; Migration von Format 1. Tests.

- [x] **AP3 – Konfiguration**
  Neue Umgebungsvariablen mit Standardwerten und Prüfung. Tests.

- [x] **AP4 – Server einbauen**
  Eigener HTTP(S)-Server mit Upgrade-Prüfung, Rate-Limit, Beitrittslimit, Beitritts-Timeout, Heartbeat, TLS. Integrationstests.

- [x] **AP5 – Web**
  `wss://` bei HTTPS, Texte für neue Fehlercodes (de/en), Playwright-Konfiguration. E2E.

- [x] **AP6 – Abschluss**
  Gesamtcheck, Doku (`plan.md`, Betriebshinweise), offene Punkte.

**Pflicht nach jedem AP:** `npm run typecheck` + `npm test` (+ `npm run e2e` und `npm run build -w apps/web` bei Änderungen am Web) → Ergebnis ins Statuslog.

---

## 4. Statuslog

| Datum | AP | Was | Typecheck | Tests |
|---|---|---|---|---|
| 2026-12-05 | – | Phase-6-Plan erstellt | – | – |
| 2026-12-05 | AP1 | `security.ts`: `TokenBucket`, `ConnectionCounter`, `SlidingWindowLimiter`, `isOriginAllowed`, `clientIp`, `hashToken`/`hashesEqual` | ✅ | ✅ Server 9 neue |
| 2026-12-05 | AP2 | `GameRoom` speichert `tokenHash`; Speicherformat 2, Format 1 wird beim Laden umgestellt | ✅ | ✅ |
| 2026-12-05 | AP3 | `config.ts`: HOST, ALLOWED_ORIGINS, TRUST_PROXY, Limits, Zeiten, TLS-Dateien (mit Prüfung) | ✅ | ✅ Server 36 |
| 2026-12-05 | AP4 | `server.ts` auf eigenen HTTP(S)-Server mit Upgrade-Prüfung umgebaut; Rate-Limit, Beitrittslimit, Beitritts-Timeout, Heartbeat; neue Fehlercodes `RATE_LIMITED`, `TOO_MANY_EMPIRES` im Protokoll | ✅ | ✅ Server 46 (u. a. echte wss-Verbindung mit Testzertifikat) |
| 2026-12-05 | AP5 | Web: `wss://` von HTTPS-Seiten, Texte de/en für neue Codes, Test „jeder Fehlercode hat einen Text“; Playwright-Server mit höherem Beitrittslimit | ✅ | ✅ Web 70, E2E 15, Build ✅ |
| 2026-12-05 | AP6 | Gesamtcheck, manueller Start mit TLS + Origin-Liste (426 für HTTP, 403 für fremde Origin), Doku | ✅ | ✅ |

---

## 5. Implementierungsnotizen

### 5.1 Umgebungsvariablen des Servers

| Variable | Standard | Bedeutung |
|---|---|---|
| `PORT` | 8787 | Port |
| `HOST` | alle | Adresse zum Binden, z. B. `127.0.0.1` hinter einem Reverse-Proxy |
| `ALLOWED_ORIGINS` | nur localhost | Kommagetrennte Liste erlaubter Webseiten (`https://game.example`), `*` = alle |
| `TRUST_PROXY` | 0 | 1 = Client-IP aus `X-Forwarded-For` (**nur** hinter eigenem Proxy, sonst fälschbar) |
| `MAX_CONNECTIONS` | 200 | Verbindungen gesamt (darüber HTTP 503) |
| `MAX_CONNECTIONS_PER_IP` | 10 | Verbindungen pro IP (darüber HTTP 429) |
| `MESSAGES_PER_SECOND` / `MESSAGE_BURST` | 10 / 20 | Nachrichtenrate pro Verbindung |
| `NEW_EMPIRES_PER_IP_PER_HOUR` | 5 | Neue Imperien pro IP und Stunde |
| `CHAT_MESSAGES_PER_MINUTE` / `CHAT_BURST` | 12 / 4 | Chatnachrichten pro Verbindung (seit Phase 19) |
| `CHAT_HISTORY` | 100 | Gespeicherte Chatnachrichten je Partie (seit Phase 19) |
| `JOIN_TIMEOUT_SECONDS` | 10 | Zeit bis zum Beitritt |
| `HEARTBEAT_SECONDS` | 30 | Ping-Abstand; ohne Pong bis zum nächsten Ping wird getrennt |
| `TLS_CERT_FILE` / `TLS_KEY_FILE` | – | Beide gesetzt → `wss://` direkt im Server |

Dazu wie bisher `TICK_SECONDS`, `DATA_FILE`, `AI_OPPONENTS`, `MAX_PLAYERS`, `SEED`.

### 5.2 Ablauf beim Verbindungsaufbau
1. HTTP-Upgrade: Origin prüfen (403), Verbindungen gesamt (503) und pro IP (429) prüfen
2. Verbindung offen: Beitritt innerhalb von `JOIN_TIMEOUT_SECONDS`, sonst Close 1008
3. Jede Nachricht verbraucht ein Token aus dem Bucket. Ist er leer, wird die Nachricht verworfen; bei der ersten verworfenen kommt `ERROR RATE_LIMITED`, nach mehr als `MESSAGE_BURST` verworfenen in Folge Close 1008
4. `JOIN` ohne Token prüft das Beitrittslimit pro IP (`TOO_MANY_EMPIRES`); Wiederverbinden zählt nicht

### 5.3 Notizen
- Clients ohne `Origin`-Header (keine Browser) werden zugelassen; Origin schützt nur davor, dass fremde Webseiten den Server im Browser ihrer Besucher nutzen. Gegen Skripte wirken die übrigen Limits.
- Die Limits pro IP treffen Spieler hinter gemeinsamem NAT (Schule, Firma, Mobilfunk) gemeinsam; bei Bedarf `MAX_CONNECTIONS_PER_IP` und `NEW_EMPIRES_PER_IP_PER_HOUR` erhöhen.
- Empfohlenes Deployment: Reverse-Proxy (z. B. Caddy, nginx) mit TLS vor dem Server, `HOST=127.0.0.1`, `TRUST_PROXY=1`, `ALLOWED_ORIGINS=https://<eigene-domain>`; der Web-Client wird mit `VITE_GAME_SERVER_URL=wss://…` gebaut.
- `test/fixtures/test-*.pem` ist ein selbstsigniertes Zertifikat nur für Tests (localhost/127.0.0.1) – nie produktiv verwenden.
- Die Zähler (Verbindungen, Beitritte) liegen nur im Speicher; ein Neustart setzt sie zurück.

## 6. Offene Punkte / Für spätere Phasen vorgemerkt
- Accounts mit Passwort (Imperium auf mehreren Geräten, Wiederherstellung bei verlorenem Token) → geplant als Phase 14 in [plan.md](plan.md), Voraussetzung für den Premium-Account (Phase 15)
- Das Token liegt im `localStorage` des Spielers; wer Zugriff auf den Browser hat (oder per XSS), kann das Imperium übernehmen
- Sicherheits-Header / Content-Security-Policy beim Ausliefern des Web-Clients (Aufgabe des Webservers im Deployment)
- Bei jeder Aktion bekommen alle Spieler eine neue Sicht; die Ratenbegrenzung deckelt das, bei vielen Spielern auf Betroffene beschränken
- Kein Browser-Test für die Texte von `RATE_LIMITED` / `TOO_MANY_EMPIRES` (abgedeckt durch Reducer- und Texttests)
