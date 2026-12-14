/**
 * Einstellungen je Panel der Kommandozentrale (Phase 122): Zahnrad im Panel-Kopf, darunter ein kleines Feld mit den
 * Einstellungen aus `OVERVIEW_PANEL_OPTIONS` (game-core). Schalter, Auswahl und Mengen sind Knöpfe mit `aria-pressed`
 * (selbst gestaltet, ≥ 40 px auf dem Smartphone). „Uhrzeit“ gibt es nur online.
 */
import {
  getOverviewPanelOptions,
  isOverviewPanelCustomized,
  OVERVIEW_PANEL_OPTIONS,
  resetOverviewPanel,
  setOverviewPanelOption,
  type ConfigurableOverviewPanel,
  type OverviewLayout,
  type OverviewOptionSpec,
  type OverviewOptionValue,
} from '@quadrant-reign/game-core';
import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';

/** Wert, der nur online angeboten wird */
const ONLINE_ONLY = 'clock';

export function SettingsButton({ panel, open, onClick }: { panel: string; open: boolean; onClick: () => void }) {
  const { m } = useI18n();
  const label = m.overview.settings.open(panel);
  return (
    <button type="button" className={open ? 'icon panel-settings-button active' : 'icon panel-settings-button'} aria-label={label} title={label} aria-expanded={open} onClick={onClick}>
      ⚙
    </button>
  );
}

export function PanelSettings({
  id,
  layout,
  online,
  onChange,
  onClose,
}: {
  id: ConfigurableOverviewPanel;
  layout: OverviewLayout;
  online: boolean;
  onChange: (next: OverviewLayout) => void;
  onClose: () => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.overview.settings;
  const ref = useRef<HTMLDivElement>(null);
  const specs = OVERVIEW_PANEL_OPTIONS[id] as Readonly<Record<string, OverviewOptionSpec>>;
  const values = getOverviewPanelOptions(layout, id) as unknown as Record<string, OverviewOptionValue>;
  const optionLabels = t.options[id] as Record<string, string>;
  const valueLabels = t.values as Record<string, Record<string, string> | undefined>;
  const name = m.overview.layout.panels[id];

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: string, value: OverviewOptionValue) => onChange(setOverviewPanelOption(layout, id, key, value));
  const valueLabel = (key: string, v: string | number) => valueLabels[key]?.[String(v)] ?? (typeof v === 'number' ? fmt(v) : v);

  return (
    <div className="panel-settings" ref={ref} role="group" aria-label={t.open(name)} data-settings={id}>
      {Object.keys(specs).map((key) => {
        const spec = specs[key]!;
        const value = values[key]!;
        const label = optionLabels[key] ?? key;
        if (spec.kind === 'bool') {
          return (
            <div className="panel-setting" key={key}>
              <button type="button" className={value ? 'toggle active' : 'toggle'} aria-pressed={value === true} onClick={() => set(key, !value)}>
                <span className="toggle-mark" aria-hidden="true">{value ? '✓' : ''}</span>
                {label}
              </button>
            </div>
          );
        }
        const options = spec.kind === 'choice' && !online ? spec.values.filter((v) => v !== ONLINE_ONLY) : spec.values;
        const offlineHint = spec.kind === 'choice' && !online && spec.values.includes(ONLINE_ONLY);
        return (
          <div className="panel-setting" key={key} role="group" aria-label={label}>
            <span className="dim small">{label}</span>
            <span className="filters chips">
              {options.map((v) => {
                const active = spec.kind === 'set' ? (value as readonly string[]).includes(String(v)) : value === v;
                const toggle = () => {
                  if (spec.kind === 'choice') return set(key, v);
                  const list = value as readonly string[];
                  set(key, active ? list.filter((x) => x !== v) : spec.values.filter((x) => x === v || list.includes(x)));
                };
                return (
                  <button key={String(v)} type="button" className={active ? 'active' : undefined} aria-pressed={active} onClick={toggle}>
                    {valueLabel(key, v)}
                  </button>
                );
              })}
            </span>
            {offlineHint && <span className="dim small">{t.onlineOnly}</span>}
          </div>
        );
      })}
      <div className="panel-settings-actions">
        <button type="button" disabled={!isOverviewPanelCustomized(layout, id)} onClick={() => onChange(resetOverviewPanel(layout, id))}>
          {t.resetPanel}
        </button>
        <button type="button" className="primary" onClick={onClose}>
          {t.close}
        </button>
      </div>
    </div>
  );
}
