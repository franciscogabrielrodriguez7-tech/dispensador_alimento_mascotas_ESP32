export interface CoatSpotAccentProps {
  position?: 'top-right' | 'bottom-left';
}

/**
 * Purely decorative organic coat pattern inspired by pet fur markings.
 * Uses CSS custom properties (--spot-1, --spot-2, --spot-3, --spot-opacity)
 * so intensity stays balanced and never interferes with legibility.
 */
export function CoatSpotAccent({ position = 'top-right' }: CoatSpotAccentProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 160 130"
      className={`coat-spot-accent coat-spot-accent--${position}`}
    >
      <path
        d="M95 14C122 8 152 24 150 52C148 76 124 88 102 82C77 75 63 54 68 34C72 19 82 17 95 14Z"
        fill="var(--spot-1)"
      />
      <path
        d="M42 58C60 51 82 64 81 84C80 103 59 117 40 112C22 108 13 89 20 72C24 63 32 62 42 58Z"
        fill="var(--spot-2)"
      />
      <circle cx="122" cy="100" r="18" fill="var(--spot-3)" />
    </svg>
  );
}
