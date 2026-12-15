import {
  EMBLEM_COLOR_COUNT,
  EMBLEM_PATTERN_COUNT,
  EMBLEM_SHAPE_COUNT,
  EMBLEM_SYMBOL_COUNT,
  emblemColorsClash,
  isSelectableEmblem,
  rollEmblem,
  type Emblem as EmblemData,
} from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';
import { Emblem, EMBLEM_PALETTE, EMBLEM_SWATCH_ORDER } from './Emblem';

/** Zufallswappen zum Würfeln im Startbildschirm (Zufall im Web ist erlaubt; gültig über rollEmblem aus dem Kern). */
export function randomEmblem(): EmblemData {
  return rollEmblem(Math.floor(Math.random() * 2 ** 32))[0];
}

/** Muster- und Symbolfarbe weiterschieben, bis sie sich deutlich von der Feldfarbe abheben (nach einem Farbwechsel; 0.99.0 auch kontrastarme Paare). */
function withDistinctColors(emblem: EmblemData): EmblemData {
  const [field, pattern, symbol] = emblem.colors;
  const shift = (c: number) => {
    let next = c;
    for (let i = 0; i < EMBLEM_COLOR_COUNT && emblemColorsClash(field, next); i++) next = (next + 1) % EMBLEM_COLOR_COUNT;
    return next;
  };
  return { ...emblem, colors: [field, shift(pattern), shift(symbol)] };
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Wappen gestalten (Phase 67): Vorschau, Würfeln, je Element Vorschaukacheln und je Farbe Farbfelder. */
export function EmblemEditor({ value, onChange }: { value: EmblemData; onChange: (emblem: EmblemData) => void }) {
  const t = useI18n().m.emblem;
  const set = (patch: Partial<EmblemData>) => onChange(withDistinctColors({ ...value, ...patch }));
  const setColor = (slot: 0 | 1 | 2, c: number) => {
    const colors: [number, number, number] = [...value.colors];
    colors[slot] = c;
    set({ colors });
  };

  // `preview` ändert nur das Kachelbild (bei Symbolen ohne Muster, damit das Symbol erkennbar bleibt).
  const tiles = (count: number, names: readonly string[], current: number, make: (i: number) => Partial<EmblemData>, preview: Partial<EmblemData> = {}) => (
    <div className="emblem-tiles">
      {range(count).map((i) => (
        <button
          key={i}
          type="button"
          className={i === current ? 'emblem-tile selected' : 'emblem-tile'}
          aria-pressed={i === current}
          aria-label={names[i]}
          title={names[i]}
          onClick={() => set(make(i))}
        >
          <Emblem emblem={withDistinctColors({ ...value, ...make(i), ...preview })} size={32} />
        </button>
      ))}
    </div>
  );

  const swatches = (slot: 0 | 1 | 2, label: string) => (
    <div className="emblem-row">
      <span className="dim">{label}</span>
      <div className="emblem-swatches">
        {EMBLEM_SWATCH_ORDER.map((c) => {
          const colors: [number, number, number] = [...value.colors];
          colors[slot] = c;
          // Muster/Symbol in Feldfarbe oder einer kontrastarmen Farbe wären kaum zu sehen: nicht wählbar
          // (die Feldfarbe selbst schiebt die anderen weiter).
          const allowed = slot === 0 || isSelectableEmblem({ ...value, colors });
          return (
            <button
              key={c}
              type="button"
              className={c === value.colors[slot] ? 'emblem-swatch selected' : 'emblem-swatch'}
              style={{ background: EMBLEM_PALETTE[c] }}
              aria-pressed={c === value.colors[slot]}
              aria-label={`${label}: ${t.colors[c]}`}
              title={t.colors[c]}
              disabled={!allowed}
              onClick={() => setColor(slot, c)}
            />
          );
        })}
      </div>
    </div>
  );

  return (
    <fieldset className="emblem-editor">
      <legend>{t.title}</legend>
      <div className="emblem-preview">
        <Emblem emblem={value} size={64} label={t.title} />
        <button type="button" onClick={() => onChange(randomEmblem())}>
          {t.random}
        </button>
      </div>
      <p className="dim">{t.hint}</p>
      <div className="emblem-row">
        <span className="dim">{t.shape}</span>
        {tiles(EMBLEM_SHAPE_COUNT, t.shapes, value.shape, (shape) => ({ shape }))}
      </div>
      <div className="emblem-row">
        <span className="dim">{t.pattern}</span>
        {tiles(EMBLEM_PATTERN_COUNT, t.patterns, value.pattern, (pattern) => ({ pattern }))}
      </div>
      <div className="emblem-row">
        <span className="dim">{t.symbol}</span>
        {tiles(EMBLEM_SYMBOL_COUNT, t.symbols, value.symbol, (symbol) => ({ symbol }), { pattern: 0 })}
      </div>
      {swatches(0, t.fieldColor)}
      {value.pattern > 0 && swatches(1, t.patternColor)}
      {swatches(2, t.symbolColor)}
    </fieldset>
  );
}
