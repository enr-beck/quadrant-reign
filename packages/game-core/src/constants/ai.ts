import { ALLIANCE_MAX_MEMBERS } from './limits';

// ---------------------------------------------------------------------------
// KI (Phase 2)
// ---------------------------------------------------------------------------

/**
 * Die KI annektiert, sobald weniger freie Quadranten übrig sind als dieser Anteil ihrer Quadranten
 * (sie wartet nicht, bis alles bebaut ist). Laufende Käufe zählen als frei; wegen der Wartezeit
 * (ANNEX_TICKS) kauft sie früher nach.
 */
export const AI_ANNEX_FREE_SHARE = 0.2;
/** Höchstens so viele neue Quadranten pro Zug, als Anteil der eigenen Quadranten. */
export const AI_ANNEX_MAX_GROWTH_PER_TURN = 0.1;
/**
 * Die KI annektiert nur, wenn Angriffs- und Verteidigungskraft ihrer Schiffe (inkl. im Bau) mindestens diesen
 * Anteil ihres Flottenziels (fleetPowerPerQuadrant × Quadranten) erreichen (Phase 72): Sie wächst nicht schneller,
 * als sie rüstet.
 */
export const AI_ANNEX_MIN_FLEET_SHARE = 0.5;
/**
 * Expansionsschub (Phase 82): Solange kein Imperium, das die KI angreifen darf, mehr Punkte je Quadrant hat als dieser
 * Faktor × ihre eigenen, wirken die Gegner schwach und die KI kauft schneller Quadranten (AI_RUSH_*-Werte statt
 * AI_ANNEX_*). Neue Quadranten senken ihre eigenen Punkte je Quadrant, sodass sich der Schub von selbst abschwächt.
 */
export const AI_RUSH_MAX_RIVAL_SCORE_RATIO = 1.25;
/** Im Expansionsschub: annektieren, sobald weniger als dieser Anteil der Quadranten frei ist (statt AI_ANNEX_FREE_SHARE). */
export const AI_RUSH_ANNEX_FREE_SHARE = 0.4;
/** Im Expansionsschub: Wachstumsdeckel pro Zug (statt AI_ANNEX_MAX_GROWTH_PER_TURN). */
export const AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN = 0.2;
/** Im Expansionsschub: nötiger Anteil des Flottenziels (statt AI_ANNEX_MIN_FLEET_SHARE). */
export const AI_RUSH_ANNEX_MIN_FLEET_SHARE = 0.25;
/**
 * KI im Anfängerschutz (Phase 143, aiProtectionPlan in ai.ts): keine Forschung, Raumhäfen auf jeden freien Quadranten,
 * ohne freien Platz Quadranten kaufen. Geplant wird die Flotte zum Schutzende: Angriffs- und Verteidigungskraft je
 * AI_PROTECTION_FLEET_SHARE des Flottenziels (so viel, wie aiAnnex danach zum Weiterwachsen braucht) mit den günstigsten
 * Schiffen je Kraft, dazu Spionageschiffe nach Profil. Ihre Kosten legt die KI bis zum Bestellzeitpunkt (Schutzende −
 * Schiffsbauzeit) zurück; Minen, Konstruktionshallen und Docks dafür baut sie so, dass sie bis dahin fertig sind.
 */
export const AI_PROTECTION_FLEET_SHARE = AI_ANNEX_MIN_FLEET_SHARE;
/** Im Schutz: höchstens so viele laufende Quadrantenkäufe, als Anteil der eigenen Quadranten. */
export const AI_PROTECTION_MAX_PENDING_SHARE = 1;
/** Konstruktionshallen für die Schutzflotte nur, wenn ihr Rabatt mindestens dieses Vielfache ihrer Baukosten spart. */
export const AI_PROTECTION_HALL_MIN_GAIN = 1;
/** Höchstens so viele Bauaufträge (je einer pro Gebäudetyp) pro Zug. */
export const AI_MAX_BUILD_ORDERS_PER_TURN = 5;
/**
 * Docks baut die KI erst, wenn weniger als dieser Anteil ihrer Schiffskapazität frei ist (Docks im Bau
 * zählen mit), und nur so viele, bis der Anteil wieder frei ist – höchstens bis zum Dock-Anteil im Mix.
 * Den ungenutzten Dock-Anteil verteilt sie auf die übrigen Einrichtungen.
 */
