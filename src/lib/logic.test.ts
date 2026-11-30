import { describe, expect, it } from "vitest";
import { namesMatch, companyKey } from "./names";
import { runStatementChecks, checkCdl, type StatementNumbers, type CheckContext, commercialClass, classLogNote, reviewDecision } from "./checks";
import { aggregateCarriers, rankCarriers, payTypeBands, peerComparison, paySnapshot, stateSummaries, windowStart, type StatementRow } from "./rankings";
import { plural } from "./stats";

describe("plural", () => {
  it("drops the s for exactly one, keeps it for zero and many", () => {
    expect(plural(1, "statement")).toBe("1 statement");
    expect(plural(0, "driver")).toBe("0 drivers");
    expect(plural(2, "driver")).toBe("2 drivers");
    expect(plural(1204, "verified statement")).toBe("1,204 verified statements");
  });
});

describe("namesMatch", () => {
  it("matches reordered names and missing middle names", () => {
    expect(namesMatch("John Robert Smith", "SMITH, JOHN")).toBe(true);
    expect(namesMatch("John Smith", "JOHN A SMITH")).toBe(true);
    expect(namesMatch("José García", "JOSE GARCIA")).toBe(true);
    expect(namesMatch("John Smith Jr", "John Smith")).toBe(true);
  });
  it("allows a first initial", () => {
    expect(namesMatch("John Smith", "J SMITH")).toBe(true);
  });
  it("rejects a different person", () => {
    expect(namesMatch("John Smith", "Jane Smith")).toBe(false);
    expect(namesMatch("John Smith", "John Jones")).toBe(false);
    expect(namesMatch("John Smith", "K SMITH")).toBe(false);
    expect(namesMatch("John Smith", "Smith")).toBe(false);
  });
});

describe("companyKey", () => {
  it("ignores punctuation and entity suffixes", () => {
    expect(companyKey("ABC Trucking, Inc.")).toBe(companyKey("ABC TRUCKING INC"));
  });
});

const base: StatementNumbers = {
  nameOnStatement: "SMITH, JOHN",
  payPeriodStart: "2026-11-16",
  payPeriodEnd: "2026-11-22",
  payType: "cpm",
  miles: 2412,
  ratePerMile: 0.7,
  grossCents: 168_840,
  deductionsCents: 0,
  netCents: 168_840,
  mileagePayCents: 168_840,
};
const ctx: CheckContext = {
  driverLegalName: "John Smith",
  carrierFound: true,
  carrierAuthorityActive: true,
  duplicateFile: false,
  sameWeekAlreadyUploaded: false,
  documentLooksEdited: false,
  driverEdited: false,
  today: new Date("2026-11-27T12:00:00Z"),
};

describe("runStatementChecks", () => {
  it("passes a clean statement", () => {
    expect(runStatementChecks(base, ctx)).toEqual({ rejectReason: null, flags: [] });
  });
  it("rejects duplicates outright", () => {
    expect(runStatementChecks(base, { ...ctx, duplicateFile: true }).rejectReason).toMatch(/already/);
  });
  it("flags bad math and wrong names", () => {
    const r = runStatementChecks({ ...base, nameOnStatement: "Jane Doe", netCents: 150_000 }, ctx);
    expect(r.flags).toContain("name_mismatch");
    expect(r.flags).toContain("math_net");
  });
  it("flags miles × rate mismatch", () => {
    expect(runStatementChecks({ ...base, mileagePayCents: 120_000 }, ctx).flags).toContain("math_miles");
  });
  it("flags old and future pay weeks", () => {
    expect(runStatementChecks({ ...base, payPeriodEnd: "2026-01-01" }, ctx).flags).toContain("too_old");
    expect(runStatementChecks({ ...base, payPeriodEnd: "2026-12-30" }, ctx).flags).toContain("future_date");
  });
});

