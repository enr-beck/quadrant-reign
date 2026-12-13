# Phase 119: Flotten zurückrufen

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog „Flotten zurückrufen“, User 2026-12-11; Spieler-Feedback #28)

## Ausgangslage
Eine gestartete Flotte (Angriff oder Spionagemission) fliegt unaufhaltsam zum Ziel. Wer sich verschätzt hat (Ziel inzwischen stärker, falsches Ziel, Flotte daheim gebraucht), kann nichts mehr tun. Spieler und User haben sich unabhängig voneinander einen Rückruf gewünscht.

Heute beim Start (`LAUNCH_ATTACK` in `actions.ts`): Racherecht wird verbraucht (`consumeRevenge`), `lastAttackTickByTarget` setzt die Angriffssperre auf das Ziel, `stats.attacks` steigt, Ereignis `FLEET_LAUNCHED`. Die Feindseligkeit (`hostility.ts`) wird erst beim Kampf bzw. Spionagebericht erfasst. Spione fliegen als `Fleet` mit `mission` (Phase 49).

## Ziel & Scope
- Neue Aktion `RECALL_FLEET { empireId, fleetId }`: eine eigene Flotte auf dem Hinflug kehrt um.
- Gilt für Angriffsflotten **und** Spionagemissionen (Aufklärung, Diebstahl, Sabotage).
- Rückflugdauer = bisher geflogene Ticks (Reisezeit beim Start − `ticksLeft`); Sprungkorvette wirkt bereits über die Startreisezeit. Bei 0 geflogenen Ticks mindestens 1 Tick (prüfen, ob das vorkommt).
- Kein Kampf, keine Mission, kein Bericht beim Ziel; die Schiffe kommen wie bei einer normalen Rückkehr nach Hause.
- Eigenes Ereignis (z. B. `FLEET_RECALLED` mit `fleetId`, `targetId`, `arrivalTick`) für Berichte/Verlauf des Absenders.
- Web: Button „Zurückrufen“ an der Flotte in der Flottenübersicht (nur auf dem Hinflug), mit Bestätigung.
- **Nicht** im Scope: Begrenzung des Rückrufzeitpunkts, Umleiten auf ein anderes Ziel, Rückruf auf dem Rückflug.

## Entscheidungen
- **Spionage:** auch zurückrufbar (User, 2026-12-14).
- **Folgen des Starts bleiben** (User, 2026-12-14): Racherecht bleibt verbraucht, Angriffssperre auf das Ziel bleibt, `stats.attacks` bleibt. Kein Feindseligkeitseintrag und keine Meldung beim Ziel, da kein Kampf. Begründung: kein kostenloses Starten/Zurückrufen, um Sperren oder Racherecht zurückzusetzen.
- **Keine Begrenzung** des Zeitpunkts (User, 2026-12-14): Rückruf jederzeit auf dem Hinflug, auch kurz vor Ankunft.
- **Validierung:** Flotte existiert, gehört dem Absender, `phase === 'outbound'`; sonst `{ ok: false, reason }` mit neuen Reason-IDs.
- **KI:** ruft nicht zurück (kann später ergänzt werden).
- **Version:** nächste Minor-Version 0.92.0 (0.91.6 ist getaggt), weil neue Aktion, Protokoll und Server betroffen; Protokollversion prüfen und ggf. erhöhen.

## Arbeitspakete
- [ ] game-core: Aktion `RECALL_FLEET` in `types.ts`, `validateAction` + `applyAction`, Ereignis `FLEET_RECALLED`; Rückflugdauer aus geflogenen Ticks (ggf. Startreisezeit an der Flotte speichern, Spielstand-Migration beachten)
- [ ] Unit-Tests: Angriff zurückrufen (Rückflugdauer, Schiffe kommen heim, kein Kampf), Spione zurückrufen (keine Mission, kein Bericht), fremde/unbekannte Flotte, Flotte auf dem Rückflug, Racherecht/Sperre bleiben, kein Feindseligkeitseintrag
- [ ] Server/Protokoll: Aktion zulassen (Protokoll-Validierung), Spielersicht unverändert
- [ ] Web: Button in der Flottenübersicht, Bestätigung, Ereignis in Berichten/Verlauf; Texte in `i18n/de/…`/`en/…` (Aktion, Reasons, Ereignis)
- [ ] Hilfe und `docs/gameplay*.md` (Abschnitt Flotten/Angriff)
- [ ] Browser-Test Desktop (`e2e/game/combat.spec.ts` bzw. `espionage.spec.ts`) und Smartphone (`e2e/mobile/…`), Screenshots prüfen
- [ ] Version 0.92.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-14: Phase angelegt; Entscheidungen zu Spionage, Startfolgen und Begrenzung mit dem User geklärt.

## Offene Punkte
- Speichert die Flotte ihre Startreisezeit nicht, muss sie ergänzt werden (alte Spielstände: Fallback, z. B. Rückflug = verbleibende Hinflugzeit oder Neuberechnung).
- Wo genau steht die Flottenübersicht im Web (Ansicht prüfen), und wie zeigt sie Spione?
