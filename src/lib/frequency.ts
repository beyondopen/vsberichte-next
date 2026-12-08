/** Relative frequencies are shown as mentions per this many words. */
export const PER_WORDS = 100_000
export const PER_WORDS_LABEL = 'je 100.000 Wörter'

const format = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

/**
 * Formats a per-word frequency as mentions per PER_WORDS words, e.g. 0.0000123 → "1,23".
 * Positive values below the shown precision read "< 0,01", never "0".
 */
export function formatPerWords(frequency: number): string {
  const value = frequency * PER_WORDS
  if (value > 0 && value < 0.005) return `< ${format.format(0.01)}`
  return format.format(value)
}