describe("checkCdl", () => {
  const cdl = { isCdl: true, fullName: "John Smith", licenseClass: "A", expires: "2029-05-01", state: "IL", looksEdited: false, isScreenshot: false };
  it("accepts a valid class A", () => expect(checkCdl(cdl, new Date("2026-11-27"))).toEqual({ rejectReason: null, flags: [] }));
  it("accepts class B, rejects class C and expired", () => {
    expect(checkCdl({ ...cdl, licenseClass: "B" }, new Date("2026-11-27")).rejectReason).toBeNull();
    expect(checkCdl({ ...cdl, licenseClass: "C" }).rejectReason).toMatch(/Class A and Class B/);
    expect(checkCdl({ ...cdl, expires: "2020-01-01" }).rejectReason).toMatch(/expired/);
  });
  it("accepts a class printed together with other letters, as Kentucky and motorcycle states do", () => {
    // Kentucky prints "DA": operator class D plus commercial class A. Many states print "AM": class A plus motorcycle.
    for (const printed of ["DA", "DB", "AM", "BM", "Class A", "CDL-A"])
      expect(checkCdl({ ...cdl, licenseClass: printed }, new Date("2026-11-27")).rejectReason, printed).toBeNull();
  });
  it("accepts a card that lists every class the driver holds", () => {
    // Wisconsin prints the whole run: "ABCD" is a class A holder, "BCDM" a class B holder who also rides a motorcycle.
    for (const printed of ["ABCD", "ABCDM", "BCD", "BCDM"])
      expect(checkCdl({ ...cdl, licenseClass: printed }, new Date("2026-11-27")).rejectReason, printed).toBeNull();
  });
  it("does not take 'no class' for class A", () => {
    for (const printed of ["N/A", "NA", "n/a", "none", "unknown"])
      expect(checkCdl({ ...cdl, licenseClass: printed }, new Date("2026-11-27")).rejectReason, printed).not.toBeNull();
  });
  it("still turns away class C, however it is printed", () => {
    for (const printed of ["C", "DC", "CM", "CD"])
      expect(checkCdl({ ...cdl, licenseClass: printed }, new Date("2026-11-27")).rejectReason, printed).toBe(
        "FAIR HAUL is for Class A and Class B CDL holders right now.",
      );
  });
  it("says it could not read the class, instead of telling a driver what they hold, when no class A, B or C is found", () => {
    // The card may be an ordinary license, or a class A printed in a way we have not seen. We only know we did not find it.
    for (const printed of ["D", "DM", "Class D", "E", "", null, "N/A", "unknown", "A - Combination vehicle"])
      expect(checkCdl({ ...cdl, licenseClass: printed }, new Date("2026-11-27")).rejectReason, String(printed)).toBe(
        "We couldn't read a Class A or Class B on that license. If you hold one, try again with the whole card in the photo and no glare.",
      );
  });
});

describe("commercialClass", () => {
  it("finds the commercial class inside the class as a state prints it", () => {
    expect(commercialClass("A")).toBe("A");
    expect(commercialClass("b")).toBe("B");
    expect(commercialClass("DA")).toBe("A");
    expect(commercialClass("DB")).toBe("B");
    expect(commercialClass("DC")).toBe("C");
    expect(commercialClass("AM")).toBe("A");
    expect(commercialClass(" Class A ")).toBe("A");
    expect(commercialClass("CLASSB")).toBe("B");
    expect(commercialClass("CDL-A")).toBe("A");
    expect(commercialClass("Commercial B")).toBe("B");
  });
  it("reads a run of classes, and a class with words or a motorcycle class beside it", () => {
    expect(commercialClass("ABCD")).toBe("A");
    expect(commercialClass("ABCDM")).toBe("A");
    expect(commercialClass("BCDM")).toBe("B");
    expect(commercialClass("CD")).toBe("C");
    expect(commercialClass("A M1")).toBe("A");
    expect(commercialClass("D A")).toBe("A");
    expect(commercialClass("A and M")).toBe("A");
    expect(commercialClass("Class A CDL")).toBe("A");
    expect(commercialClass("Commercial Driver's License B")).toBe("B");
    expect(commercialClass("Chauffeur A")).toBe("A");
  });
  it("does not guess when the text is not a class", () => {
    // "N/A" must never be read as class A, and letters no US state uses for a class mean we do not know what it says.
    for (const printed of ["N/A", "NA", "n/a", "None", "unknown", "Non-CDL C", "Non-CDL A", "Not a CDL", "AZ", "Operator", "?", "12"])
      expect(commercialClass(printed), printed).toBeNull();
  });
  it("returns null when no commercial class is there", () => {
    expect(commercialClass("D")).toBeNull();
    expect(commercialClass("DM")).toBeNull();
    expect(commercialClass("Class D")).toBeNull();
    expect(commercialClass("Non-commercial A")).toBeNull();
    expect(commercialClass("")).toBeNull();
    expect(commercialClass(null)).toBeNull();
    expect(commercialClass("not readable")).toBeNull();
  });
});

describe("classLogNote", () => {
  it("keeps only a few letters, so a server log can never hold a number, a name or an address", () => {
    expect(classLogNote("DA")).toBe("DA");
    expect(classLogNote("A M1")).toBe("A M");
    expect(classLogNote("D 123-456-789")).toBe("D");
    expect(classLogNote("JOHN ROBERT SMITH 123 MAIN ST")).toBe("JOHN ROB");
    expect(classLogNote(null)).toBe("(blank)");
    expect(classLogNote("  ")).toBe("(blank)");
  });
});

function makeRows(carrierId: string, drivers: number, weeks: number, netDollars: number, payType = "cpm"): StatementRow[] {
  const rows: StatementRow[] = [];
  for (let d = 0; d < drivers; d++)
    for (let w = 0; w < weeks; w++)
      rows.push({ id: `${carrierId}-${d}-${w}`, carrierId, driverId: `${carrierId}-d${d}`, netCents: (netDollars + d * 10) * 100, payType, equipment: "dry_van", payPeriodEnd: "2026-11-22" });
  return rows;
}

