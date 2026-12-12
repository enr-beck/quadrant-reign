import { useState } from 'react';
import {
  ALLIANCE_MAX_MEMBERS,
  ALLIANCE_NAME_MAX_LENGTH,
  ALLIANCE_NAME_MIN_LENGTH,
  ALLIANCE_TAG_MAX_LENGTH,
  ALLIANCE_TAG_MIN_LENGTH,
  allianceChannel,
  getViewEmpireIds,
  type Alliance as AllianceData,
  type EmpireId,
} from '@quadrant-reign/game-core';
import { Emblem } from '../components/Emblem';
import { ActionButton, ConfirmAction, Num, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/**
 * Allianz (Phase 91, nur online): ohne Allianz Einladungen annehmen und eine Allianz gründen; als Mitglied die
 * Mitglieder, Einladen und Entfernen (Gründer), Verlassen und der Weg in den Allianz-Chat. Darunter alle Allianzen.
 * Die Regeln prüft game-core (validateActionInView über game.check), hier wird nur angezeigt.
 */
export function Alliance({ game, navigate }: { game: GameApi; navigate: Navigate }) {
  const { m, fmt } = useI18n();
  const t = m.alliance;
  const { view } = game;
  const own = view.alliances.find((a) => a.members.includes(view.playerId));
  return (
    <div className="grid alliance">
      {own ? <OwnAlliance game={game} alliance={own} navigate={navigate} /> : <NoAlliance game={game} />}
      <Panel title={t.allTitle}>
        {view.alliances.length === 0 ? (
          <p className="dim">{t.noAlliances}</p>
        ) : (
          <table className="data alliance-list">
            <thead>
              <tr>
                <th>{t.tag}</th>
                <th>{t.name}</th>
                <th className="num">{t.members}</th>
                <th className="num">{t.score}</th>
              </tr>
            </thead>
            <tbody>
              {view.alliances.map((a) => (
                <tr key={a.id} className={a.id === own?.id ? 'highlight' : undefined}>
                  <td data-label={t.tag}>[{a.tag}]</td>
                  <td data-label={t.name}>{a.name}</td>
                  <td className="num" data-label={t.members}>{fmt(a.members.length)}</td>
                  <td className="num" data-label={t.score}>
                    <Num value={a.members.reduce((sum, id) => sum + (view.empires[id]?.score ?? 0), 0)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}

function NoAlliance({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.alliance;
  const { view } = game;
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const invitations = view.alliances.filter((a) => a.invites.includes(view.playerId));
  const founder = (a: AllianceData) => view.empires[a.founderId]?.name ?? a.founderId;
  return (
    <>
      {invitations.length > 0 && (
        <Panel title={t.invitationsTitle}>
          <ul className="alliance-invitations">
            {invitations.map((a) => (
              <li key={a.id}>
                <span>
                  <strong>{t.label(a.name, a.tag)}</strong>{' '}
                  <span className="dim">
                    · {t.founder}: {founder(a)} · {t.members}: {fmt(a.members.length)}
                  </span>
                </span>
                <span className="row">
                  <ActionButton game={game} action={{ type: 'ALLIANCE_ACCEPT', empireId: view.playerId, allianceId: a.id }} className="primary" showReason>
                    {t.accept}
                  </ActionButton>
                  <ActionButton game={game} action={{ type: 'ALLIANCE_DECLINE', empireId: view.playerId, allianceId: a.id }}>
                    {t.decline}
                  </ActionButton>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel title={t.foundTitle}>
        <p className="dim">{t.intro(fmt(ALLIANCE_MAX_MEMBERS))}</p>
        <form className="alliance-found" onSubmit={(ev) => ev.preventDefault()}>
          <label className="field">
            <span>{t.name}</span>
            <input
              value={name}
              maxLength={ALLIANCE_NAME_MAX_LENGTH * 2}
              placeholder={t.nameHint(fmt(ALLIANCE_NAME_MIN_LENGTH), fmt(ALLIANCE_NAME_MAX_LENGTH))}
              onChange={(ev) => setName(ev.target.value)}
            />
          </label>
          <label className="field">
            <span>{t.tag}</span>
            <input
              value={tag}
              maxLength={ALLIANCE_TAG_MAX_LENGTH * 2}
              autoCapitalize="characters"
              placeholder={t.tagHint(fmt(ALLIANCE_TAG_MIN_LENGTH), fmt(ALLIANCE_TAG_MAX_LENGTH))}
              onChange={(ev) => setTag(ev.target.value)}
            />
          </label>
          <ActionButton game={game} action={{ type: 'ALLIANCE_FOUND', empireId: view.playerId, name, tag }} className="primary" showReason={name !== '' || tag !== ''}>
            {t.found}
          </ActionButton>
        </form>
      </Panel>
    </>
  );
}

function OwnAlliance({ game, alliance, navigate }: { game: GameApi; alliance: AllianceData; navigate: Navigate }) {
  const { m, fmt } = useI18n();
  const t = m.alliance;
  const { view } = game;
  const isFounder = alliance.founderId === view.playerId;
  const [kicking, setKicking] = useState<EmpireId | null>(null);
  const [leaving, setLeaving] = useState(false);
  const nameOf = (id: EmpireId) => view.empires[id]?.name ?? id;
  return (
    <>
      <Panel title={t.label(alliance.name, alliance.tag)}>
        <p className="dim">{t.intro(fmt(ALLIANCE_MAX_MEMBERS))}</p>
        <h3>{t.membersTitle(fmt(alliance.members.length), fmt(ALLIANCE_MAX_MEMBERS))}</h3>
        <table className="data alliance-members">
          <thead>
            <tr>
              <th>{t.empire}</th>
              <th>{t.role}</th>
              <th className="num">{t.score}</th>
              {isFounder && <th>{t.actions}</th>}
            </tr>
          </thead>
          <tbody>
            {alliance.members.map((id) => {
              const e = view.empires[id];
              const isSelf = id === view.playerId;
              return (
                <tr key={id} className={isSelf ? 'highlight' : undefined}>
                  <td>
                    {e && <Emblem emblem={e.emblem} size={24} />} {nameOf(id)}
                    {isSelf && <span className="tag">{t.you}</span>}
                  </td>
                  <td data-label={t.role}>{id === alliance.founderId ? t.founder : t.member}</td>
                  <td className="num" data-label={t.score}>
                    <Num value={e?.score ?? 0} />
                  </td>
                  {isFounder && (
                    <td data-label={t.actions}>
                      {!isSelf &&
                        (kicking === id ? (
                          <ConfirmAction
                            inline
                            game={game}
                            action={{ type: 'ALLIANCE_KICK', empireId: view.playerId, targetId: id }}
                            message={t.kickConfirm(nameOf(id))}
                            confirmLabel={t.kickFinal}
                            cancelLabel={t.cancel}
                            onClose={() => setKicking(null)}
                          />
                        ) : (
                          <button type="button" className="danger" onClick={() => setKicking(id)}>
                            {t.kick}
                          </button>
                        ))}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="row alliance-actions">
          <button type="button" onClick={() => navigate('chat', allianceChannel(alliance.id))}>
            {t.toChat}
          </button>
          {!leaving && (
            <button type="button" className="danger" onClick={() => setLeaving(true)}>
              {t.leave}
            </button>
          )}
        </div>
        {leaving && (
          <ConfirmAction
            game={game}
            action={{ type: 'ALLIANCE_LEAVE', empireId: view.playerId }}
            message={alliance.members.length === 1 ? t.leaveConfirmLast : t.leaveConfirm}
            confirmLabel={t.leaveFinal}
            cancelLabel={t.cancel}
            onClose={() => setLeaving(false)}
          />
        )}
      </Panel>
      {isFounder ? <InvitePanel game={game} alliance={alliance} /> : <p className="dim small">{t.founderOnly}</p>}
    </>
  );
}

function InvitePanel({ game, alliance }: { game: GameApi; alliance: AllianceData }) {
  const { m } = useI18n();
  const t = m.alliance;
  const { view } = game;
  const candidates = getViewEmpireIds(view)
    .filter((id) => id !== view.playerId && !view.empires[id]!.isAI && view.empires[id]!.allianceId === undefined && !alliance.invites.includes(id))
    .sort((a, b) => view.empires[a]!.name.localeCompare(view.empires[b]!.name));
  const [picked, setPicked] = useState<EmpireId>('');
  const target = candidates.includes(picked) ? picked : (candidates[0] ?? '');
  return (
    <Panel title={t.inviteTitle}>
      {candidates.length === 0 ? (
        <p className="dim">{t.inviteNone}</p>
      ) : (
        <form className="alliance-invite" onSubmit={(ev) => ev.preventDefault()}>
          <label className="field">
            <span>{t.inviteTarget}</span>
            <select value={target} onChange={(ev) => setPicked(ev.target.value)}>
              {candidates.map((id) => (
                <option key={id} value={id}>
                  {view.empires[id]!.name}
                </option>
              ))}
            </select>
          </label>
          <ActionButton game={game} action={{ type: 'ALLIANCE_INVITE', empireId: view.playerId, targetId: target }} className="primary" showReason>
            {t.invite}
          </ActionButton>
        </form>
      )}
      {alliance.invites.length > 0 && (
        <>
          <h3>{t.openInvites}</h3>
          <ul className="alliance-open-invites">
            {alliance.invites.map((id) => (
              <li key={id}>
                <span>{view.empires[id]?.name ?? id}</span>
                <ActionButton game={game} action={{ type: 'ALLIANCE_CANCEL_INVITE', empireId: view.playerId, targetId: id }}>
                  {t.withdraw}
                </ActionButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
