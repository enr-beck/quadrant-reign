import { useEffect, useState } from 'react';
import { fetchSeasonsInfo, type SeasonsInfoOutcome } from './seasonsInfo';
import { worldEntries, type WorldEntry } from './worlds';

/** Weltliste des Spielservers (Phase 152): `null` solange sie lädt; leer bei einem Server ohne Welten oder ohne Antwort. */
export function useWorlds(serverUrl: string | null): WorldEntry[] | null {
  const [worlds, setWorlds] = useState<WorldEntry[] | null>(null);
  useEffect(() => {
    if (serverUrl === null) {
      setWorlds([]);
      return;
    }
    let active = true;
    setWorlds(null);
    void fetchSeasonsInfo(serverUrl).then((info) => {
      if (active) setWorlds(info.ok ? worldEntries(serverUrl, info.worlds) : []);
    });
    return () => {
      active = false;
    };
  }, [serverUrl]);
  return worlds;
}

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