export const AI_DOCK_FREE_CAPACITY_SHARE = 0.2;

/**
 * Konstruktionshallen (Phase 62): Die KI baut sie bis zur Wirkungsgrenze, wenn eine Halle je Tick mindestens
 * so viel spart, wie ein Raumhafen auf demselben Quadranten einbringt (× diesem Faktor); sonst baut sie keine
 * weiteren. Gespart werden Schiffskosten: shipBudgetShare × (Credits + Titanium × Kurs) je Tick.
 */
export const AI_HALL_WORTH_FACTOR = 1;
/** KI-Handel: angestrebter Titanium-Vorrat je Quadrant. */
export const AI_TITANIUM_TARGET_PER_QUADRANT = 100;
/** Unter diesem Anteil des Ziels kauft die KI Titanium. */
export const AI_TITANIUM_BUY_BELOW = 0.5;
/**
 * Über diesem Vielfachen des Ziels bietet die KI Titanium an, bis zum zweiten Vielfachen hinunter.
 * Seit Phase 37 kaufen andere Imperien dieses Titanium (vorher das System); niedrigere Schwellen geben dem Markt Angebote.
 */
export const AI_TITANIUM_SELL_ABOVE = 2;
export const AI_TITANIUM_SELL_DOWN_TO = 1.5;
/** Anteil der verfügbaren Credits, den die KI höchstens für Titanium ausgibt. */
export const AI_MARKET_BUDGET_SHARE = 0.3;
/**
 * Die KI kauft höchstens bis zu diesem Vielfachen ihres Gleichgewichtspreises (getTitaniumBreakEvenPrice):
 * Noch teurer lohnt sich Kaufen nicht, weil eigene Minen günstiger fördern (Phase 41).
 */
export const AI_MARKET_MAX_BUY_FACTOR = 1.25;
/**
 * Verkaufsrabatt der KI auf den Durchschnittspreis (Phase 41): marketMargin des Profils plus dieser Anteil je
 * Vielfachem des Ziels über AI_TITANIUM_SELL_ABOVE, höchstens AI_SELL_MAX_DISCOUNT (Preisband gilt zusätzlich).
 */
export const AI_SELL_DISCOUNT_PER_SURPLUS = 0.15;
export const AI_SELL_MAX_DISCOUNT = 0.3;
/**
 * Die KI verkauft nie unter diesem Vielfachen ihres Gleichgewichtspreises. Ohne diese Grenze fällt der Preis in
 * reinen KI-Partien immer weiter, weil KIs mehr fördern als verbrauchen (Langzeitsimulation Phase 41).
 */
export const AI_MARKET_MIN_SELL_FACTOR = 0.5;
/** Schnäppchen: Verkaufsangebote bis zu diesem Vielfachen von min(Durchschnittspreis, Gleichgewichtspreis) kauft die KI auch ohne Mangel. */
export const AI_MARKET_BARGAIN_FACTOR = 0.8;
/**
 * Gebäude-Mix nach Preis (Phase 41): Der Minen-Anteil des Profils wird mit
 * 1 + SLOPE × (Durchschnittspreis / Gleichgewichtspreis − 1) multipliziert, begrenzt auf MIN … MAX;
 * der Raumhafen-Anteil gleicht aus (Summe beider bleibt). Mit SLOPE 2 baut die KI bei halbem
 * Gleichgewichtspreis keine neuen Minen mehr.
 */
export const AI_MIX_PRICE_SLOPE = 2;
export const AI_MIX_FACTOR_MIN = 0;
export const AI_MIX_FACTOR_MAX = 1.5;
/**
 * Minenanteil nach Bedarf (Phase 79): Die KI schätzt ihre geplanten Ausgaben (Schiffe bis zum Flottenziel, nächste
 * Forschung, Gebäude für freie und geplante Quadranten, Annexion) je Ressource und glättet sie über etwa
 * AI_DEMAND_SMOOTHING_TICKS Züge (gleitender Mittelwert). Der Minenanteil unter Minen und Raumhäfen folgt dem
 * Titanium-Anteil daran (Titanium zum eigenen Gleichgewichtspreis bewertet), danach wirkt der Preisfaktor
 * (aiMineFactor), begrenzt auf AI_MINE_SHARE_MIN … AI_MINE_SHARE_MAX.
 */
