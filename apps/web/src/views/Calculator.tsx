import { useEffect, useState } from 'react';
import {
  emptyCombatProfile,
  getAttackArrivalTick,
  getDefensePower,
  getEmpireScore,
  getMinimumFleetForSureWin,
  getRaceShipTypes,
  getReturningShips,
  getShipCapacity,
  getSpyAgentTypes,
  getUsedCapacity,
  intelToProfile,
  parseIntel,
  simulateCombat,
  simulateSpyMission,
  sumShips,
  withExtraShips,
  type CombatProfile,
  type EmpireId,
  type IntelSnapshot,
  type RaceId,
  type ShipCounts,
} from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { attackSub, setAttackDraft, setSpyDraft, spySub } from '../game/attackDraft';
import { reconReports } from '../game/intel';
import { parseReportText, type ParsedReportText } from '../game/reportText';
import type { GameApi } from '../game/useGame';
import { findStashedReport } from '../game/reportStash';
import { useI18n } from '../i18n/I18nContext';
import { LANGUAGES, loadMessages } from '../i18n/i18n';
import type { Navigate } from '../tabs';
import { DefenseSummary, EnemyFields, type ReturningInfo } from './calculator/EnemyFields';
import { FleetPanel } from './calculator/FleetPanel';
import { ResultPanel } from './calculator/ResultPanel';
import { SourcePicker } from './calculator/SourcePicker';
import { SpiesPanel, SpyResultPanel } from './calculator/SpyPanels';
import { attackTypes, CALC_MODES, clampResearch, homeFleet, homeSpies, initialState, NOTHING_UNKNOWN, rememberState, type CalcState, type Message } from './calculator/state';

/** Eingaben, zwischen denen der Umschalter auf dem Smartphone wechselt (0.90.1); das Ergebnis bleibt immer sichtbar */
const CALC_SECTIONS = ['enemy', 'fleet'] as const;
type CalcSection = (typeof CALC_SECTIONS)[number];

