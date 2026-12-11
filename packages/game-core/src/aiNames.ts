/**
 * Zufällige KI-Namen aus Präfix und Suffix der Rasse (Phase 76). Alle Ziehungen laufen über den Seeded-PRNG,
 * damit gleiche Seeds gleiche Namen ergeben; jede Partie hat einen anderen Seed und damit andere Namen.
 */
import { AI_NAME_EPITHET_CHANCE, AI_NAME_MAX_ATTEMPTS, AI_NAME_PARTS, RACE_IDS } from './constants';
import { createRng, nextFloat, nextInt, type RngState } from './rng';
import type { RaceId } from './types';

/** Salz, damit die Namensziehung nicht dieselbe Folge nutzt wie andere Ziehungen aus demselben Seed. */
const NAME_SEED_SALT = 0x5a17_c0de;
/** Abstand der Rassen beim Ableiten eines Generators aus einem Spielzustand. */
const RACE_SEED_STEP = 0x9e37_79b9;

function pick<T>(rng: RngState, items: readonly T[]): [T, RngState] {
  const [i, next] = nextInt(rng, 0, items.length - 1);
  return [items[i]!, next];
}

/** Ein zufälliger Name der Rasse, ohne Prüfung auf Belegung. */
export function randomAiEmpireName(rng: RngState, race: RaceId): [string, RngState] {
  const parts = AI_NAME_PARTS[race];
  let r = rng;
  let prefix: string;
  let suffix: string;
  [prefix, r] = pick(r, parts.prefixes);
  [suffix, r] = pick(r, parts.suffixes);
  const word = prefix + suffix;
  let roll: number;
  [roll, r] = nextFloat(r);
  if (roll >= AI_NAME_EPITHET_CHANCE) return [word, r];
  let epithet: string;
  [epithet, r] = pick(r, parts.epithets);
  return [epithet === word ? word : `${word} ${epithet}`, r];
}

/**
 * Ein freier Name der Rasse: bis zu AI_NAME_MAX_ATTEMPTS zufällige Versuche, danach der letzte Versuch mit Zählung
 * („Vyrnath 2“, „Vyrnath 3“ …).
 */
export function pickAiEmpireName(rng: RngState, race: RaceId, used: ReadonlySet<string>): [string, RngState] {
  let r = rng;
  let name = '';
  for (let i = 0; i < AI_NAME_MAX_ATTEMPTS; i++) {
    [name, r] = randomAiEmpireName(r, race);
    if (!used.has(name)) return [name, r];
  }
  for (let n = 2; ; n++) {
    const numbered = `${name} ${n}`;
    if (!used.has(numbered)) return [numbered, r];
  }
}

/** Namen für neue KI-Imperien beim Anlegen einer Partie, nacheinander aus dem Seed; `taken` sind schon vergebene Namen. */
export function aiEmpireNames(seed: number, races: readonly RaceId[], taken: Iterable<string> = []): string[] {
  const used = new Set(taken);
  let rng = createRng(seed ^ NAME_SEED_SALT);
  return races.map((race) => {
    let name: string;
    [name, rng] = pickAiEmpireName(rng, race, used);
    used.add(name);
    return name;
  });
}

/** Generator für einen Namen aus einem Spielzustand, ohne dessen PRNG zu verbrauchen. */
export function aiNameRngFrom(stateRng: RngState, race: RaceId): RngState {
  return createRng(stateRng ^ NAME_SEED_SALT ^ Math.imul(RACE_IDS.indexOf(race) + 1, RACE_SEED_STEP));
}