export const AI_DEMAND_SMOOTHING_TICKS = 50;
export const AI_MINE_SHARE_MIN = 0.1;
export const AI_MINE_SHARE_MAX = 0.6;

/**
 * Nexium (Phase 89): Die KI erforscht Nexium-Synthese bis zu dieser Stufe, bevor sie Forschung mit Nexium-Kosten
 * beginnt (withNexiumSupply). Sie hält AI_NEXIUM_TARGET_PER_QUADRANT Nexium je Quadrant (mindestens die Kosten der
 * nächsten Forschung); fehlt Nexium für die nächste Forschung, kauft sie zu (Markt, sonst System-Händler). Über
 * AI_NEXIUM_SELL_ABOVE × Ziel bietet sie den Überschuss bis zum Ziel zum Durchschnittspreis − marketMargin an.
 */
export const AI_NEXIUM_SYNTHESIS_LEVEL = 3;
export const AI_NEXIUM_TARGET_PER_QUADRANT = 2;
export const AI_NEXIUM_SELL_ABOVE = 2;
/**
 * Raffinerien nach Bedarf (Phase 114): Neue plant die KI erst, wenn der Nexium-Vorrat unter AI_REFINERY_BUILD_BELOW ×
 * Ziel fällt, und dann nur so viele, dass der Fehlbetrag in etwa AI_REFINERY_DEFICIT_TICKS Ticks gedeckt ist
 * (höchstens bis zum Mix-Anteil). Sonst verbrauchen sie dauerhaft Titanium, das reinen Titanium-Rassen für die Flotte fehlt.
 */
export const AI_REFINERY_BUILD_BELOW = 0.5;
export const AI_REFINERY_DEFICIT_TICKS = 100;
/**
 * Abriss bei Schieflage (Phase 79): Weicht der Minenanteil unter Minen und Raumhäfen (inkl. Bau) mehr als
 * AI_DEMOLISH_DEVIATION vom Ziel ab, und zwar AI_DEMOLISH_AFTER_TICKS Züge in Folge in dieselbe Richtung, reißt die KI
 * ohne freie Quadranten je Zug höchstens AI_DEMOLISH_MAX_SHARE_PER_TURN der beiden (mindestens 1) vom überzähligen Typ
 * ab, nur bis aufs Ziel und nur, wenn sie den Ersatz sofort bezahlen kann; der Ersatz geht im selben Zug in Bau.
 */
export const AI_DEMOLISH_DEVIATION = 0.2;
export const AI_DEMOLISH_AFTER_TICKS = 50;
export const AI_DEMOLISH_MAX_SHARE_PER_TURN = 0.02;
/**
 * Ausbaustufen der KI (Phase 146; Objekt, damit `simulate --set aiUpgrade.enabled=false` vergleichen kann):
 * - enabled: KI (und simulierte aktive Spieler) bauen aus und bauen Überzähliges ab
 * - minBuildings: einen Typ erst ab so vielen Einrichtungen ausbauen (sonst lohnt die Bauzeit kaum); Prozent-Einrichtungen
 *   vor Docks, sonst der Typ mit den meisten Einrichtungen. Die Kosten des nächsten Ausbaus kommen zum Nexium-Ziel dazu
 *   (Raffinerien arbeiten darauf hin); bezahlt wird nur aus dem Vorrat über der Rücklage für Forschung und Spezialschiffe.
 * - surplusTolerance, surplusMaxSharePerTurn: überzählige Prozent-Einrichtungen (nach der Verdichtung) mehr als
 *   surplusTolerance über der Wirkungsgrenze (getBuildingEffectCap) reißt die KI ohne freie Quadranten je Zug höchstens zu diesem Anteil (mindestens 1) bis
 *   aufs Ziel ab und baut im selben Zug Raumhäfen bzw. Minen (nach dem größeren Defizit), nur wenn der Ersatz bezahlbar ist.
 */
export const AI_UPGRADE = {
  enabled: true,
  minBuildings: 20,
  surplusTolerance: 0.05,
  surplusMaxSharePerTurn: 0.02,
};
/**
 * Schiffstausch (Phase 79): Ist weniger als AI_SWAP_FREE_CAPACITY_SHARE der Schiffskapazität frei (mindestens 1 Platz)
 * und liegt Angriff oder Verteidigung unter dem Flottenziel, entlässt die KI schwache Schiffe daheim, wenn das stärkste
 * bezahlbare Schiff im fehlenden Wert mindestens AI_SWAP_MIN_GAIN-mal so stark ist.
 */
