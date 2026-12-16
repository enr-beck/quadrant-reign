import { describe, expect, it } from 'vitest';
import { BUILDING_IDS, createInitialState, getPlayerView, RACE_IDS, RESEARCH_IDS, SHIP_TYPE_IDS, SHIPS, type SpyIntel } from '@quadrant-reign/game-core';
import { parseReportText } from '../src/game/reportText';
import { researchValueText, shipList, SHIP_KINDS } from '../src/game/text';
import { createI18n, LANGUAGES, type I18n } from '../src/i18n/i18n';

/** Text eines Aufklärungsberichts, wie ihn ein Browser beim Kopieren der Tabelle in Reports.tsx liefert. */
function reportText(i18n: I18n, intel: Required<SpyIntel>, title: string): string {
  const { m, fmt } = i18n;
  const t = m.reports;
  const research = RESEARCH_IDS.filter((id) => intel.research[id] > 0).map((id) => researchValueText(i18n, id, intel.research[id]));
  return [
    title,
    `${t.spies}\t${t.spiesSentLost(fmt(12), fmt(1))}`,
    `${t.resources}\t${t.resourcesValue(fmt(intel.resources.credits), fmt(intel.resources.titanium))}`,
    `${t.quadrants}\t${fmt(intel.quadrants)}`,
    `${t.buildings}\t${BUILDING_IDS.map((b) => m.common.countOf(fmt(intel.buildings[b]), m.buildings[b])).join(', ')}`,
    ...SHIP_KINDS.map((kind) => `${m.common.shipKinds[kind]}\t${shipList(i18n, intel.ships, kind)}`),
    `${t.research}\t${research.length > 0 ? research.join(', ') : m.common.none}`,
  ].join('\n');
}

const zeros = <K extends string>(ids: readonly K[]) => Object.fromEntries(ids.map((id) => [id, 0])) as Record<K, number>;

describe('parseReportText', () => {
  for (const lang of LANGUAGES) {
    for (const race of RACE_IDS) {
      it(`${lang}/${race}: liest alle Felder des angezeigten Berichts`, () => {
        const ships = Object.fromEntries(
          SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race).map((id, i) => [id, 1234 * (i + 1)]),
        );
        const intel: Required<SpyIntel> = {
          resources: { credits: 1_234_567, titanium: 89_000 },
          quadrants: 2_345,
          buildings: { ...zeros(BUILDING_IDS), spaceport: 1_200, scoutStation: 300, undergroundHangar: 7 },
          ships,
          // carrierDocks 12 = Stufe 10 + Meisterstufe 2 (Phase 146: Anzeige „10 + M2“)
          research: { ...zeros(RESEARCH_IDS), defenseBelt: 4, reinforcedShields: 10, weaponTech: 1, carrierDocks: 12 },
          fleets: [],
          // Phase 146: die Zeile mit den Ausbaustufen darf das Einlesen nicht stören
          buildingLevels: { scoutStation: 3, dock: 2 },
        };
        const parsed = parseReportText(reportText(createI18n(lang), intel, 'T42 Aufklärung'));
        expect(parsed).not.toBeNull();
        expect(parsed!.race).toBe(race);
        expect(parsed!.raceConflict).toBe(false);
        expect(parsed!.quadrants).toBe(2_345);
        expect(parsed!.resources).toEqual(intel.resources);
        expect(parsed!.ships).toEqual(ships);
        expect(parsed!.buildings).toEqual(intel.buildings);
        expect(parsed!.research).toEqual({ defenseBelt: 4, reinforcedShields: 10, weaponTech: 1, carrierDocks: 12 });
        expect(reportText(createI18n(lang), intel, 'T42')).toContain(createI18n(lang).m.reports.researchValueMaster(createI18n(lang).m.research.carrierDocks.name, '10', '2'));
      });
    }
  }

  it('ohne Schiffe: Rasse aus dem Imperiumsnamen im Text', () => {
    const state = createInitialState({
      seed: 1,
      players: [
        { name: 'Ich', race: 'terran', isAI: false },
        { name: 'Schattenbund', race: 'nyxari', isAI: true },
      ],
    });
    const view = getPlayerView(state, 'empire-01');
    const intel: Required<SpyIntel> = { resources: { credits: 0, titanium: 0 }, quadrants: 50, buildings: zeros(BUILDING_IDS), ships: {}, research: zeros(RESEARCH_IDS), fleets: [], buildingLevels: {} };
    const parsed = parseReportText(reportText(createI18n('de'), intel, 'T3 Aufklärung bei Schattenbund erfolgreich'), view);
    expect(parsed).toMatchObject({ race: 'nyxari', targetId: 'empire-02', quadrants: 50, ships: {} });
  });

  for (const lang of LANGUAGES) {
    it(`${lang}: Basisbericht mit „nicht aufgeklärt“ markiert Schiffe und Forschung als unbekannt (Phase 105)`, () => {
      const i18n = createI18n(lang);
      const { m, fmt } = i18n;
      const t = m.reports;
      const text = [
        'T7',
        `${t.quadrants}\t${fmt(1_234)}`,
        `${t.buildings}\t${BUILDING_IDS.map((b) => m.common.countOf(fmt(b === 'spaceport' ? 40 : 0), m.buildings[b])).join(', ')}`,
        `${t.estimatedDefense}\t${t.estimateAtLeast(fmt(500))}`,
        `${t.shipsRow}\t${t.notRevealed}`,
        `${t.research}\t${t.notRevealed}`,
      ].join('\n');
      const parsed = parseReportText(text);
      expect(parsed).toMatchObject({ quadrants: 1_234, ships: {}, research: {}, unrevealed: { ships: true, research: true } });
      expect(parsed!.buildings.spaceport).toBe(40);
    });
  }

  it('nur die Forschung nicht aufgeklärt; die Zeile der geschätzten Verteidigung zählt nicht', () => {
    const { m } = createI18n('de');
    const text = [`${m.reports.estimatedDefense}\t${m.reports.estimateAtLeast('10')}`, `${m.reports.research}\t${m.reports.notRevealed}`].join('\n');
    expect(parseReportText(text)!.unrevealed).toEqual({ ships: false, research: true });
    expect(parseReportText(m.reports.estimateAtLeast('10'))).toBeNull();
  });

  it('Galaxie-Aufklärung: „Schiffe: nicht aufgeklärt …“', () => {
    const { m } = createI18n('en');
    expect(parseReportText(`${m.galaxy.shipsLabel} ${m.reports.notRevealed}`)!.unrevealed).toEqual({ ships: true, research: false });
  });

  it('Text ohne Berichtsfelder ergibt null', () => {
    expect(parseReportText('Hallo, wie geht es?')).toBeNull();
    expect(parseReportText('')).toBeNull();
  });
});
