import { describe, expect, it } from 'vitest';
import {
  BUILDING_IDS,
  createInitialState,
  getPlayerView,
  parseIntel,
  RACE_IDS,
  REASONS,
  RESEARCH_IDS,
  SHIP_TYPE_IDS,
  type GameEvent,
  type ProtocolErrorCode,
  MISSIONS,
} from '@quadrant-reign/game-core';
import {
  codeText,
  combatReportText,
  describeEvent,
  hasReportDetails,
  plannedRaceBonuses,
  powerPartsText,
  raceBonuses,
  raceBonusLines,
  reasonText,
  shipList,
  shipListByKind,
  spyReportText,
} from '../src/game/text';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import { contentLanguage, createI18n, detectLanguage, LANGUAGES } from '../src/i18n/i18n';
import { pluralizer } from '../src/i18n/plural';

/** fmtPct trennt Zahl und „%“ mit einem geschützten Leerzeichen */
const NBSP = String.fromCharCode(160);

const DE = createI18n('de');
const EN = createI18n('en');

/** Alle Blätter eines Wörterbuchs als Pfad → Wert (Funktionen werden mit Platzhaltern aufgerufen). */
function leaves(obj: unknown, path = ''): [string, string][] {
  if (typeof obj === 'string') return [[path, obj]];
  if (typeof obj === 'function') {
    const args = Array.from({ length: (obj as (...a: unknown[]) => string).length }, (_, i) => `#${i}`);
    return [[path, String((obj as (...a: unknown[]) => string)(...args))]];
  }
  if (typeof obj === 'object' && obj !== null) {
    return Object.entries(obj).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  }
  return [];
}

describe('Wörterbücher', () => {
  it('Deutsch und Englisch haben dieselben Schlüssel und keine leeren Texte', () => {
    const deKeys = leaves(de).map(([k]) => k);
    const enKeys = leaves(en).map(([k]) => k);
    expect(enKeys).toEqual(deKeys);
    // Ausnahme: Themen der Hilfe ohne Faktenkasten liefern eine leere Liste, die Häufigen Fragen haben keinen Detailtext
    for (const [key, value] of [...leaves(de), ...leaves(en)]) if (!/^help\.topics\.(\w+\.facts|(faq|firstSteps|glossary)\.body)$/.test(key)) expect(value.trim(), key).not.toBe('');
  });

  it('decken alle IDs aus dem Kern ab', () => {
    for (const m of [de, en]) {
      for (const r of RACE_IDS) expect(m.races[r].name).toBeTruthy();
      for (const b of BUILDING_IDS) expect(m.buildings[b]).toBeTruthy();
      for (const s of SHIP_TYPE_IDS) expect(m.ships[s]).toBeTruthy();
      for (const r of RESEARCH_IDS) expect(m.research[r].name).toBeTruthy();
      for (const r of Object.values(REASONS)) expect(m.reasons[r]).toBeTruthy();
      for (const q of MISSIONS) {
        expect(m.quests.items[q.id].title('1')).toBeTruthy();
        expect(m.quests.items[q.id].hint).toBeTruthy();
      }
    }
  });

  it('englische Texte enthalten keine deutschen Umlaute', () => {
    for (const [key, value] of leaves(en)) expect(value, key).not.toMatch(/[äöüÄÖÜß]/);
  });
});

