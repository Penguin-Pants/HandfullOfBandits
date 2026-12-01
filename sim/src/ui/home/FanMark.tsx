// Fan mark for the home screen (docs/prototype/13-design-decisions.md, DEC for the home theme).
// Own artwork in the COIN idea: a word over a red triangle and a green slanted shape. It is not
// the GMT logo. The diagonal stamp says so on every use.
export function FanMark({ size = 220 }: { readonly size?: number }) {
  return <svg className="fan-mark" width={size} height={Math.round(size * 0.77)} viewBox="0 0 300 230" role="img"
    aria-label="COIN-style mark. Unofficial prototype.">
    <text x="150" y="78" textAnchor="middle" fontSize="72" fontWeight="800" fontStyle="italic" fill="#fff7e6"
      textLength="236" lengthAdjust="spacingAndGlyphs" fontFamily="Arial, sans-serif">COIN</text>
    <polygon points="36,98 118,98 77,160" fill="#e0463f" />
    <polygon points="152,104 266,104 192,200 118,200" fill="#3a9a45" />
    <g transform="rotate(-24 150 150)">
      <rect x="40" y="136" width="220" height="34" fill="#0c1a1b" fillOpacity=".72" stroke="#e0463f" strokeWidth="3.5" rx="3" />
      <text x="150" y="160" textAnchor="middle" fontSize="19" fontWeight="800" fill="#ff6b61"
        textLength="196" lengthAdjust="spacingAndGlyphs" fontFamily="Arial, sans-serif">UNOFFICIAL PROTOTYPE</text>
    </g>
  </svg>;
}
