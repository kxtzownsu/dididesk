type PixelGlyphProps = {
  rows: readonly string[];
  cell?: number;
  className?: string | undefined;
};

const OPACITY: Record<string, number> = { "#": 1, "+": 0.45 };

export function PixelGlyph({ rows, cell = 2, className }: PixelGlyphProps) {
  const width = rows[0]?.length ?? 0;
  const pixels = rows.flatMap((row, y) =>
    Array.from(row).flatMap((mark, x) => {
      const opacity = OPACITY[mark];
      return opacity === undefined ? [] : [{ key: `${x}-${y}`, x, y, opacity }];
    }),
  );
  return (
    <svg
      className={className}
      width={width * cell}
      height={rows.length * cell}
      viewBox={`0 0 ${width} ${rows.length}`}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {pixels.map(({ key, x, y, opacity }) => (
        <rect key={key} x={x} y={y} width="1" height="1" opacity={opacity} />
      ))}
    </svg>
  );
}
