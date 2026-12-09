# Premium-Account (Monetarisierung)

> Übersicht: [plan.md](plan.md). Aus `plan.md` ausgelagert (2026-12-09).

> Wird erst sehr spät umgesetzt, wenn alles andere passt und regelmäßig Spieler da sind. Die Phasennummer und die Plan-Datei `phase-<nr>-premium.md` kommen erst bei Beginn dazu (Entscheidung des Users vom 2026-12-07).

**Ziel:** Ein kostenpflichtiger Premium-Status pro Konto, der zusätzliche Funktionen freischaltet. Bezahlt wird wahlweise als **Monatsabo** oder **tageweise** (z. B. Pässe für 1, 7 oder 30 Tage).

**Bezahlmodell**
- Ein Konto hat ein Ablaufdatum `premiumUntil`. Jeder Kauf verlängert es: ein Tagespass um seine Laufzeit, das Abo bei jeder erfolgreichen Monatszahlung um einen Monat.
- Läuft Premium ab, fallen nur die Zusatzfunktionen weg. Spielstand, Imperium und bereits Erspieltes bleiben vollständig erhalten.
- Abwicklung über einen Zahlungsanbieter. Geprüft werden sollte ein „Merchant of Record“ (z. B. Paddle, Lemon Squeezy), der Umsatzsteuer und Rechnungen übernimmt, gegenüber Stripe/PayPal mit eigener Steuerabwicklung.
- Der Server erfährt Zahlungen nur über signierte Webhooks des Anbieters. Diese werden geprüft und idempotent verarbeitet, damit eine doppelt zugestellte Zahlung nicht doppelt verlängert. Zahlungsdaten selbst (Karten, Konten) speichert das Spiel nie.

**Einladungscodes (Idee, Stand 2026-12-05)**
Codes, die Premium ohne Zahlung freischalten oder verlängern. Alle Formen sind vorerst nur gesammelt; welche davon kommen, wird bei Beginn der Phase entschieden (siehe offene Entscheidungen). Sie lassen sich kombinieren:
- **Gutscheincodes:** Der Betreiber erzeugt Codes für eine feste Laufzeit (z. B. 7 oder 30 Tage), etwa für Tester, Gewinnspiele oder Streamer. Einlösen verlängert `premiumUntil` wie ein Tagespass.
- **Spieler werben Spieler:** Premium-Konten bekommen eine begrenzte Zahl eigener Einladungscodes. Wer sich damit registriert, erhält einige Probetage; der Einladende eventuell Bonustage, aber erst, wenn der Eingeladene selbst etwas zahlt oder eine Weile aktiv war (sonst lohnen sich Zweitkonten).
- **Geschlossener Zugang:** Registrierung zunächst nur mit Code, z. B. für eine Beta.

Regeln und Technik:
- Ein Code hat eine Laufzeit, ein Ablaufdatum und eine Höchstzahl an Einlösungen (meist 1). Jedes Konto kann denselben Code nur einmal einlösen; eingelöst wird idempotent.
- Codes sind zufällig und lang genug, dass Raten aussichtslos ist (z. B. 128 Bit, gut lesbar gruppiert). Der Server speichert sie nur als Hash, wie die Zugangs-Tokens. Fehlversuche je Konto und IP sind begrenzt (Serverkonfiguration in `security.ts`).
- Premium bleibt Kontostatus auf dem Server; `game-core` kennt keine Codes.
- Verwaltung: Codes erzeugen, sperren und Einlösungen einsehen, zunächst per Kommandozeile auf dem Server, später in einer Admin-Ansicht.
- Ansicht „Premium“: Feld „Code einlösen“ mit Ergebnis (verlängert bis …, abgelaufen, schon eingelöst).
- Tests: Einlösen, Ablauf, Höchstzahl, doppeltes Einlösen, gesperrte Codes, Ratenbegrenzung, Verlängerung zusammen mit Abo und Tagespass.
- Rechtliches: Verschenkte Codes sind unproblematisch. Werden Codes verkauft (Geschenkgutscheine), gelten Gutscheinregeln (Einlösefrist mindestens drei Jahre, Umsatzsteuer beim Verkauf) – vorher prüfen.