describe('Zahlenformat', () => {
  it('folgt der Sprache', () => {
    expect(DE.fmt(1234567)).toBe('1.234.567');
    expect(EN.fmt(1234567)).toBe('1,234,567');
    expect(DE.fmtPct(0.25)).toBe(`25${NBSP}%`);
    expect(EN.fmtPct(0.25)).toBe('25%');
  });

  it('kürzt große Zahlen ab 100.000 mit k/M/B/T/Q ab', () => {
    const nbsp = String.fromCharCode(160);
    expect(DE.fmtShort(99_999)).toBe('99.999');
    expect(EN.fmtShort(99_999)).toBe('99,999');
    expect(DE.fmtShort(123_456)).toBe(`123,5${nbsp}k`);
    expect(EN.fmtShort(123_456)).toBe(`123.5${nbsp}k`);
    expect(DE.fmtShort(12_300_000)).toBe(`12,3${nbsp}M`);
    expect(EN.fmtShort(4_000_000_000)).toBe(`4${nbsp}B`);
    expect(EN.fmtShort(7.25e12)).toBe(`7.3${nbsp}T`);
    expect(EN.fmtShort(2e15)).toBe(`2${nbsp}Q`);
    // Rundung über die Stufengrenze: nicht "1.000 k"
    expect(DE.fmtShort(999_960)).toBe(`1${nbsp}M`);
    expect(DE.fmtShort(-250_000)).toBe(`-250${nbsp}k`);
  });

  it('Prozent mit Vorzeichen', () => {
    expect(DE.fmtSignedPct(0.4)).toBe(`+40${NBSP}%`);
    expect(DE.fmtSignedPct(-0.25)).toBe(`−25${NBSP}%`);
    expect(EN.fmtSignedPct(0)).toBe('±0%');
  });
});