export const AI_SWAP_FREE_CAPACITY_SHARE = 0.02;
export const AI_SWAP_MIN_GAIN = 2;
/**
 * Lagerziel nach Preis (Phase 41): AI_TITANIUM_TARGET_PER_QUADRANT wird mit
 * (Gleichgewichtspreis / Durchschnittspreis) ^ ELASTICITY multipliziert, begrenzt auf MIN … MAX.
 */
export const AI_TARGET_PRICE_ELASTICITY = 1;
export const AI_TARGET_FACTOR_MIN = 0.5;
export const AI_TARGET_FACTOR_MAX = 2;
/** Eigene Angebote, die älter sind, zieht die KI zurück und stellt sie bei Bedarf zum aktuellen Preis neu ein. */
export const AI_MARKET_ORDER_MAX_AGE_TICKS = 120;
/**
 * Überbotene Angebote (Phase 142): Liegen vor einem eigenen Angebot fremde Angebote derselben Seite mit besserem Preis,
 * zusammen mehr als aheadFactor × die eigene Restmenge, zieht die KI es zurück und stellt es einen
 * Cent vor das beste fremde Angebot (innerhalb ihrer Preisgrenzen). Frühestens nach minAgeTicks,
 * damit sich KIs nicht jeden Tick gegenseitig unterbieten. Als Objekt, damit `simulate --set aiRequote.<feld>=…` sie ändern kann.
 */
export const AI_MARKET_REQUOTE = { aheadFactor: 3, minAgeTicks: 40 };
/** Anteil der eigenen Spionageschiffe, die die KI auf eine Mission schickt. */
export const AI_SPY_SHARE_PER_MISSION = 0.5;
/**
 * Gezielte Spionage der KI (Phase 38, seit Phase 63 nur nach eigenen Berichten): Die gewürfelte Mission braucht ein
 * passendes Ziel; findet sie keines, klärt die KI stattdessen auf.
 * - Aufklärung: Ziele ohne brauchbaren Bericht (keiner, älter als AI_INTEL_MAX_AGE_TICKS oder ohne Schiffe) –
 *   das mit der kleinsten öffentlichen Punktzahl.
 * - Raub: Ziele mit mindestens AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT Vorrat je Quadrant laut Bericht (Credits +
 *   Titanium zum Grundkurs) – das reichste.
 * - Sabotage: Ziele, deren Kampfschiffe laut Bericht mehr Angriffskraft haben als die eigene Verteidigung – das stärkste.
 * Ein Ziel, das irgendeine KI in den letzten AI_SPY_TARGET_COOLDOWN_TICKS ausspioniert hat, lassen alle KI aus –
 * so bekommt kein Imperium Berichte im Minutentakt (Spieler sind davon nicht eingeschränkt).
 * Raubschwelle bis 0.63.5 2.000: Typisch sind 300–600 Vorrat je Quadrant, mit den Hallen aus Phase 64 erreichte kein Reich
 * mehr 2.000 (KI-Raub 0). Mit 1.000 (Simulation 20 KI, 5 Seeds, 600 Ticks): 87 Raubzüge über die ganze Partie verteilt,
 * 4–14 % der Reiche über der Schwelle (vorher 63, fast nur Tick 100–300).
 */
export const AI_SPY_THEFT_MIN_VALUE_PER_QUADRANT = 1_000;
export const AI_SPY_TARGET_COOLDOWN_TICKS = 24;
/** Ältester Aufklärungsbericht, nach dem die KI noch angreift, stiehlt oder sabotiert (Phase 63). */
export const AI_INTEL_MAX_AGE_TICKS = 60;
/**
 * Fehlen im Bericht die Schiffe (Basisstufe), schätzt die KI sie aus der öffentlichen Punktzahl (guessShipsFromScore).
 * Darin stecken auch Spionageschiffe und Flotten unterwegs; die KI rechnet deshalb nur diesen Anteil als Kampfschiffe daheim.
 */
