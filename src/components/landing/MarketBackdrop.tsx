// Decorative, fictional candles. No market or journal data.
const closes = [485,460,467,423,395,416,388,345,310,328,359,344,372,347,301,315,276,247,258,212,189,216,201,226,190,153,165,134,98,114,86];

const candles = closes.slice(1);
const average = candles.map((_, i) => {
  const recent = closes.slice(Math.max(0, i - 3), i + 2);
  return [12 + i * 24, recent.reduce((sum, y) => sum + y, 0) / recent.length];
});
const trend = average.slice(1).reduce((path, [x, y], i) => {
  const [prevX, prevY] = average[i];
  return path + ` Q${prevX} ${prevY} ${(prevX + x) / 2} ${(prevY + y) / 2}`;
}, `M${average[0].join(' ')}`);

export function MarketBackdrop() {
  return (
    <div className="tdp-backdrop" aria-hidden="true">
      <svg viewBox="0 0 720 620" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="market-fill" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".22" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
          <path id="market-line" d="M0 520 C110 518 140 331 216 373 S320 389 382 307 S468 215 533 247 S650 132 720 148" />
        </defs>
        <use href="#market-line" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M0 520 C110 518 140 331 216 373 S320 389 382 307 S468 215 533 247 S650 132 720 148 V620 H0Z" fill="url(#market-fill)" />
        <path d={trend} fill="none" stroke="var(--accent)" strokeWidth="2" opacity=".8" />
        {candles.map((close, i) => {
          const open = closes[i];
          const top = Math.min(open, close);
          const height = Math.abs(open - close);
          const volume = 12 + height * 1.35 + (i * 17) % 29;
          return (
            <g key={i} transform={`translate(${12+i*24} ${top})`} fill={close < open ? 'currentColor' : 'var(--loss)'}>
              <rect x="-1" y={-8-i%5*3} width="2" height={height+22+i%5*3} />
              <rect x="-6" width="12" height={height} rx="2" />
              <rect x="-7" y={610 - top - volume} width="14" height={volume} rx="2" opacity=".42" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