describe('detectLanguage', () => {
  it('nimmt die erste unterstützte Browsersprache, sonst Englisch', () => {
    expect(detectLanguage(['de-AT', 'en'])).toBe('de');
    expect(detectLanguage(['en-GB', 'de'])).toBe('en');
    expect(detectLanguage(['it-IT', 'de-DE'])).toBe('de');
    expect(detectLanguage(['fr-FR', 'de-DE'])).toBe('fr');
    expect(detectLanguage(['pt-PT'])).toBe('pt');
    expect(detectLanguage(['ru'])).toBe('ru');
    expect(detectLanguage(['it-IT'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });

  it('kennt Deutsch, Englisch und sechs weitere Sprachen (Phase 141)', () => {
    expect(LANGUAGES).toEqual(['de', 'en', 'fr', 'es', 'pl', 'pt', 'tr', 'ru']);
  });

  it('Prozentzeichen je Sprache', () => {
    expect(createI18n('fr').fmtPct(0.25)).toBe(`25${NBSP}%`);
    expect(createI18n('pl').fmtPct(0.25)).toBe('25%');
    expect(createI18n('tr').fmtPct(0.25)).toBe('%25');
    expect(createI18n('tr').fmtSignedPct(-0.25)).toBe('−%25');
    expect(createI18n('ru').fmtPctExact(0.1234)).toBe(`12,34${NBSP}%`);
  });

  it('Inhalte nur auf Deutsch und Englisch: übrige Sprachen zeigen Englisch', () => {
    expect(LANGUAGES.map(contentLanguage)).toEqual(['de', 'en', 'en', 'en', 'en', 'en', 'en', 'en']);
  });

  it('Pluralformen mit mehr als zwei Formen', () => {
    const plural = pluralizer('pl');
    const forms = { one: 'statek', few: 'statki', many: 'statków', other: 'statku' };
    expect([1, 2, 5, 22, 25].map((n) => plural(n, forms))).toEqual(['statek', 'statki', 'statków', 'statki', 'statków']);
    expect(pluralizer('en')(3, { one: 'ship', other: 'ships' })).toBe('ships');
  });
});

describe('Berichte mit eigener Adresse', () => {
  const base = { id: 1, tick: 3, empireId: 'p1' };
  it('nur Kampf, Spionagebericht, erfolgreicher und abgewehrter Spionagevorfall mit Zahlen haben Details', () => {
    expect(hasReportDetails({ ...base, type: 'SPY_INCIDENT', mission: 'sabotage', success: true, attackerId: null })).toBe(true);
    // abgewehrt ohne Zahlen (Meldungen vor 0.44.0)
    expect(hasReportDetails({ ...base, type: 'SPY_INCIDENT', mission: 'sabotage', success: false, attackerId: null })).toBe(false);
    const repelled = { ...base, type: 'SPY_INCIDENT', mission: 'recon', success: false, attackerId: 'empire-02', spiesSent: 20, spiesLost: 6, sent: { terranNightjar: 20 }, lost: { terranNightjar: 6 } } as const;
    expect(hasReportDetails(repelled)).toBe(true);
    expect(hasReportDetails({ ...base, type: 'MARKET_TRADE', good: 'titanium', side: 'buy', amount: 100, credits: 400, fee: 8, placed: 0, priceCents: 400 })).toBe(false);
  });
});

describe('zusammengesetzte Texte', () => {
  it('reasonText und codeText übersetzen Spiel- und Verbindungscodes', () => {
    expect(reasonText(DE, { ok: false, reason: 'INSUFFICIENT_CREDITS' })).toBe('Nicht genug Credits');
    expect(reasonText(EN, { ok: false, reason: 'INSUFFICIENT_CREDITS' })).toBe('Not enough credits');
    expect(reasonText(DE, { ok: true })).toBe('');
    expect(codeText(EN, 'GAME_FULL')).toBe('The game is full');
    expect(codeText(DE, 'NOT_CONNECTED')).toBe('Keine Verbindung zum Server');
    expect(codeText(DE, 'NEU')).toBe('NEU');
    expect(codeText(DE, 'toString')).toBe('toString');
  });

  it('jeder Fehlercode des Servers hat einen Text in beiden Sprachen', () => {
    // Record erzwingt per Typecheck, dass neue Codes hier ergänzt werden.
    const codes: Record<ProtocolErrorCode, true> = {
      INVALID_MESSAGE: true,
      SEASON_ENDED: true,
      PROTOCOL_MISMATCH: true,
      NOT_JOINED: true,
      ALREADY_JOINED: true,
      UNKNOWN_TOKEN: true,
      INVALID_NAME: true,
      INVALID_EMBLEM: true,
      GAME_FULL: true,
      RATE_LIMITED: true,
      SERVER_ERROR: true,
      TOO_MANY_EMPIRES: true,
      WORLD_NOT_OPEN: true,
      CHAT_RATE_LIMITED: true,
      INVALID_CHAT: true,
      NOT_ADMIN: true,
      INVALID_USERNAME: true,
      INVALID_PASSWORD: true,
      NOT_AUTHENTICATED: true,
      USERNAME_TAKEN: true,
      BAD_CREDENTIALS: true,
      SESSION_EXPIRED: true,
      AUTH_RATE_LIMITED: true,
      ACCOUNT_REQUIRED: true,
      ALREADY_LINKED: true,
      ALREADY_AUTHENTICATED: true,
      AUTH_PENDING: true,
      INVALID_FEEDBACK: true,
      FEEDBACK_RATE_LIMITED: true,
      INVALID_ROOM: true,
      ROOM_EXISTS: true,
      ROOM_NOT_FOUND: true,
      ROOM_LIMIT: true,
      NOT_IN_CHANNEL: true,
      DM_REFUSED: true,
      TARGET_BLOCKED: true,
      INVALID_TARGET: true,
      INVALID_REPORT: true,
      REPORT_RATE_LIMITED: true,
      REACTION_LIMIT: true,
      PUSH_UNAVAILABLE: true,
      PUSH_INVALID: true,
    };
    for (const code of Object.keys(codes)) {
      expect(codeText(DE, code)).not.toBe(code);
      expect(codeText(EN, code)).not.toBe(code);
    }
  });

  it('listet nur vorhandene Rassenboni, Tick-Boni als absolute Ticks', () => {
    expect(raceBonusLines(DE, 'nyxari')).toEqual([
      `−20${NBSP}% Quadranten-Kosten`,
      `−50${NBSP}% Spionageverluste`,
      '+1 Spionageaktion/Tick',
      `+50${NBSP}% Beute beim Diebstahl`,
    ]);
    expect(raceBonusLines(EN, 'drakonid')).toEqual([
      '−30% combat losses',
      '+20% conquered quadrants',
      '−10 ticks flight time',
      '−25% nexium yield of refineries (drawback)',
    ]);
    expect(raceBonusLines(DE, 'terran')).toContain('−5 Ticks Bauzeit Einrichtungen und Quadranten');
    expect(raceBonusLines(DE, 'pyrarch')).toContain(`+30${NBSP}% gegnerische Kampfverluste`);
    expect(raceBonusLines(EN, 'umbrite')).toContain('+50% losses of enemy spies');
    // Phase 75: Angriff, Verteidigung und Spionage stecken in den Schiffswerten, nicht mehr in den Rassenboni
    expect(raceBonusLines(DE, 'korund').join()).not.toMatch(/Angriff|Verteidigung|Spionageabwehr/);
  });

  it('bei Kosten, Dauer und Ticks ist ein Minus gut; Nachteile hat nur die Nexium-Ausbeute', () => {
    expect(raceBonuses(EN, 'sylph').map((b) => [b.text, b.drawback])).toEqual([
      ['+1 spy action/tick', false],
      ['−10 ticks build time of facilities and quadrants', false],
      ['−9 ticks ship build time', false],
      ['−5 ticks flight time', false],
    ]);
    // Phase 89: weniger Nexium-Ausbeute ist der einzige Nachteil (Drakonid, Pyrarch)
    const withDrawback = RACE_IDS.filter((race) => raceBonuses(DE, race).some((b) => b.drawback));
    expect(withDrawback.sort()).toEqual(['drakonid', 'pyrarch']);
  });

  it('geplante Boni der Vorlage: seit Phase 89 keine mehr (Lumen hat stattdessen den Nexium-Bonus)', () => {
    for (const race of RACE_IDS) {
      expect(plannedRaceBonuses(DE, race)).toEqual([]);
      expect(plannedRaceBonuses(EN, race)).toEqual([]);
    }
  });

  it('neue Rassenboni (Phase 83/84): Schiffsbrut, vernichtete Spionageaktionen und Tarnung als Text', () => {
    expect(raceBonusLines(DE, 'collective')).toContain(`Schiffsbrut: jeden Tick kostenlose Schiffe, Anzahl 3${NBSP}% deiner Quadranten, verteilt nach dem Anteil deiner Schiffstypen`);
    expect(raceBonusLines(EN, 'umbrite')).toContain('80% cloaked attacks: attacker unknown, no own losses on a victory');
    expect(raceBonusLines(EN, 'umbrite')).toContain("50% of the target's saved spy actions destroyed by a won attack");
  });

  it('Schiffslisten und Ereignisse in beiden Sprachen', () => {
    expect(shipList(EN, { terranEscortFrigate: 1200 })).toBe('1,200× Escort Frigate');
    expect(shipList(DE, {})).toBe('keine');
    // nach Art getrennt: Kampf- vor Spionageschiffen, leere Arten fehlen
    const mixed = { terranNightjar: 3, terranPatrolFighter: 15, terranSignalWarden: 1 };
    expect(shipList(DE, mixed, 'combat')).toBe('15× ' + de.ships.terranPatrolFighter);
    expect(shipList(DE, mixed, 'spy')).toBe('3× ' + de.ships.terranNightjar + ', 1× ' + de.ships.terranSignalWarden);
    expect(shipList(DE, { terranNightjar: 3 }, 'combat')).toBe('keine');
    expect(shipListByKind(DE, mixed)).toBe(
      'Kampfschiffe: 15× ' + de.ships.terranPatrolFighter + '; Spionageschiffe: 3× ' + de.ships.terranNightjar + ', 1× ' + de.ships.terranSignalWarden,
    );
    expect(shipListByKind(EN, { terranPatrolFighter: 2 })).toBe('Combat ships: 2× ' + en.ships.terranPatrolFighter);
    expect(shipListByKind(DE, {})).toBe('keine');
    const names = { empires: { 'empire-02': { name: 'Sol Concordia' } } };
    const event: GameEvent = {
      id: 1,
      tick: 3,
      empireId: 'empire-01',
      type: 'COMBAT',
      role: 'attacker',
      report: {
        attackerId: 'empire-01',
        defenderId: 'empire-02',
        attackPower: 10,
        defensePower: 5,
        attackerWon: true,
        attackerLosses: {},
        defenderLosses: {},
        quadrantsConquered: 4,
      },
    };
    expect(describeEvent(DE, names, event)).toBe('Angriff auf Sol Concordia erfolgreich – 4 Quadranten erobert');
    expect(describeEvent(EN, names, event)).toBe('Attack on Sol Concordia succeeded – 4 quadrants conquered');

    // Verteidiger: Racherecht mit Ablauftick
    const defense: GameEvent = {
      ...event,
      empireId: 'empire-02',
      role: 'defender',
      report: { ...event.report, attackerId: 'empire-02', defenderId: 'empire-01', attackerWon: false },
      revengeUntil: 51,
    };
    expect(describeEvent(DE, names, defense)).toBe('Angriff von Sol Concordia abgewehrt · Racherecht bis Tick 51');
    expect(describeEvent(EN, names, defense)).toBe('Repelled an attack by Sol Concordia · right of revenge until tick 51');

    // Abgewehrte Spionage: Absender, geschickte und getötete Spione; ältere Meldungen ohne Zahlen
    const incident: GameEvent = { id: 2, tick: 3, empireId: 'empire-01', type: 'SPY_INCIDENT', mission: 'recon', success: false, attackerId: 'empire-02', spiesSent: 20, spiesLost: 6 };
    expect(describeEvent(DE, names, incident)).toBe('Aufklärung von Sol Concordia abgewehrt: 20 Spione, 6 getötet');
    expect(describeEvent(EN, names, incident)).toBe('Reconnaissance by Sol Concordia repelled: 20 spies, 6 killed');
    const { spiesSent: _s, spiesLost: _l, ...legacy } = incident;
    expect(describeEvent(DE, names, legacy as GameEvent)).toBe('Aufklärung von Sol Concordia abgewehrt');
  });

  it('Kampfbericht als Klartext: Ereigniszeile, Beteiligte, Kräfte, Verluste, Eroberung', () => {
    const names = { empires: { 'empire-01': { name: 'Nova' }, 'empire-02': { name: 'Sol Concordia' } } };
    const event: Extract<GameEvent, { type: 'COMBAT' }> = {
      id: 1,
      tick: 3,
      empireId: 'empire-02',
      type: 'COMBAT',
      role: 'defender',
      report: {
        attackerId: 'empire-01',
        defenderId: 'empire-02',
        attackPower: 1200,
        defensePower: 500,
        attackerWon: true,
        attackerLosses: { terranPatrolFighter: 2 },
        defenderLosses: {},
        quadrantsConquered: 4,
      },
    };
    expect(combatReportText(DE, names, event).split('\n')).toEqual([
      'T3 ' + describeEvent(DE, names, event),
      'Angreifer: Nova',
      'Verteidiger: Sol Concordia',
      'Kampfkraft: 1.200 gegen 500',
      'Verluste Angreifer: 2× ' + de.ships.terranPatrolFighter,
      'Verluste Verteidiger: keine',
      'Eroberte Quadranten: 4',
    ]);
    // Angreifer ohne gegnerische Verteidigung: nur eigene Kraft und Stufe des Kräfteverhältnisses
    const { defensePower: _d, ...withoutDefense } = event.report;
    const attack = { ...event, empireId: 'empire-01', role: 'attacker' as const, report: { ...withoutDefense, forceTier: 'superior' as const } };
    const lines = combatReportText(EN, names, attack).split('\n');
    expect(lines).toContain('Attack power: 1,200');
    expect(lines).toContain(en.reports.ratio + ': ' + en.reports.forceTier(en.reports.forceTiers.superior));
    expect(lines.some((l) => l.startsWith('Combat power'))).toBe(false);
  });

  it('Kampfbericht als Klartext enthält auch Rückflug, Bergung, Beute und verbrannte Gebäude (0.93.1)', () => {
    const names = { empires: { 'empire-01': { name: 'Nova' }, 'empire-02': { name: 'Sol Concordia' } } };
    const event: Extract<GameEvent, { type: 'COMBAT' }> = {
      id: 1,
      tick: 3,
      empireId: 'empire-01',
      type: 'COMBAT',
      role: 'attacker',
      survivors: { terranPatrolFighter: 5 },
      returnTick: 9,
      report: {
        attackerId: 'empire-01',
        defenderId: 'empire-02',
        attackPower: 1200,
        defensePower: 500,
        attackerWon: true,
        attackerLosses: {},
        defenderLosses: {},
        quadrantsConquered: 1,
        attackerSalvaged: 300,
        plundered: { credits: 100, titanium: 50, nexium: 0 },
        buildingsBurned: { scoutStation: 2 },
      },
    };
    const lines = combatReportText(DE, names, event).split('\n');
    expect(lines).toContain(`${de.reports.fleetReturn}: ${de.reports.fleetReturnValue('5× ' + de.ships.terranPatrolFighter, '9')}`);
    expect(lines).toContain(`${de.reports.attackerSalvaged}: ${de.reports.titaniumValue('300')}`);
    expect(lines).toContain(`${de.reports.plundered}: ${de.reports.resourcesValue('100', '50', undefined)}`);
    expect(lines).toContain(`${de.reports.buildingsBurned}: 2× ${de.buildings.scoutStation}`);
  });

  it('Kampfbericht als Klartext enthält die Aufschlüsselung der Kräfte und die eigene Verlustquote (0.98.0)', () => {
    const names = { empires: { 'empire-01': { name: 'Nova' }, 'empire-02': { name: 'Sol Concordia' } } };
    const event: Extract<GameEvent, { type: 'COMBAT' }> = {
      id: 1,
      tick: 3,
      empireId: 'empire-02',
      type: 'COMBAT',
      role: 'defender',
      breakdown: {
        attack: { ships: 1000, base: 0, bonus: 0.2, luck: 1 },
        defense: { ships: 400, base: 100, bonus: 0, luck: 1, parts: { research: 0, scouts: 0 }, lossRate: 0.5 },
      },
      report: { attackerId: 'empire-01', defenderId: 'empire-02', attackPower: 1200, defensePower: 500, attackerWon: true, attackerLosses: {}, defenderLosses: {}, quadrantsConquered: 4 },
    };
    const lines = combatReportText(DE, names, event).split('\n');
    expect(lines).toContain(`${de.reports.attackPower}: 1.200 = ${powerPartsText(DE, event.breakdown!.attack)}`);
    expect(lines).toContain(`${de.reports.defensePower}: 500 = ${powerPartsText(DE, event.breakdown!.defense!)}`);
    expect(powerPartsText(DE, event.breakdown!.defense!)).toContain(de.reports.powerBase('100'));
    expect(lines).toContain(`${de.reports.ratio}: ${de.reports.ratioValue('2,4', true)}`);
    expect(lines).toContain(`${de.reports.ownLossRate}: ${de.reports.ownLossRateValue(`50${NBSP}%`)}`);
    expect(lines.some((l) => l.startsWith(de.reports.power + ':'))).toBe(false);
  });

  it('Aufklärungsbericht als Klartext: alle Zeilen inklusive Flotten, Code für den Kampfrechner am Ende (0.98.0)', () => {
    const base = createInitialState({
      seed: 1,
      players: [
        { name: 'Ich', race: 'terran', isAI: false },
        { name: 'Feind', race: 'terran', isAI: true },
        { name: 'Dritter', race: 'terran', isAI: true },
      ],
    });
    const view = getPlayerView(base, 'empire-01');
    const event: Extract<GameEvent, { type: 'SPY_REPORT' }> = {
      id: 7,
      tick: 12,
      empireId: 'empire-01',
      type: 'SPY_REPORT',
      report: {
        attackerId: 'empire-01',
        targetId: 'empire-02',
        mission: 'recon',
        success: true,
        spiesSent: 10,
        spiesLost: 2,
        returnTick: 15,
        intel: {
          resources: { credits: 5000, titanium: 300, nexium: 10 },
          quadrants: 40,
          buildings: Object.fromEntries(BUILDING_IDS.map((b) => [b, 0])) as Record<(typeof BUILDING_IDS)[number], number>,
          ships: { terranPatrolFighter: 7 },
          research: Object.fromEntries(RESEARCH_IDS.map((r) => [r, 0])) as Record<(typeof RESEARCH_IDS)[number], number>,
          fleets: [
            { targetId: 'empire-01', ships: { terranEscortFrigate: 3 }, phase: 'outbound', arrivalTick: 14 },
            { targetId: 'empire-03', ships: { terranPatrolFighter: 2 }, phase: 'returning', arrivalTick: 18 },
          ],
        },
      },
    };
    const text = spyReportText(DE, view, event);
    const lines = text.split('\n');
    expect(lines[0]).toBe('T12 ' + describeEvent(DE, view, event));
    expect(lines).toContain(`${de.reports.target}: Feind`);
    expect(lines).toContain(`${de.reports.spies}: ${de.reports.spiesSentLost('10', '2')}`);
    expect(lines).toContain(`${de.reports.quadrants}: 40`);
    expect(lines).toContain(`${de.common.shipKinds.combat}: 7× ${de.ships.terranPatrolFighter}`);
    expect(lines).toContain(`${de.reports.fleetsRow}:`);
    expect(lines).toContain(`- ${de.reports.fleetAttack} ${de.reports.fleetOutbound(de.reports.fleetYou, '14')}: 3× ${de.ships.terranEscortFrigate}`);
    expect(lines).toContain(`- ${de.reports.fleetAttack} ${de.reports.fleetReturning('Dritter', '18')}: 2× ${de.ships.terranPatrolFighter}`);
    // letzte Zeile: Austauschformat, das der Kampfrechner auch mitten im Text erkennt
    // 0.99.0: kurzer Code, nur Wortzeichen
    expect(lines.at(-1)).toMatch(/^QRINTEL2_[A-Za-z0-9_]+$/);
    const parsed = parseIntel(text);
    expect(parsed.ok && parsed.intel.ships).toEqual({ terranPatrolFighter: 7 });
    expect(parsed.ok && parsed.intel.targetId).toBe('empire-02');

    // Basisbericht: Schiffe und Forschung als nicht aufgeklärt, ohne Flottenzeile
    const { ships: _s, research: _r, fleets: _f, ...basic } = event.report.intel!;
    const basicLines = spyReportText(EN, view, { ...event, report: { ...event.report, intel: basic } }).split('\n');
    expect(basicLines).toContain(`${en.reports.shipsRow}: ${en.reports.notRevealed}`);
    expect(basicLines).toContain(`${en.reports.research}: ${en.reports.notRevealed}`);
    expect(basicLines.some((l) => l.startsWith(en.reports.fleetsRow))).toBe(false);
  });

  it('nennt den Auftraggeber erfolgreicher Spionage, wenn die Spurenanalyse ihn erkannt hat (Phase 51)', () => {
    const names = { empires: { 'empire-02': { name: 'Sol Concordia' } } };
    const traced: GameEvent = { id: 3, tick: 4, empireId: 'empire-01', type: 'SPY_INCIDENT', mission: 'theft', success: true, attackerId: 'empire-02', traced: true };
    expect(describeEvent(DE, names, traced)).toBe('Ressourcenraub von Sol Concordia – Auftraggeber durch Spurenanalyse erkannt');
    expect(describeEvent(EN, names, traced)).toBe('Resource theft by Sol Concordia – sender identified by trace analysis');
    expect(describeEvent(DE, names, { ...traced, attackerId: null, traced: undefined } as GameEvent)).toContain('Täter unbekannt');
  });
});

describe('Allianz-Ereignisse (Phase 91)', () => {
  const names = { empires: { 'empire-01': { name: 'Liga von Sol' }, 'empire-02': { name: 'Beta' } } };
  const base = { id: 1, tick: 4, type: 'ALLIANCE', allianceId: 1, name: 'Sternenbund', tag: 'SB' } as const;
  it('schreibt aus Sicht des Empfängers, „du“ wenn es um ihn selbst geht', () => {
    const joined: GameEvent = { ...base, empireId: 'empire-01', change: 'joined', subjectId: 'empire-02' };
    expect(describeEvent(DE, names, joined)).toBe('Beta ist der Allianz Sternenbund [SB] beigetreten');
    expect(describeEvent(DE, names, { ...joined, empireId: 'empire-02' })).toBe('Du bist der Allianz Sternenbund [SB] beigetreten');
    const invited: GameEvent = { ...base, empireId: 'empire-02', change: 'invited', subjectId: 'empire-02', byId: 'empire-01' };
    expect(describeEvent(EN, names, invited)).toBe('Liga von Sol invites you to the alliance Sternenbund [SB]');
    expect(describeEvent(DE, names, { ...base, empireId: 'empire-02', change: 'kicked', subjectId: 'empire-02', byId: 'empire-01' })).toBe(
      'Du wurdest aus der Allianz Sternenbund [SB] entfernt',
    );
  });
});