export function Calculator({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.calculator;
  const [shownSection, setShownSection] = useState<CalcSection>('enemy');
  const { view } = game;
  const me = view.self;
  const reports = reconReports(view);

  const [state, setState] = useState<CalcState>(() => initialState(view));
  const [pasted, setPasted] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  /** Hinweis nach „Mindestflotte“, wenn die Schiffe daheim nicht reichen */
  const [minimumShort, setMinimumShort] = useState(false);
  useEffect(() => {
    rememberState(state);
  }, [state]);

  const { enemy, siege, fleet } = state;
  const update = (patch: Partial<CalcState>) => {
    if (patch.fleet) setMinimumShort(false);
    setState((s) => ({ ...s, ...patch }));
  };
  const setEnemy = (patch: Partial<CombatProfile>) =>
    setState((s) => ({
      ...s,
      enemy: { ...s.enemy, ...patch },
      sourceEventId: null,
      // Eigene Eingabe ersetzt das Unbekannte
      unknown: { ships: s.unknown.ships && !patch.ships, research: s.unknown.research && !patch.research },
    }));

  /** Bekanntes fremdes Imperium (sonst undefined) */
  const knownTarget = (id: EmpireId | undefined) => (id !== undefined && id !== view.playerId ? view.empires[id] : undefined);

  const applySnapshot = (snapshot: IntelSnapshot, eventId: number | null, lines: string[], reportTick: number | null) => {
    const target = knownTarget(snapshot.targetId);
    const unknown = { ships: !snapshot.ships, research: !snapshot.research };
    // Flotten unterwegs kennt nur ein vollständiger Bericht (Phase 128); ältere Berichte haben sie nicht
    const enemyFleets = snapshot.fleets ?? null;
    setState((s) => ({ ...s, enemy: clampResearch(intelToProfile(snapshot)), enemyResources: snapshot.resources, siege: target?.siege ?? 'white', sourceEventId: eventId, targetId: target?.id ?? null, unknown, enemyFleets, reportTick: reportTick ?? snapshot.tick ?? null }));
    // Nicht aufgeklärte Schiffe oder Forschung (Phase 63) stehen auf 0 und gelten als unbekannt (Phase 105)
    setMessage({ tone: 'good', lines: snapshot.ships && snapshot.research ? lines : [...lines, t.loadedPartial] });
  };

  const loadReport = (eventId: number) => {
    // Ältere Berichte aus dem Archiv übergibt „Berichte“ (Phase 66)
    const report = reports.find((r) => r.eventId === eventId) ?? findStashedReport(eventId);
    if (!report) return;
    const lines = [t.loaded(view.empires[report.targetId]?.name ?? t.unknownEmpire, fmt(report.tick))];
    // Geteilte Aufklärung (Phase 124): Quelle nennen
    if (report.sharedBy !== undefined) lines.push(m.reports.intel.source(view.empires[report.sharedBy]?.name ?? report.sharedBy, fmt(report.tick)));
    applySnapshot(report.snapshot, eventId, lines, report.tick);
  };

  // Aufruf über die Adresse (#calculator/<Bericht>): diesen Bericht übernehmen
  useEffect(() => {
    if (sub !== undefined && /^\d+$/.test(sub)) loadReport(Number(sub));
    // nur beim Wechsel des Unterziels
  }, [sub]);

  const applyPaste = () => {
    const code = parseIntel(pasted);
    if (code.ok) {
      const name = code.intel.targetId !== undefined ? view.empires[code.intel.targetId]?.name : undefined;
      const lines = [name !== undefined && code.intel.tick !== undefined ? t.loaded(name, fmt(code.intel.tick)) : t.loadedCode];
      if (code.unknown.length > 0) lines.push(t.pasteUnknown(code.unknown.join(', ')));
      applySnapshot(code.intel, null, lines, null);
      return;
    }
    if (code.reason !== 'NOT_FOUND') {
      setMessage({ tone: 'warn', lines: [code.reason === 'UNSUPPORTED_VERSION' ? t.pasteUnsupported : t.pasteInvalid] });
      return;
    }
    // Markierter Text kann in jeder Sprache sein: erst alle Sprachen laden (gelingt das nicht, gelten die geladenen)
    void Promise.allSettled(LANGUAGES.map(loadMessages)).then(() => applyParsed(parseReportText(pasted, view)));
  };

  const applyParsed = (parsed: ParsedReportText | null) => {
    if (!parsed) {
      setMessage({ tone: 'warn', lines: [t.pasteNotFound] });
      return;
    }
    const base = emptyCombatProfile(parsed.race ?? enemy.race);
    const next: CombatProfile = {
      race: base.race,
      quadrants: parsed.quadrants ?? enemy.quadrants,
      ships: parsed.ships,
      buildings: { ...base.buildings, ...parsed.buildings },
      research: { ...base.research, ...parsed.research },
    };
    const parts = [
      parsed.race !== undefined ? t.pasteParts.race : null,
      parsed.quadrants !== undefined ? t.pasteParts.quadrants : null,
      Object.keys(parsed.ships).length > 0 ? t.pasteParts.ships : null,
      Object.keys(parsed.buildings).length > 0 ? t.pasteParts.buildings : null,
      Object.keys(parsed.research).length > 0 ? t.pasteParts.research : null,
    ].filter((p): p is string => p !== null);
    const target = knownTarget(parsed.targetId);
    setState((s) => ({ ...s, enemy: clampResearch(next), enemyResources: parsed.resources ?? null, siege: target?.siege ?? s.siege, sourceEventId: null, targetId: target?.id ?? null, unknown: parsed.unrevealed, enemyFleets: null, reportTick: null }));
    const unrevealed = parsed.unrevealed.ships || parsed.unrevealed.research;
    setMessage({ tone: 'warn', lines: [t.pasteText(parts.join(', ')), ...(parsed.raceConflict ? [t.raceConflict] : []), ...(unrevealed ? [t.loadedPartial] : [])] });
  };

  /** Schiffe, die zur Rasse passen (die anderer Rassen fallen weg) */
  const shipsOfRace = (race: RaceId): ShipCounts => {
    const ships: ShipCounts = {};
    for (const id of getRaceShipTypes(race)) if ((enemy.ships[id] ?? 0) > 0) ships[id] = enemy.ships[id]!;
    return ships;
  };
  const changeRace = (race: RaceId) => {
    const target = knownTarget(state.targetId ?? undefined);
    setState((s) => ({
      ...s,
      enemy: { ...s.enemy, race, ships: shipsOfRace(race) },
      sourceEventId: null,
      enemyFleets: null,
      reportTick: null,
      // Ein Ziel anderer Rasse passt nicht mehr zur Eingabe
      targetId: target && target.race === race ? target.id : null,
    }));
  };
  const chooseTarget = (id: string) => {
    const target = knownTarget(id === '' ? undefined : id);
    if (!target) {
      update({ targetId: null });
      return;
    }
    setState((s) => ({ ...s, targetId: target.id, siege: target.siege, enemy: { ...s.enemy, race: target.race, ships: shipsOfRace(target.race) }, enemyFleets: null, reportTick: null }));
  };

  const toAttack = () => {
    if (state.targetId === null) return;
    setAttackDraft(state.targetId, fleetShips);
    navigate('galaxy', attackSub(state.targetId));
  };

  const ownTypes = attackTypes(me.race);
  const fleetShips: ShipCounts = {};
  for (const id of ownTypes) if ((fleet[id] ?? 0) > 0) fleetShips[id] = fleet[id]!;
  const hasFleet = Object.keys(fleetShips).length > 0;
  const overHome = ownTypes.some((id) => (fleet[id] ?? 0) > (me.ships[id] ?? 0));
  // Größenschutz nach Quadranten (Phase 116): die des Gegners aus der Galaxie, sonst aus den Eingaben. Punkte
  // (eigene und gegnerische aus der Galaxie oder geschätzt) braucht nur noch die Glutbomber-Untergrenze.
  const targetEmpire = state.targetId !== null ? view.empires[state.targetId] : undefined;
  const ownScore = view.empires[view.playerId]?.score ?? getEmpireScore(me);
  const enemyScore = targetEmpire?.score ?? getEmpireScore({ ...enemy, fleets: [] });
  const ownQuadrants = me.quadrants;
  const enemyQuadrants = targetEmpire?.quadrants ?? enemy.quadrants;
  // Heimkehrende Flotten des Gegners bis zur eigenen Ankunft (Phase 135)
  const arrivalTick = getAttackArrivalTick(me, fleetShips, view.tick);
  const returning = state.enemyFleets ? getReturningShips(enemy, state.enemyFleets, arrivalTick) : null;
  const defender = returning && state.withReturning ? withExtraShips(enemy, returning.ships) : enemy;
  const returningInfo: ReturningInfo =
    state.enemyFleets && returning
      ? {
          known: true,
          total: state.enemyFleets.length,
          fleets: returning.fleets,
          ships: sumShips(returning.ships, () => 1),
          later: returning.later,
          arrivalTick,
          extraDefense: getDefensePower(withExtraShips(enemy, returning.ships)) - getDefensePower(enemy),
          reportAge: state.reportTick !== null ? view.tick - state.reportTick : null,
          on: state.withReturning,
          onToggle: (on) => update({ withReturning: on }),
        }
      : { known: false };
  const sim = simulateCombat(me, defender, fleetShips, {
    siege,
    attackerQuadrants: ownQuadrants,
    defenderQuadrants: enemyQuadrants,
    attackerScore: ownScore,
    defenderScore: enemyScore,
    // Spezialschiffe nach dem Kampf (Phase 103): eigene freie Kapazität und die Vorräte aus dem Bericht
    attackerFreeCapacity: getShipCapacity(me) - getUsedCapacity(me),
    ...(state.enemyResources ? { defenderResources: state.enemyResources } : {}),
  });
  const chooseMinimum = () => {
    const minimum = getMinimumFleetForSureWin(me, defender, me.ships);
    update({ fleet: minimum.fleet });
    setMinimumShort(!minimum.sufficient);
  };

  // Spionagerechner (Phase 135)
  const agentTypes = getSpyAgentTypes(me.race);
  const sentSpies: ShipCounts = {};
  for (const id of agentTypes) if ((state.spies[id] ?? 0) > 0) sentSpies[id] = state.spies[id]!;
  const spySim = simulateSpyMission(me, enemy, sentSpies, state.mission, state.enemyResources ?? undefined);
  const spiesOverHome = agentTypes.some((id) => (state.spies[id] ?? 0) > (me.ships[id] ?? 0));
  const spyMode = state.mode === 'spy';
  const toSpy = () => {
    if (state.targetId === null) return;
    setSpyDraft(state.targetId, sentSpies, state.mission);
    navigate('galaxy', spySub(state.targetId));
  };

  const modeSwitch = (
    <div className="filters calc-mode" role="group" aria-label={t.modeLabel}>
      {CALC_MODES.map((mode) => (
        <button key={mode} type="button" className={mode === state.mode ? 'active' : undefined} aria-pressed={mode === state.mode} onClick={() => update({ mode })}>
          {t.modes[mode]}
        </button>
      ))}
    </div>
  );
  const enemyInputs = (
    <>
      <SourcePicker
        view={view}
        reports={reports}
        sourceEventId={state.sourceEventId}
        onLoadReport={loadReport}
        pasted={pasted}
        setPasted={setPasted}
        onApplyPaste={applyPaste}
        message={message}
      />
      <EnemyFields
        mode={state.mode}
        view={view}
        enemy={enemy}
        siege={siege}
        targetId={state.targetId}
        onChooseTarget={chooseTarget}
        onChangeRace={changeRace}
        onSiege={(s) => update({ siege: s })}
        setEnemy={setEnemy}
        unknown={state.unknown}
        onClear={() => setState((s) => ({ ...s, enemy: emptyCombatProfile(s.enemy.race), enemyResources: null, siege: 'white', sourceEventId: null, targetId: null, unknown: NOTHING_UNKNOWN, enemyFleets: null, reportTick: null }))}
      />
    </>
  );

  if (spyMode) {
    return (
      <div className="grid calculator">
        {modeSwitch}
        <div className="filters mobile-switch" role="group" aria-label={t.sectionLabel}>
          {CALC_SECTIONS.map((s) => (
            <button key={s} type="button" className={s === shownSection ? 'active' : undefined} aria-pressed={s === shownSection} onClick={() => setShownSection(s)}>
              {s === 'enemy' ? t.enemyTitle : t.spiesTitle}
            </button>
          ))}
        </div>
        <Panel title={t.enemyTitle} wide className={shownSection === 'enemy' ? undefined : 'mobile-hidden'}>
          {enemyInputs}
        </Panel>
        <SpiesPanel
          me={me}
          enemy={enemy}
          agentTypes={agentTypes}
          spies={state.spies}
          mission={state.mission}
          setSpies={(spies) => update({ spies })}
          setMission={(mission) => update({ mission })}
          onAllHome={() => update({ spies: homeSpies(view) })}
          className={shownSection === 'fleet' ? undefined : 'mobile-hidden'}
        />
        <SpyResultPanel
          sim={spySim}
          mission={state.mission}
          unknown={state.unknown.ships || state.unknown.research}
          resourcesKnown={state.enemyResources !== null}
          overHome={spiesOverHome}
          hasTarget={state.targetId !== null}
          onSpy={toSpy}
        />
      </div>
    );
  }

  return (
    <div className="grid calculator">
      {modeSwitch}
      <div className="filters mobile-switch" role="group" aria-label={t.sectionLabel}>
        {CALC_SECTIONS.map((s) => (
          <button key={s} type="button" className={s === shownSection ? 'active' : undefined} aria-pressed={s === shownSection} onClick={() => setShownSection(s)}>
            {s === 'enemy' ? t.enemyTitle : t.fleetTitle}
          </button>
        ))}
      </div>
      <Panel title={t.enemyTitle} wide className={shownSection === 'enemy' ? undefined : 'mobile-hidden'}>
        {enemyInputs}
        <DefenseSummary sim={sim} unknown={state.unknown.ships || state.unknown.research} scoreFromGalaxy={targetEmpire !== undefined} enemyScore={enemyScore} ownQuadrants={ownQuadrants} enemyQuadrants={enemyQuadrants} returning={returningInfo} />
      </Panel>
      <FleetPanel
        ownTypes={ownTypes}
        home={me.ships}
        fleet={fleet}
        sim={sim}
        minimumShort={minimumShort}
        overHome={overHome}
        setFleet={(f) => update({ fleet: f })}
        onMinimum={chooseMinimum}
        onAllHome={() => update({ fleet: homeFleet(view) })}
        className={shownSection === 'fleet' ? undefined : 'mobile-hidden'}
      />
      <ResultPanel sim={sim} hasFleet={hasFleet} ownQuadrants={ownQuadrants} enemyQuadrants={enemyQuadrants} hasTarget={state.targetId !== null} overHome={overHome} onAttack={toAttack} />
    </div>
  );
}
