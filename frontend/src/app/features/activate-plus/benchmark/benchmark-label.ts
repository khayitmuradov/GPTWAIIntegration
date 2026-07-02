/**
 * Presentation-ready benchmark label. Pure — no Angular, no side effects.
 *
 * Turns a raw benchmark column label (e.g. "2025 UK's Best Workplaces - EXAMPLE")
 * into a user-facing name (e.g. "2025 UK's Best Workplaces Benchmark") by
 * dropping the dev-facing "- EXAMPLE" suffix and ensuring it reads as a
 * benchmark. Shared by the insight cards, the preview card, and the brief so the
 * wording is consistent everywhere.
 */
export function formatBenchmarkLabel(label: string | null | undefined): string | null {
  if (!label) return null;
  const base = label.replace(/\s*-\s*example\s*$/i, '').trim() || label.trim();
  if (base === '') return null;
  return /benchmark/i.test(base) ? base : `${base} Benchmark`;
}
