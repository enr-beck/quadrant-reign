import { describe, expect, it } from 'vitest';
import { finishEstimate, sortWork, workDone, type WorkItem } from '../src/game/progress';

const item = (label: string, ticksLeft: number, totalTicks = 10): WorkItem => ({ key: label, label, ticksLeft, totalTicks });

describe('Laufende Aufträge', () => {
  it('sortiert nach Restdauer, bei Gleichstand nach Name', () => {
    const sorted = sortWork([item('B', 5), item('C', 2), item('A', 5)]);
    expect(sorted.map((i) => i.label)).toEqual(['C', 'A', 'B']);
  });

  it('lässt die Eingabe unverändert', () => {
    const items = [item('B', 5), item('A', 2)];
    sortWork(items);
    expect(items.map((i) => i.label)).toEqual(['B', 'A']);
  });

  it('Fortschritt bleibt zwischen 0 und Gesamtdauer', () => {
    expect(workDone(item('A', 4, 10))).toBe(6);
    expect(workDone(item('A', 10, 10))).toBe(0);
    expect(workDone(item('A', 12, 10))).toBe(0);
    expect(workDone(item('A', 0, 10))).toBe(10);
  });

  it('Fertigstellung online: nächster Tick plus weitere Tick-Abstände', () => {
    expect(finishEstimate(1, 1_000, 30_000)).toBe(1_000);
    expect(finishEstimate(3, 1_000, 30_000)).toBe(61_000);
  });

  it('ohne bekannten Tick keine Schätzung', () => {
    expect(finishEstimate(3, null, 30_000)).toBeNull();
    expect(finishEstimate(3, 1_000, 0)).toBeNull();
    expect(finishEstimate(0, 1_000, 30_000)).toBeNull();
  });
});
