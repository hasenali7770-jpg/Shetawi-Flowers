/** "98" monogram (packages/brand/logo.svg): a plate on a bar + two stacked plates. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="text-ember">
      <circle cx="38" cy="44" r="18" fill="none" stroke="currentColor" strokeWidth="10" />
      <line x1="56" y1="44" x2="56" y2="94" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
      <circle cx="88" cy="37" r="13" fill="none" stroke="currentColor" strokeWidth="10" />
      <circle cx="88" cy="74" r="18" fill="none" stroke="currentColor" strokeWidth="10" />
    </svg>
  );
}
