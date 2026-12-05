# Phase 8: Forschungsbaum

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Gruppe B aus dem Ideen-Backlog:
- Forschungsbaum mit Voraussetzungen
- Ebenen („Tiers“) mit unterschiedlichen Kosten und unterschiedlicher Dauer
- Eine Ansicht, die den Baum zeigt

Entscheidungen des Users:
- Neue Technologien kommen dazu.
- Kosten und Dauer richten sich nach der Ebene. Jede Stufe verteuert nur dieselbe Forschung. Jede Forschung hat eine Höchststufe.

Zusätzlich, auf Wunsch während der Phase: Rassennamen in Galaxie und Rangliste erscheinen in einer Fraktionsfarbe.

## Entscheidungen
- **Ebenen** (`RESEARCH_TIERS`):

  | Ebene | Grundkosten | Dauer je Stufe |
  |---|---|---|
  | 1 | 60.000 | 16 Ticks |
  | 2 | 150.000 | 24 Ticks |
  | 3 | 300.000 | 36 Ticks |

  Kosten der nächsten Stufe: Grundkosten × (1 + 0,25 × erreichte Stufe dieser Forschung). Vorher verteuerte jede Stufe alle Forschungen gleich, bei 150.000 Credits und 24 Ticks.
- **Baum** (`RESEARCH` in `constants.ts`; `tier`, `maxLevel`, `requires`):

  | Ebene | Forschung | Wirkung je Stufe | Höchststufe | Voraussetzung |
  |---|---|---|---|---|
  | 1 | Wirtschaftsentwicklung | +5 % Hafen-Einnahmen | 10 | – |
  | 1 | Tiefenbohrer | +5 % Minen-Einnahmen | 10 | – |
  | 1 | Waffentechnologie | +4 % Angriff | 10 | – |
  | 1 | Verteidigungsgürtel | +4 % Verteidigung | 10 | – |
  | 2 | Verstärkte Schilde | −4 % Kampfverluste | 8 | Verteidigungsgürtel 2 |
  | 2 | Modulare Werften | −1 Tick Schiffsbau | 5 | Tiefenbohrer 2 |
  | 2 | Erweiterte Planetenkapazität | +1 Kapazität/Quadrant | 8 | Tiefenbohrer 2 |
  | 2 | **Tarnfelder** (neu) | +5 % Spionageangriff | 8 | Waffentechnologie 2 |
  | 2 | **Abwehrnetz** (neu) | +5 % Spionageabwehr | 8 | Verteidigungsgürtel 2 |
  | 3 | **Hyperraumantrieb** (neu) | −1 Tick Flugzeit je Richtung (min. 1) | 2 | Modulare Werften 3 |
  | 3 | **Kolonialverwaltung** (neu) | −5 % Quadrantenkosten | 5 | Wirtschaftsentwicklung 3 |

- **Neue Wirkungen** wirken multiplikativ zu den Rassenboni, wie die bestehenden Forschungen:
  - Tarnfelder in `getSpyAttackPower`
  - Abwehrnetz in `getSpyDefensePower`
  - Kolonialverwaltung in `getAnnexCost`
  - Hyperraumantrieb in `getFleetTravelTicks`, verwendet beim Start und beim Rückflug einer Flotte
- **Regeln** in `research.ts` (`checkCanResearch`). Die Prüfreihenfolge ist: laufende Forschung → Höchststufe (`RESEARCH_MAX_LEVEL`) → Voraussetzung (`RESEARCH_LOCKED`) → Credits.
- **KI:**
  - `chooseResearch` wählt nur freigeschaltete Forschungen unterhalb der Höchststufe und gibt `null` zurück, wenn keine mehr geht.
  - Das Sparen auf Forschung richtet sich nach den Kosten der gewählten Forschung.
  - Alle Profile kennen alle 11 Forschungen; die Eloniden bevorzugen die Spionage-Technologien.
- **Spielstände:**
  - `STATE_VERSION` ist jetzt 3.
  - `migrateState` hebt Stände der Version 2 an, indem es die neuen Forschungen mit Stufe 0 ergänzt.
  - Browser (`loadSession`) und Server (`checkSnapshot`) nutzen die Migration, statt ältere Stände zu verwerfen.
  - Erreichte Stufen über einer neuen Höchststufe bleiben erhalten; es geht dann nur nicht weiter.
- **Ansicht:**
  - Ein Panel zeigt die laufende Forschung, darunter steht eine Tabelle je Ebene: Wirkung, Stufe „x / max“, Kosten (oder „Höchststufe“), Voraussetzung und „Erforschen“.
  - Fehlende Voraussetzungen sind rot, gesperrte Zeilen abgeblendet (`tr.locked`).
  - Die Tabellen sind auf dem Smartphone als Karten beschriftet (`data-label`).
- **Fraktionsfarben:**
  - Neue Theme-Variablen `race-terran`, `race-drakonid`, `race-elonid` und `race-collective` gibt es in allen vier Themes.
  - Die Farben: Terraner blau, Drakoniden orange-rot, Eloniden violett, Tech-Kollektiv gold.
  - Im hellen Theme sind die Töne dunkler. Das Kollektiv war zuerst grün, das ließ sich aber kaum vom grünen Status „angreifbar“ unterscheiden.
  - Galaxie (beide Tabellen) und Rangliste setzen den Rassennamen in `<span class="race-…">`, damit die Kartenbeschriftung auf dem Smartphone grau bleibt.

## Arbeitspakete
- [x] AP1 – Typen und Konstanten (`ResearchTier`, `ResearchRequirement`, `RESEARCH_TIERS`), `research.ts`, Validierung, neue Gründe
- [x] AP2 – Wirkungen der neuen Forschungen, Flugzeit je Imperium
- [x] AP3 – KI-Auswahl und Sparen; Profile um neue Forschungen ergänzt
- [x] AP4 – `migrateState` (Version 2 → 3), verwendet in Browser und Server
- [x] AP5 – Forschungsansicht je Ebene, Texte DE/EN
- [x] AP6 – Tests:
  - `research.test.ts`: Baum, Kosten, Dauer, Voraussetzungen, Höchststufe, Prüfreihenfolge, Wirkungen und Migration
  - KI-Tests für gesperrte und ausgereizte Forschungen
  - Persistenz- und Servertest für Spielstände der Version 2
  - Browser-Test für den Forschungsbaum; Browser-Tests suchen Forschungszeilen über die erste Zelle, weil andere Zeilen den Namen als Voraussetzung nennen
- [x] AP7 – Fraktionsfarben, mit einem Browser-Test: jede Rasse eine eigene Farbe, Drakoniden im Standard-Theme `#ff8f5a`

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP7 | ✅ 0 Fehler | ✅ core 223, server 47, web 77; Build ✅; E2E 28 bestanden, 8 übersprungen (Breiten der jeweils anderen Engine) |

## Offene Punkte
- Die Ansicht zeigt den Baum als Tabellen je Ebene, nicht als Grafik mit Linien. Eine grafische Darstellung wäre ein eigener Schritt.
- Die Balancing-Werte der neuen Forschungen sind erste Schätzungen.
