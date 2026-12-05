import { describe, expect, it } from 'vitest';
import { REASONS } from '@quadrant-reign/game-core';
import { fmtSignedPct, raceBonusLines, REASON_TEXT, reasonText } from '../src/game/text';

describe('text', () => {
  it('jeder Ablehnungsgrund hat einen Text', () => {
    for (const r of Object.values(REASONS)) expect(REASON_TEXT[r]).toBeTruthy();
  });

  it('reasonText übersetzt und reicht unbekannte Codes durch', () => {
    expect(reasonText({ ok: false, reason: 'INSUFFICIENT_CREDITS' })).toBe('Nicht genug Credits');
    expect(reasonText({ ok: false, reason: 'NEU' })).toBe('NEU');
    expect(reasonText({ ok: true })).toBe('');
  });

  it('formatiert Prozent mit Vorzeichen', () => {
    expect(fmtSignedPct(0.4)).toBe('+40 %');
    expect(fmtSignedPct(-0.25)).toBe('−25 %');
  });

  it('listet nur vorhandene Rassenboni', () => {
    expect(raceBonusLines('elonid')).toEqual([
      '−20 % Spionageschiff-Kosten',
      '+25 % Spionageangriff',
      '+15 % Spionageabwehr',
      '−50 % Spionageverluste',
      '+1 Spionageaktion/Tick',
    ]);
  });
});
