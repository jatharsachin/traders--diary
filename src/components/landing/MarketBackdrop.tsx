// Decorative, fictional candles. No market or journal data.
const closes = [485,460,467,423,395,416,388,345,310,328,359,344,372,347,301,315,276,247,258,212,189,216,201,226,190,153,165,134,98,114,86];

const candles = closes.slice(1);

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
        <g transform="translate(486 432) rotate(-10 92 68)" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none">
          <path d="M0 14Q48 2 92 24Q136 2 184 14V130Q137 119 92 141Q47 119 0 130Z" fill="var(--bg)" />
          <path d="M8 5Q52 -5 92 17Q132 -5 176 5V119Q132 109 92 132Q52 109 8 119ZM92 17V132" fill="var(--bg)" />
          <path d="M139 2V42L148 34L157 42V2Z" fill="currentColor" stroke="none" />
          <path d="M23 30Q51 27 74 39M23 48Q51 45 74 57M23 66Q51 63 60 70M110 94L125 74L139 82L162 54M150 55L162 54L161 66" />
          <path d="M25 92L32 100L47 85" stroke="currentColor" />
        </g>
        {candles.map((close, i) => {
          const open = closes[i];
          const top = Math.min(open, close);
          const height = Math.abs(open - close);
          return (
            <g key={i} transform={`translate(${12+i*24} ${top})`} fill={close < open ? 'currentColor' : 'var(--loss)'}>
              <rect x="-1" y={-8-i%5*3} width="2" height={height+22+i%5*3} />
              <rect x="-6" width="12" height={height} rx="2" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
