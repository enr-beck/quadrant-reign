import { useState, type ReactNode } from 'react';
import {
  ANNEX_BASE_COST,
  ANNEX_COST_PER_QUADRANT,
  ATTACK_COOLDOWN_TICKS,
  REVENGE_TICKS,
  BASE_SHIP_CAPACITY_PER_QUADRANT,
  BASE_SPY_ACTIONS_PER_TICK,
  CONQUEST_RATE,
  CONSTRUCTION_HALL_DISCOUNT_MAX,
  CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT,
  DOCK_SHIP_CAPACITY,
  FLEET_TRAVEL_TICKS,
  LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS,
  LATE_JOIN_PROTECTION_PER_TICK,
  LATE_JOIN_QUADRANT_SHARE,
  MARKET_BASE_PRICE,
  MARKET_FEE,
  MARKET_MAX_PRICE,
  MARKET_MIN_PRICE,
  MARKET_RECOVERY_PER_TICK,
  MIN_EMPIRE_QUADRANTS,
  MINE_TITANIUM_PER_TICK,
  MISSIONS,
  NEWBIE_PROTECTION_TICKS,
  RESEARCH_COST_GROWTH_PER_LEVEL,
  RESEARCH_TIERS,
  SCOUT_STATION_BONUS_MAX,
  SCOUT_STATION_BONUS_PER_PERCENT,
  SIZE_CORRIDOR_MAX,
  SIZE_CORRIDOR_MIN,
  SPACEPORT_CREDITS_PER_TICK,
  STARTING_CREDITS,
  STARTING_QUADRANTS,
  STARTING_TITANIUM,
  TUTORIAL_MISSION_COUNT,
} from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { HelpValues, Messages } from '../i18n/de';
import type { I18n } from '../i18n/i18n';
import { GAMEPLAY_HASH } from '../route';
import type { Navigate } from '../tabs';

type TopicId = keyof Messages['help']['topics'];

const TOPIC_IDS: readonly TopicId[] = [
  'basics',
  'quadrants',
  'buildings',
  'ships',
  'research',
  'espionage',
  'combat',
  'protection',
  'market',
  'quests',
  'online',
];

/** Alle Zahlen der Hilfe kommen aus den Konstanten – so bleibt sie beim Balancing aktuell. */
function helpValues({ fmt, fmtPct, fmtPrice }: I18n): HelpValues {
  return {
    startQuadrants: fmt(STARTING_QUADRANTS),
    startCredits: fmt(STARTING_CREDITS),
    startTitanium: fmt(STARTING_TITANIUM),
    spaceportCredits: fmt(SPACEPORT_CREDITS_PER_TICK),
    mineTitanium: fmt(MINE_TITANIUM_PER_TICK),
    dockCapacity: fmt(DOCK_SHIP_CAPACITY),
    capacityPerQuadrant: fmt(BASE_SHIP_CAPACITY_PER_QUADRANT),
    scoutPerPercent: fmtPct(SCOUT_STATION_BONUS_PER_PERCENT),
    scoutMax: fmtPct(SCOUT_STATION_BONUS_MAX),
    hallPerPercent: fmtPct(CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT),
    hallMax: fmtPct(CONSTRUCTION_HALL_DISCOUNT_MAX),
    annexBase: fmt(ANNEX_BASE_COST),
    annexPerQuadrant: fmt(ANNEX_COST_PER_QUADRANT),
    tier1Cost: fmt(RESEARCH_TIERS[1].baseCost),
    tier1Ticks: fmt(RESEARCH_TIERS[1].durationTicks),
    tier2Cost: fmt(RESEARCH_TIERS[2].baseCost),
    tier2Ticks: fmt(RESEARCH_TIERS[2].durationTicks),
    tier3Cost: fmt(RESEARCH_TIERS[3].baseCost),
    tier3Ticks: fmt(RESEARCH_TIERS[3].durationTicks),
    researchGrowth: fmtPct(RESEARCH_COST_GROWTH_PER_LEVEL),
    travelTicks: fmt(FLEET_TRAVEL_TICKS),
    conquestRate: fmtPct(CONQUEST_RATE),
    minQuadrants: fmt(MIN_EMPIRE_QUADRANTS),
    spyActions: fmt(BASE_SPY_ACTIONS_PER_TICK),
    newbieTicks: fmt(NEWBIE_PROTECTION_TICKS),
    corridorMin: fmtPct(SIZE_CORRIDOR_MIN),
    corridorMax: fmtPct(SIZE_CORRIDOR_MAX),
    cooldown: fmt(ATTACK_COOLDOWN_TICKS),
    revengeTicks: fmt(REVENGE_TICKS),
    lateShare: fmtPct(LATE_JOIN_QUADRANT_SHARE),
    lateProtectionShare: fmtPct(LATE_JOIN_PROTECTION_PER_TICK),
    lateMaxProtection: fmt(LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS),
    tutorialCount: fmt(TUTORIAL_MISSION_COUNT),
    missionCount: fmt(MISSIONS.length),
    marketBase: fmtPrice(MARKET_BASE_PRICE),
    marketFee: fmtPct(MARKET_FEE),
    marketMin: fmtPrice(MARKET_MIN_PRICE),
    marketMax: fmtPrice(MARKET_MAX_PRICE),
    marketRecovery: fmtPct(MARKET_RECOVERY_PER_TICK),
  };
}

/** Hebt alle Vorkommen des Suchbegriffs hervor (ohne Groß-/Kleinschreibung zu beachten). */
function highlight(text: string, query: string): ReactNode {
  if (!query) return text;
  const lower = text.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  for (let at = lower.indexOf(query, from); at >= 0; at = lower.indexOf(query, from)) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(<mark key={at}>{text.slice(at, at + query.length)}</mark>);
    from = at + query.length;
  }
  parts.push(text.slice(from));
  return parts;
}

export function Help(_props: { game: GameApi; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.help;
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const values = helpValues(i18n);
  const topics = TOPIC_IDS.map((id) => ({ id, title: t.topics[id].title, body: t.topics[id].body(values) }));
  const visible = q ? topics.filter((topic) => [topic.title, ...topic.body].some((s) => s.toLowerCase().includes(q))) : topics;

  return (
    <div className="grid help">
      <Panel title={m.app.tabs.help}>
        <p className="help-guide">
          {m.gameplay.helpIntro}{' '}
          <a className="button" href={GAMEPLAY_HASH}>
            {m.gameplay.helpLink}
          </a>
        </p>
        <div className="help-search">
          <input
            type="search"
            aria-label={t.searchLabel}
            placeholder={t.searchPlaceholder}
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
          />
        </div>
        {q && <p className="dim" role="status">{visible.length > 0 ? t.results(fmt(visible.length)) : t.noResults(query.trim())}</p>}
        {visible.length > 0 && (
          <nav aria-label={t.contents}>
            <ul className="help-contents">
              {visible.map((topic) => (
                <li key={topic.id}>
                  <a href={`#help-${topic.id}`}>{topic.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </Panel>
      {visible.map((topic) => (
        <section key={topic.id} id={`help-${topic.id}`} className="panel help-topic">
          <header className="panel-head">
            <h2>{highlight(topic.title, q)}</h2>
          </header>
          {topic.body.map((paragraph, i) => (
            <p key={i}>{highlight(paragraph, q)}</p>
          ))}
        </section>
      ))}
    </div>
  );
}