export const AI_GUESS_HOME_COMBAT_SHARE = 0.4;
/**
 * Mindestverteidigung aus einem verlorenen Angriff (Phase 65): Der Kampfbericht zeigt nur die Stufe des
 * Kräfteverhältnisses; die KI leitet daraus die kleinste mögliche Verteidigung ab (eigene Angriffskraft ÷ obere
 * Stufengrenze ÷ größtmögliches Glück des Verteidigers) und nimmt sie bis AI_INTEL_MAX_AGE_TICKS als Untergrenze.
 */
export const AI_DEFENSE_FLOOR_MAX_AGE_TICKS = AI_INTEL_MAX_AGE_TICKS;
/**
 * Wiederaufbau-Plan nach einem Angriff (Phase 144): Die KI merkt sich den stärksten Angriff auf sich (Bericht des
 * Verteidigers, mit Glück) für memoryTicks und rüstet daheim auf margin × diese Angriffskraft auf – mit dem günstigsten
 * Verteidigungsschiff, allen verfügbaren Credits und zugekauftem Titanium; solange etwas fehlt, keine Annexion, keine
 * neue Forschung und kein eigener Angriff. Die zusätzliche Schiffsverteidigung ist auf maxTargetFactor × das normale
 * Flottenziel (fleetPowerPerQuadrant × Quadranten) gedeckelt, damit eine kleine KI nach einem übermächtigen Angriff nicht
 * ihre ganze Wirtschaft in Abwehr steckt. Rückwärts geplant wird nicht: Ein zweiter Angriff kann frühestens
 * ATTACK_COOLDOWN_TICKS (12) nach dem Kampf ankommen, Schiffe brauchen STANDARD_BUILD_TICKS (20) – die KI bestellt sofort.
 * onRepelled: auch abgewehrte Angriffe merken (sonst nur verlorene Verteidigungen, die über den öffentlichen Angriffs-Status
 * auch für andere sichtbar sind; gemessen: abgewehrte mitzunehmen senkt Wiederholungssiege kaum, kostet aber Verfall).
 * Andere KIs rechnen damit (aiSeenTarget): Bei einem Ziel mit verlorener Verteidigung in den letzten memoryTicks zählen
 * die Angriffsflotten aus dem Bericht daheim, und ohne Schiffe im Bericht schätzen sie die ganze Flotte daheim.
 * Als Objekt, damit `simulate --set aiRebuild.<feld>=…` sie ändern kann (enabled=false für den Vergleich ohne Plan).
 */
export const AI_REBUILD = { enabled: true, margin: 1.2, memoryTicks: 60, maxTargetFactor: 2, onRepelled: false };
/**
 * Aufklärung passend zum Angriff (Phase 144): Ist die eigene Angriffsflotte in höchstens leadTicks bereit (eine Flotte
 * frei unter maxAttackFleets) und hat kein Ziel dann noch einen frischen Bericht (AI_INTEL_MAX_AGE_TICKS), schickt die
 * KI ohne Würfel eine Aufklärung los – Ziele mit Racherecht zuerst. Der Würfel spyChancePerTick bleibt für alle übrigen
 * Missionen. Als Objekt für `simulate --set aiRecon.<feld>=…`.
 */
export const AI_RECON = { enabled: true, leadTicks: 4 };
/**
 * Enteilende Rivalen (Phase 149, aiRivals.ts): Ein nicht verbündetes Imperium gilt für eine KI als enteilt, wenn es
 * - mehr Punkte hat als sie, aber höchstens maxScoreRatio × so viele (noch einholbar),
 * - mindestens minQuadrantRatio × so viele Quadranten hat,
 * - bei den Quadranten mindestens minGapExcess-mal so weit vorn liegt wie bei den Punkten (Verhältnisse verglichen) und
 * - in den letzten growthTicks um mindestens den Faktor minGrowth gewachsen ist, und zwar schneller als die KI selbst.
 * Dann nutzt die KI beim Annektieren die Werte des Expansionsschubs (AI_RUSH_*), klärt enteilte Rivalen zuerst auf, wählt
 * sie bei Raub und Sabotage zuerst (Sabotage auch, wenn sie keine Gefahr sind) und greift sie gleich nach Zielen mit
 * Racherecht an, sofern sie attackMargin erreicht. Als Objekt für `simulate --set aiPursuit.<feld>=…`.
 */
