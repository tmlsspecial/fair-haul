export function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return NaN;
  if (sortedAsc.length === 1) return sortedAsc[0];
  const idx = (sortedAsc.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * (idx - lo);
}

export function median(values: number[]): number {
  return percentile([...values].sort((a, b) => a - b), 0.5);
}

export function sortAsc(values: number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

/** Round money to the nearest $5 for display, so exact figures can't identify one driver. */
export function roundMoney(cents: number, toDollars = 5): number {
  return Math.round(cents / 100 / toDollars) * toDollars;
}

export function formatUsd(dollars: number): string {
  return "$" + Math.round(dollars).toLocaleString("en-US");
}

/** "1 statement", "2 statements", "1,204 drivers". */
export function plural(n: number, word: string): string {
  return `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
}
