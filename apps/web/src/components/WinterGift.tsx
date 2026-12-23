/** Farbe 1–4 wie die Lichterkette */
export type Light = 1 | 2 | 3 | 4;

/** Paket mit Schleife: unter dem Weihnachtsbaum der Grußkarte und beim Abwurf vom Schlitten */
export function Gift({ x = 0, y = 0, width, height, light }: { x?: number; y?: number; width: number; height: number; light: Light }) {
  const mid = width / 2;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect className={`winter-light-${light}`} width={width} height={height} />
      <path className="winter-ribbon" d={`M${mid} 0V${height}M0 ${height * 0.4}H${width}M${mid} 0q-7-8-8-2t8 2q7-8 8-2t-8 2`} />
    </g>
  );
}