export const AI_PURSUIT = {
  enabled: true,
  growthTicks: 48,
  minGrowth: 1.1,
  minQuadrantRatio: 1.25,
  minGapExcess: 1.1,
  maxScoreRatio: 2,
};
/** Wahrscheinlichkeitsgrenzen für die Missionswahl der KI: < recon → Aufklärung, < theft → Raub, sonst Sabotage. */
export const AI_SPY_MISSION_THRESHOLDS = { recon: 0.4, theft: 0.8 } as const;

// ---------------------------------------------------------------------------
// KI-Allianzen (Phase 127, Variante A: nur KI-Imperien unter sich; Messwerte in planning/phase-127-ai-alliances.md)
// ---------------------------------------------------------------------------

/** Die KI prüft ihre Diplomatie nur alle so viele Ticks (alle Bots im selben Tick, deterministisch). */
export const AI_DIPLOMACY_INTERVAL_TICKS = 12;
/** Frühester Tick für KI-Allianzen: erst wenn sich Größen unterscheiden lassen. */
export const AI_ALLIANCE_MIN_TICK = 48;
/** Balancing-Schutz: höchstens so viele Mitglieder je KI-Allianz (Menschen: ALLIANCE_MAX_MEMBERS). */
export const AI_ALLIANCE_MAX_MEMBERS = 3;
/**
 * Grenzen für die einstellbare Höchstgröße der KI-Allianzen (`GameState.rules.aiAllianceMaxMembers`, Servereinstellung
 * `aiAllianceMaxMembers`): mindestens 2, höchstens so groß wie eine Allianz von Menschen (ALLIANCE_MAX_MEMBERS).
 */
export const AI_ALLIANCE_MAX_MEMBERS_MIN = 2;
export const AI_ALLIANCE_MAX_MEMBERS_MAX = ALLIANCE_MAX_MEMBERS;
/**
 * Balancing-Schutz: höchstens dieser Anteil aller KI-Imperien (in Prozent) ist verbündet oder eingeladen. Einstellbar
 * über `GameState.rules.aiAllianceMaxShare` (Servereinstellung `aiAllianceMaxShare`) zwischen den Grenzen unten;
 * 0 = keine KI-Allianzen.
 */
export const AI_ALLIANCE_MAX_SHARE_PERCENT = 50;
export const AI_ALLIANCE_MAX_SHARE_PERCENT_MIN = 0;
export const AI_ALLIANCE_MAX_SHARE_PERCENT_MAX = 100;
/** Balancing-Schutz: die so vielen punktstärksten Imperien (Menschen mitgezählt) gründen keine KI-Allianz und treten keiner bei. */
export const AI_ALLIANCE_TOP_EXCLUDED = 3;
/** Partner nur bei ähnlicher Größe: größere ÷ kleinere Punktzahl höchstens so viel (wie ein enger Größenkorridor). */
export const AI_ALLIANCE_SIZE_RATIO = 1.5;
/**
 * Zerfall: Hat ein Mitglied mehr als so viel mal den Schnitt der übrigen, tritt es aus; hat es weniger als den Schnitt
 * geteilt durch diesen Wert, entfernt der Gründer es.
 */
export const AI_ALLIANCE_SPLIT_RATIO = 2;
/** Zerfall: Chance je Diplomatie-Prüfung, dass ein Mitglied ohne Grund austritt. */
export const AI_ALLIANCE_LEAVE_CHANCE = 0.01;
/** Versuche für einen freien Namen bzw. ein freies Kürzel, danach mit Zählung. */
export const AI_ALLIANCE_NAME_MAX_ATTEMPTS = 8;
/**
 * Namen der KI-Allianzen: Wortstamm + Endung + Bündniswort (Muster wie die KI-Imperiumsnamen, Phase 76; Kunstwörter,
 * deshalb ohne Übersetzung). Das Kürzel sind die ersten drei Buchstaben des Worts und der erste des Bündnisworts.
 */
export const AI_ALLIANCE_NAME_PARTS = {
  stems: ['Astr', 'Nebul', 'Stell', 'Orb', 'Lum', 'Vort', 'Cael', 'Sider', 'Ferr', 'Umbr', 'Ign', 'Cryst', 'Zephyr', 'Obsid', 'Quas', 'Helic'],
  endings: ['ar', 'um', 'is', 'ex', 'ion', 'ora', 'ia', 'ax'],
  pacts: ['Foedus', 'Concordia', 'Unio', 'Pactum', 'Societas', 'Liga', 'Tessera', 'Vinculum'],
} as const;
