/**
 * The example settlement on the homepage. Illustrative numbers only, never FAIR HAUL data.
 * Gross and net are added up from the lines here, so the paper can't show a total that
 * doesn't match its own lines.
 */
export const EXAMPLE_SETTLEMENT = {
  earnings: [
    { label: "Line haul 2,600 mi × $0.62", cents: 161_200 },
    { label: "Detention", cents: 7_500 },
    { label: "Stop pay", cents: 4_000 },
  ],
  deductions: [
    { label: "Federal tax & FICA", cents: 27_700 },
    { label: "Health insurance", cents: 6_200 },
    { label: "Escrow", cents: 20_000 },
    { label: "Admin fee", cents: 7_500 },
  ],
} as const;

const total = (lines: readonly { cents: number }[]) => lines.reduce((sum, line) => sum + line.cents, 0);

export const exampleGrossCents = total(EXAMPLE_SETTLEMENT.earnings);
export const exampleNetCents = exampleGrossCents - total(EXAMPLE_SETTLEMENT.deductions);

/** Money as a statement prints it: "$1,612.00", and "−$200.00" for a deduction. */
export function usdCents(cents: number): string {
  const amount = (Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${cents < 0 ? "−" : ""}$${amount}`;
}
