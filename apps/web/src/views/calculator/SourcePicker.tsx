import type { PlayerView } from '@quadrant-reign/game-core';
import type { reconReports } from '../../game/intel';
import { useI18n } from '../../i18n/I18nContext';
import type { Message } from './state';

/** Gegner aus einem Aufklärungsbericht übernehmen oder einen Bericht bzw. Code einfügen. */
export function SourcePicker({
  view,
  reports,
  sourceEventId,
  onLoadReport,
  pasted,
  setPasted,
  onApplyPaste,
  message,
}: {
  view: PlayerView;
  reports: ReturnType<typeof reconReports>;
  sourceEventId: number | null;
  onLoadReport: (eventId: number) => void;
  pasted: string;
  setPasted: (text: string) => void;
  onApplyPaste: () => void;
  message: Message | null;
}) {
  const { m, fmt } = useI18n();
  const t = m.calculator;
  return (
    <div className="calc-source">
      <label>
        <span>{t.source}</span>
        <select
          value={sourceEventId ?? ''}
          disabled={reports.length === 0}
          onChange={(e) => e.target.value !== '' && onLoadReport(Number(e.target.value))}
        >
          <option value="">{reports.length === 0 ? t.noReports : t.sourcePick}</option>
          {reports.map((r) => (
            <option key={r.eventId} value={r.eventId}>
              {r.sharedBy !== undefined
                ? t.sourceOptionAlly(fmt(r.tick), view.empires[r.targetId]?.name ?? t.unknownEmpire, view.empires[r.sharedBy]?.name ?? r.sharedBy)
                : t.sourceOption(fmt(r.tick), view.empires[r.targetId]?.name ?? t.unknownEmpire)}
            </option>
          ))}
        </select>
      </label>
      <label className="calc-paste">
        <span>{t.paste}</span>
        <textarea rows={3} value={pasted} placeholder={t.pastePlaceholder} onChange={(e) => setPasted(e.target.value)} />
      </label>
      <button type="button" onClick={onApplyPaste} disabled={pasted.trim() === ''}>
        {t.pasteApply}
      </button>
      {message && (
        <div className={message.tone === 'good' ? 'calc-message good' : 'calc-message notice'} role="status">
          {message.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
    </div>
  );
}
