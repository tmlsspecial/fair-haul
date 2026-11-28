import { describe, expect, it } from "vitest";
import { EXAMPLE_SETTLEMENT, exampleGrossCents, exampleNetCents, usdCents } from "./example-settlement";

describe("the example settlement on the homepage", () => {
  it("adds up: net pay is gross pay minus every deduction", () => {
    const earned = EXAMPLE_SETTLEMENT.earnings.reduce((t, l) => t + l.cents, 0);
    const taken = EXAMPLE_SETTLEMENT.deductions.reduce((t, l) => t + l.cents, 0);
    expect(exampleGrossCents).toBe(earned);
    expect(exampleNetCents).toBe(earned - taken);
  });
  it("shows the charges drivers recognize, and what is left after them", () => {
    const deductions = Object.fromEntries(EXAMPLE_SETTLEMENT.deductions.map((l) => [l.label, l.cents]));
    expect(deductions["Escrow"]).toBe(20_000);
    expect(deductions["Admin fee"]).toBe(7_500);
    expect(usdCents(exampleGrossCents)).toBe("$1,727.00");
    expect(usdCents(exampleNetCents)).toBe("$1,113.00");
  });
  it("writes a deduction with a real minus sign", () => {
    expect(usdCents(-20_000)).toBe("\u2212$200.00");
  });
});