**Mögliche Premium-Funktionen (Komfort, kein Spielvorteil)**
- Längeres Berichtsarchiv, Such- und Filterfunktionen, Statistiken und Verlaufsdiagramme des eigenen Imperiums
- Warteschlangen (umgesetzt in Phase 25, vorerst für alle): Hier wäre zu entscheiden, ob sie Premium werden. Ursprüngliche Idee:
- Bau- und Annexions-Warteschlange: mehrere Bau-, Schiffs- und Quadrantenaufträge vorausplanen, die nacheinander starten, sobald Ressourcen und Platz reichen. Die Warteschlange spart nur Klicks, nicht Zeit oder Kosten. Kostenlose Spieler können dasselbe von Hand erreichen.
  - Begrenzt auf eine Höchstzahl an Einträgen (z. B. `PREMIUM_BUILD_QUEUE_MAX`), damit niemand die Partie über Tage vorausplant und Server und Speicher geschont werden. Die Zahl ist Serverkonfiguration bzw. Konstante; ein weiterer Eintrag über der Grenze wird mit Begründung abgelehnt (Test dafür).
- Forschungs-Warteschlange: mehrere Forschungen (auch weitere Stufen derselben) vormerken. Die nächste startet automatisch, sobald die laufende fertig ist und die Credits reichen. Es läuft weiterhin nur eine Forschung gleichzeitig; Kosten, Dauer und Voraussetzungen bleiben gleich, die Warteschlange spart nur das Warten auf den richtigen Moment.
  - Ebenfalls mit eigener Höchstzahl an Einträgen (z. B. `PREMIUM_RESEARCH_QUEUE_MAX`), getrennt von der Bau-Warteschlange; über der Grenze abgelehnt (Test dafür).
- Benachrichtigungen (E-Mail/Push) bei Angriffen, Spionage oder fertigen Aufträgen
- Notizen zu gegnerischen Imperien, Vergleich mehrerer Spionageberichte
- Zusätzliche Themes und kosmetische Elemente (Imperiumswappen, Namensfarbe)
- Teilnahme an mehreren Partien gleichzeitig
- Werbefreiheit, falls es für kostenlose Spieler Werbung gibt

**Offene Entscheidungen (vor Beginn klären)**
- **Fairness:** Empfehlung: nur Komfort und Kosmetik, **kein Pay-to-win**. Keine Ressourcen, keine kürzeren Bauzeiten, keine stärkeren Schiffe oder Schutzvorteile gegen Geld. Bei einem Spiel, in dem Spieler sich gegenseitig angreifen, vertreibt ein kaufbarer Vorteil die kostenlosen Spieler, die das Spiel erst belebt halten.
- Preise und Laufzeiten der Tagespässe, Probezeitraum, Rabatt beim Monatsabo
- Ob es zusätzlich Werbung für kostenlose Spieler geben soll
- Zahlungsanbieter (siehe oben)
- Welche Form der Einladungscodes (Gutscheine, Spieler werben Spieler, geschlossener Zugang) und wie viele Codes bzw. Tage je Form

**Architektur**
- Premium ist Kontostatus auf dem Server, **keine Spielregel**. `game-core` kennt weder Zahlungen noch Premium; die Spielmechanik ist für alle gleich.
- Der Server prüft vor jeder Premium-Funktion selbst, ob `premiumUntil` in der Zukunft liegt. Dem Client wird der Status nur zur Anzeige mitgeschickt (z. B. im `WELCOME`), nie als Grundlage für Freischaltungen.
- Der lokale Einzelspielermodus bleibt kostenlos und ohne Konto; Premium gilt nur online, weil es sich im Browser nicht durchsetzen lässt.
- Ansicht „Premium“ im Web: Status, Ablaufdatum, Kaufen/Verlängern, Abo kündigen, Rechnungen (Link zum Anbieter). Alle Texte über die Sprachdateien.

**Rechtliches (Deutschland/EU, vor dem Start fachlich prüfen lassen – keine Rechtsberatung)**
- Impressum, AGB, Datenschutzerklärung (inkl. Zahlungsanbieter als Empfänger)
- Bestellbutton „zahlungspflichtig bestellen“; Widerrufsbelehrung, bei sofort freigeschalteten digitalen Inhalten mit ausdrücklicher Zustimmung zum vorzeitigen Erlöschen des Widerrufsrechts
- Bei Abos ein gut sichtbarer **Kündigungsbutton** (§ 312k BGB) und Hinweis auf Laufzeit und Verlängerung
- Umsatzsteuer nach dem Land des Käufers (OSS-Verfahren), entfällt weitgehend mit einem Merchant of Record
- Jugendschutz: Käufe Minderjähriger berücksichtigen

**Tests (wie in jeder Phase)**
- Unit-Tests für Ablauflogik (Verlängern, Ablauf, Abo plus Tagespass zusammen) mit eingespeister Zeit
- Webhook-Tests: gültige und gefälschte Signatur, doppelte Zustellung, Rückbuchung
- Browser-Tests mit der Testumgebung (Sandbox) des Zahlungsanbieters
