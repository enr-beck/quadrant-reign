import { useEffect, useState } from 'react';
import { fetchSeasonsInfo, type SeasonsInfoOutcome } from './seasonsInfo';
import type { WorldEntry } from './worlds';

/** Laufende Season je Welt für die Weltauswahl: Ergebnis je Adresse, fehlend solange sie lädt. */
export function useWorldSeasons(worlds: readonly WorldEntry[]): Record<string, SeasonsInfoOutcome> {
  const [infos, setInfos] = useState<Record<string, SeasonsInfoOutcome>>({});
  const key = worlds.map((w) => w.url).join(' ');
  useEffect(() => {
    let active = true;
    setInfos({});
    for (const w of worlds) {
      void fetchSeasonsInfo(w.url).then((info) => {
        if (active) setInfos((all) => ({ ...all, [w.url]: info }));
      });
    }
    return () => {
      active = false;
    };
  }, [key]);
  return infos;
}
