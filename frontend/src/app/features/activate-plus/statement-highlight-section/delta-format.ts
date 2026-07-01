/**
 * Small pure formatter for a statement's client-vs-benchmark delta. No Angular,
 * no business logic — presentation only. Shared by the highlight components so
 * the "+Npp" / tone logic isn't duplicated in templates.
 */
export type DeltaTone = 'positive' | 'negative' | 'neutral';

/** Colour tone for a delta value. */
export function deltaTone(delta: number): DeltaTone {
  if (delta > 0) return 'positive';
  if (delta < 0) return 'negative';
  return 'neutral';
}

/** Compact signed label, e.g. "+14pp", "-12pp", "0pp". */
export function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta}pp`;
  if (delta < 0) return `${delta}pp`;
  return '0pp';
}
