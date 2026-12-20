/** "439" and "4.1K" are drawn at full size. Anything longer shrinks to fit. */
const FULL_SIZE_CHARS = 4;

/**
 * How much to shrink a hero number so a long one still leaves room for the grade
 * stamp beside it: "12,345" is set at two thirds the size of "439".
 */
export function statScale(value: string): number {
  return Number(Math.min(1, FULL_SIZE_CHARS / Math.max(1, value.length)).toFixed(3));
}