describe("reviewDecision (what the owner clicked in the review queue)", () => {
  it("reads the two buttons", () => {
    expect(reviewDecision("approve")).toBe("approve");
    expect(reviewDecision("reject")).toBe("reject");
  });
  it("treats a missing or unknown value as no decision at all, never as a rejection", () => {
    // Nov 30, 2026: the browser dropped the clicked button's value, the server read "nothing" as "reject",
    // and every Approve click rejected the driver or the statement.
    for (const nothing of [null, undefined, "", "Approve", "approve ", "yes", 1, {}]) expect(reviewDecision(nothing)).toBeNull();
  });
});

describe("rankings", () => {
  it("requires 4 statements from 2 drivers", () => {
    const aggs = aggregateCarriers([...makeRows("two", 2, 2, 2000), ...makeRows("solo", 1, 12, 2600), ...makeRows("thin", 3, 1, 2500)], []);
    expect(aggs.get("two")!.eligible).toBe(true); // 2 drivers, 4 statements
    expect(aggs.get("solo")!.eligible).toBe(false); // one driver is never enough, however many weeks
    expect(aggs.get("thin")!.eligible).toBe(false); // 3 drivers, but only 3 statements
    expect(rankCarriers([...aggs.values()]).map((r) => r.carrierId)).toEqual(["two"]);
  });
  it("counts only the last 4 weeks", () => {
    expect(windowStart(new Date("2026-11-28T12:00:00Z"))).toBe("2026-10-31");
  });
  it("counts each driver once", () => {
    // One driver uploading 20 low weeks shouldn't drag the carrier down more than any other driver.
    const rows = [...makeRows("a", 4, 2, 2000), ...makeRows("a-spam", 1, 20, 500).map((r) => ({ ...r, carrierId: "a" }))];
    const agg = aggregateCarriers(rows, []).get("a")!;
    expect(agg.driverCount).toBe(5);
    expect(agg.medianTakeHomeCents).toBe(201_000);
  });
  it("ranks higher pay first and gives category ranks", () => {
    const aggs = aggregateCarriers([...makeRows("low", 4, 2, 1500), ...makeRows("high", 4, 2, 2200)], []);
    const ranked = rankCarriers([...aggs.values()], "take_home");
    expect(ranked[0].carrierId).toBe("high");
    expect(ranked[0].categoryRanks.take_home).toBe(1);
  });
  it("hides small pay type groups", () => {
    const bands = payTypeBands([...makeRows("a", 4, 2, 2000, "cpm"), ...makeRows("a", 2, 2, 2400, "percent")]);
    expect(bands.find((b) => b.payType === "cpm")!.shown).toBe(true);
    expect(bands.find((b) => b.payType === "percent")!.shown).toBe(false);
  });
  it("widens the peer group until it has enough drivers", () => {
    const rows = [...makeRows("il", 4, 1, 1800), ...makeRows("tx", 8, 1, 1900)].map((r) => ({ ...r, carrierState: r.carrierId.toUpperCase() }));
    const cmp = peerComparison(rows, { driverId: "me", equipment: "dry_van", payType: "cpm", state: "IL" });
    expect(cmp?.scope.state).toBe(null);
    expect(cmp?.n).toBe(12);
  });
});

describe("public stats", () => {
  it("publishes nothing under 10 drivers", () => {
    const snap = paySnapshot(makeRows("a", 9, 2, 2000));
    expect(snap.shown).toBe(false);
    expect(snap.medianCents).toBeNull();
    expect(snap.drivers).toBe(9);
  });
  it("publishes medians at 10+ drivers and hides small pay types", () => {
    const rows = [...makeRows("a", 8, 2, 2000, "cpm"), ...makeRows("b", 4, 2, 2400, "percent")].map((r) => ({ ...r, miles: 2500 }));
    const snap = paySnapshot(rows);
    expect(snap.shown).toBe(true);
    expect(snap.medianCents).not.toBeNull();
    expect(snap.centsPerMile).toBeGreaterThan(70);
    expect(snap.byPayType.find((t) => t.payType === "percent")!.medianCents).toBeNull();
  });
  it("summarizes each state with its own top carriers", () => {
    const rows = [...makeRows("il1", 6, 2, 2100), ...makeRows("il2", 5, 2, 1900), ...makeRows("tx1", 4, 2, 2500)].map((r) => ({
      ...r,
      carrierState: r.carrierId.startsWith("il") ? "IL" : "TX",
    }));
    const states = stateSummaries(rows, []);
    const il = states.find((s) => s.state === "IL")!;
    const tx = states.find((s) => s.state === "TX")!;
    expect(il.medianCents).not.toBeNull();
    expect(il.top.map((t) => t.carrierId)).toEqual(["il1", "il2"]);
    expect(tx.medianCents).toBeNull(); // only 4 drivers
    expect(tx.top.map((t) => t.carrierId)).toEqual(["tx1"]);
  });
});
