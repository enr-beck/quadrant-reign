import type { ChatTab } from '../../game/chat';
import { useI18n } from '../../i18n/I18nContext';

/** Reiter für den allgemeinen Chat, Räume, Allianz und Direktgespräche; ungelesene Nachrichten als Zahl. */
export function ChatTabs({
  tabs,
  channel,
  unread,
  onSelect,
}: {
  tabs: readonly ChatTab[];
  channel: string;
  unread: Readonly<Record<string, number>>;
  onSelect: (channel: string) => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.chat;
  const tabLabel = (x: ChatTab) => {
    switch (x.kind) {
      case 'general':
        return t.general;
      case 'room':
        return t.roomTab(x.name);
      case 'alliance':
        return t.allianceTab(x.tag);
      case 'allianceReports':
        return t.allianceReportsTab(x.tag);
      case 'dm':
        return t.dmTab(x.name);
    }
  };
  return (
    <div className="chat-tabs" role="tablist" aria-label={t.channelsLabel}>
      {tabs.map((x) => {
        const count = x.channel === channel ? 0 : (unread[x.channel] ?? 0);
        return (
          <button
            key={x.channel}
            type="button"
            role="tab"
            aria-selected={x.channel === channel}
            className={x.channel === channel ? 'active' : undefined}
            title={count > 0 ? t.unreadIn(fmt(count)) : undefined}
            onClick={() => onSelect(x.channel)}
          >
            {tabLabel(x)}
            {count > 0 && (
              <span className="badge" aria-hidden="true">
                {fmt(count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
