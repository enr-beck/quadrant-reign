import { useId, useState } from 'react';
import { RACE_IDS, type EmpireId, type RankingEntry } from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';
import { squarify } from './treemap';
import { useElementWidth } from './useElementWidth';

/** Darstellung – reine Layoutwerte, kein Balancing. */
const DEFAULT_WIDTH = 640;
const HEIGHT_RATIO = 0.42;
const MIN_HEIGHT = 200;
const MAX_HEIGHT = 320;
/** Halber Spalt zwischen den Kacheln (insgesamt 2 px) */
const GAP = 1;
const LABEL_MIN_W = 64;
const LABEL_MIN_H = 22;
const POINTS_MIN_H = 40;
/** Grobe Zeichenbreite der Kachelschrift, um Namen passend zu kürzen */
const CHAR_W = 7.2;
const TOOLTIP_W = 220;

interface Props {
  ranking: readonly RankingEntry[];
  playerId: EmpireId;
}

function fit(text: string, width: number): string {
  const max = Math.floor((width - 12) / CHAR_W);
  return text.length <= max ? text : `${text.slice(0, Math.max(1, max - 1))}…`;
}

/** Imperien als Cushion-Treemap: Fläche = Punkte, Farbe = Rasse; das eigene Imperium ist umrandet. */
export function EmpireTreemap({ ranking, playerId }: Props) {
  const { m, fmt, fmtShort, fmtPct } = useI18n();
  const t = m.ranking.treemap;
  const gradientId = useId();
  const [box, width] = useElementWidth<HTMLDivElement>(DEFAULT_WIDTH);
  const [hover, setHover] = useState<EmpireId | null>(null);

  const height = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, width * HEIGHT_RATIO)));
  const tiles = squarify(ranking, (r) => r.points, { x: 0, y: 0, w: width, h: height });
  const total = ranking.reduce((a, r) => a + Math.max(0, r.points), 0);
  const races = RACE_IDS.filter((race) => ranking.some((r) => r.empire.race === race));
  const own = ranking.find((r) => r.empire.id === playerId);
  const top = ranking[0];
  const hovered = tiles.find((tile) => tile.item.empire.id === hover);

  if (tiles.length === 0 || !top) return null;

  return (
    <figure className="empire-treemap">
      <div className="chart-box" ref={box}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={t.summary(
            fmt(tiles.length),
            top.empire.name,
            fmtPct(top.points / total),
            own ? fmtPct(Math.max(0, own.points) / total) : fmtPct(0),
          )}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <radialGradient id={gradientId} cx="0.42" cy="0.38" r="0.75">
              <stop offset="0" className="cushion-light" />
              <stop offset="0.45" className="cushion-clear" />
              <stop offset="1" className="cushion-shadow" />
            </radialGradient>
          </defs>
          {tiles.map(({ item, x, y, w, h }) => {
            const { empire: e, points, rank } = item;
            const isOwn = e.id === playerId;
            const iw = Math.max(0, w - 2 * GAP);
            const ih = Math.max(0, h - 2 * GAP);
            const select = () => setHover(e.id);
            return (
              <g
                key={e.id}
                className={`tile${isOwn ? ' own' : ''}${hover === e.id ? ' hovered' : ''}`}
                data-empire={e.id}
                onPointerEnter={select}
                onPointerDown={select}
              >
                <rect className={`fill race-fill race-${e.race}`} x={x + GAP} y={y + GAP} width={iw} height={ih} rx={3} />
                <rect className="cushion" x={x + GAP} y={y + GAP} width={iw} height={ih} rx={3} fill={`url(#${gradientId})`} />
                {isOwn && <rect className="own-ring" x={x + GAP + 1.5} y={y + GAP + 1.5} width={Math.max(0, iw - 3)} height={Math.max(0, ih - 3)} rx={2} />}
                {iw >= LABEL_MIN_W && ih >= LABEL_MIN_H && (
                  <text className="label" x={x + GAP + 6} y={y + GAP + 15}>
                    {fit(isOwn ? `${e.name} · ${m.ranking.you}` : e.name, iw)}
                  </text>
                )}
                {iw >= LABEL_MIN_W && ih >= POINTS_MIN_H && (
                  <text className="label points" x={x + GAP + 6} y={y + GAP + 31}>
                    {fit(t.rankPoints(fmt(rank), fmtShort(points)), iw)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {hovered && (
          <div
            className="chart-tooltip"
            role="status"
            style={{
              left: `${Math.max(0, Math.min(hovered.x + hovered.w / 2 - TOOLTIP_W / 2, width - TOOLTIP_W))}px`,
              top: `${Math.min(hovered.y + hovered.h / 2, height - 40)}px`,
            }}
          >
            <strong>
              {fmt(hovered.item.rank)}. {hovered.item.empire.name}
            </strong>
            <br />
            {m.races[hovered.item.empire.race].name} · {t.pointsShare(fmt(hovered.item.points), fmtPct(hovered.item.points / total))}
          </div>
        )}
      </div>
      <figcaption className="treemap-legend">
        <span className="dim small">{t.caption}</span>
        <ul aria-label={t.legend}>
          {races.map((race) => (
            <li key={race}>
              <span className={`swatch race-fill race-${race}`} aria-hidden="true" />
              {m.races[race].name}
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
