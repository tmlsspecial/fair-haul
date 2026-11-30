import { describe, expect, it } from "vitest";
import {
  parseCarrierQuery,
  censusWhere,
  dropShortWords,
  hitFromCensus,
  sortHits,
  hitDetail,
  makeKeyedLimiter,
  type CarrierHit,
} from "./carrier-search";

describe("parseCarrierQuery", () => {
  it("reads a bare number as one that could be a USDOT number or a docket number", () => {
    for (const typed of ["3687357", " 3,687,357 ", "#3687357", "3687357."])
      expect(parseCarrierQuery(typed), typed).toEqual({ kind: "number", number: "3687357" });
    expect(parseCarrierQuery("0012345")).toEqual({ kind: "number", number: "12345" });
  });
  it("reads a USDOT or DOT prefix as a USDOT number", () => {
    for (const typed of ["USDOT 3687357", "usdot3687357", "US DOT #3687357", "DOT: 3687357", "U.S. DOT 3687357", "dot-3687357", "USDOT# 03687357"])
      expect(parseCarrierQuery(typed), typed).toEqual({ kind: "dot", number: "3687357" });
  });
  it("reads an MC, MX or FF prefix as a docket number", () => {
    for (const typed of ["MC 1285010", "mc1285010", "MC-1285010", "MC# 1285010", "MC 01285010", "mc: 1285010"])
      expect(parseCarrierQuery(typed), typed).toEqual({ kind: "docket", prefix: "MC", number: "1285010" });
    expect(parseCarrierQuery("MX 123456")).toEqual({ kind: "docket", prefix: "MX", number: "123456" });
    expect(parseCarrierQuery("ff-98765")).toEqual({ kind: "docket", prefix: "FF", number: "98765" });
  });
  it("reads anything else as a name: capitals, no company endings, no single letters", () => {
    expect(parseCarrierQuery("Pagnali Trans Inc.")).toEqual({ kind: "name", words: ["PAGNALI", "TRANS"] });
    expect(parseCarrierQuery("The Werner Enterprises, Inc")).toEqual({ kind: "name", words: ["WERNER", "ENTERPRISES"] });
    expect(parseCarrierQuery("knight-swift transportation")).toEqual({ kind: "name", words: ["KNIGHT", "SWIFT", "TRANSPORTATION"] });
    expect(parseCarrierQuery("J.B. Hunt")).toEqual({ kind: "name", words: ["HUNT"] });
    expect(parseCarrierQuery("JB Hunt")).toEqual({ kind: "name", words: ["JB", "HUNT"] });
    expect(parseCarrierQuery("J & J Trucking Co")).toEqual({ kind: "name", words: ["TRUCKING"] });
    expect(parseCarrierQuery("O'Reilly Transport LLC")).toEqual({ kind: "name", words: ["O'REILLY", "TRANSPORT"] });
    expect(parseCarrierQuery("A1 Transport")).toEqual({ kind: "name", words: ["A1", "TRANSPORT"] });
  });
  it("does not take a name that starts with MC or DOT for a number", () => {
    expect(parseCarrierQuery("MC Trucking")).toEqual({ kind: "name", words: ["MC", "TRUCKING"] });
    expect(parseCarrierQuery("Dot Foods")).toEqual({ kind: "name", words: ["DOT", "FOODS"] });
    expect(parseCarrierQuery("MC 5 Star Trucking")).toEqual({ kind: "name", words: ["MC", "STAR", "TRUCKING"] });
  });
  it("keeps at most five words", () => {
    expect(parseCarrierQuery("one two three four five six seven")).toEqual({ kind: "name", words: ["ONE", "TWO", "THREE", "FOUR", "FIVE"] });
  });
  it("drops the characters that mean something to the search itself", () => {
    expect(parseCarrierQuery("100% Trucking_Co")).toEqual({ kind: "name", words: ["100", "TRUCKING"] });
    expect(parseCarrierQuery("Smith\\ Trucking; --")).toEqual({ kind: "name", words: ["SMITH", "TRUCKING"] });
  });
  it("has nothing to search for when the text is empty, one letter, only company endings, or not a real number", () => {
    for (const typed of ["", "   ", "a", "inc", "LLC", "The Company", "&", "0", "000", "12345678901", "MC", "USDOT"])
      expect(parseCarrierQuery(typed), typed).toEqual({ kind: "none" });
  });
});

describe("censusWhere", () => {
  it("looks a USDOT number up directly", () => {
    expect(censusWhere({ kind: "dot", number: "3687357" })).toBe("dot_number=3687357");
  });
  it("checks all three docket slots, with the prefix, for an MC number", () => {
    expect(censusWhere({ kind: "docket", prefix: "MC", number: "1285010" })).toBe(
      "(docket1prefix='MC' AND docket1='1285010') OR (docket2prefix='MC' AND docket2='1285010') OR (docket3prefix='MC' AND docket3='1285010')",
    );
  });
  it("checks the USDOT number and every docket slot for a bare number", () => {
    expect(censusWhere({ kind: "number", number: "1285010" })).toBe(
      "dot_number=1285010 OR docket1='1285010' OR docket2='1285010' OR docket3='1285010'",
    );
  });
  it("needs every word in the legal name or the DBA name", () => {
    expect(censusWhere({ kind: "name", words: ["PAGNALI", "TRANS"] })).toBe(
      "(legal_name like '%PAGNALI%' OR dba_name like '%PAGNALI%') AND (legal_name like '%TRANS%' OR dba_name like '%TRANS%')",
    );
  });
  it("doubles an apostrophe so it stays inside the quoted text", () => {
    expect(censusWhere({ kind: "name", words: ["O'REILLY"] })).toBe("(legal_name like '%O''REILLY%' OR dba_name like '%O''REILLY%')");
  });
  it("has no search for an empty query", () => {
    expect(censusWhere({ kind: "none" })).toBeNull();
  });
  it("never lets typed text change the shape of the search", () => {
    const QUOTED = /'(?:[^']|'')*'/g;
    let checked = 0;
    for (const typed of ["x' OR '1'='1", "a%' --", "name_like", "'; drop table", "\\' OR 1=1", "MC 1 OR 1=1", "%%%", "smith') OR ('a'='a", "o''brien", "1285010 OR 1=1"]) {
      const where = censusWhere(parseCarrierQuery(typed));
      if (where === null) continue;
      checked++;
      // Every quoted piece holds only capitals, digits and doubled apostrophes, inside the % marks we add.
      for (const piece of where.match(QUOTED) ?? []) expect(piece, typed).toMatch(/^'%?(?:[A-Z0-9]|'')+%?'$/);
      // With the quoted pieces taken out, only our own fixed words are left: nothing typed sits outside the quotes.
      const ours = where.replace(QUOTED, "").replace(/legal_name|dba_name|dot_number|docket[123]prefix|docket[123]|like|OR|AND|[ ()=]|\d/g, "");
      expect(ours, typed).toBe("");
    }
    expect(checked).toBeGreaterThan(5);
  });
});

describe("dropShortWords", () => {
  it("drops one- and two-letter words, for names filed with spaces between initials", () => {
    // FMCSA lists "J B HUNT TRANSPORT INC" and "C R ENGLAND INC", so "JB" and "CR" match nothing.
    expect(dropShortWords({ kind: "name", words: ["JB", "HUNT"] })).toEqual({ kind: "name", words: ["HUNT"] });
    expect(dropShortWords({ kind: "name", words: ["CR", "ENGLAND"] })).toEqual({ kind: "name", words: ["ENGLAND"] });
  });
  it("has nothing to offer when no word is short, when nothing would be left, or for a number", () => {
    expect(dropShortWords({ kind: "name", words: ["PAGNALI", "TRANS"] })).toBeNull();
    expect(dropShortWords({ kind: "name", words: ["JB"] })).toBeNull();
    expect(dropShortWords({ kind: "number", number: "123" })).toBeNull();
  });
});

describe("hitFromCensus", () => {
  const row = {
    dot_number: "3687357",
    legal_name: "PAGNALI TRANS INC",
    phy_city: "ORLAND PARK",
    phy_state: "IL",
    status_code: "A",
    power_units: "33",
    docket1prefix: "MC",
    docket1: "1285010",
  };
  it("keeps what a driver needs to recognise the carrier", () => {
    expect(hitFromCensus(row)).toEqual({
      dot: "3687357",
      name: "PAGNALI TRANS INC",
      dba: null,
      city: "ORLAND PARK",
      state: "IL",
      active: true,
      trucks: 33,
      dockets: ["MC 1285010"],
    });
  });
  it("keeps a real DBA name and drops a filler one", () => {
    expect(hitFromCensus({ ...row, dba_name: "PAGNALI EXPRESS " })?.dba).toBe("PAGNALI EXPRESS");
    for (const filler of ["NONE", "NA", "N/A", "NO", "SAME", "OWNER", "-", "", "PAGNALI TRANS INC"])
      expect(hitFromCensus({ ...row, dba_name: filler })?.dba, filler).toBeNull();
  });
  it("reads the record status", () => {
    expect(hitFromCensus({ ...row, status_code: "I" })?.active).toBe(false);
    expect(hitFromCensus({ ...row, status_code: "P" })?.active).toBe(false);
    expect(hitFromCensus({ ...row, status_code: undefined })?.active).toBeNull();
  });
  it("lists every docket number that has a known prefix", () => {
    const hit = hitFromCensus({ ...row, docket2prefix: "FF", docket2: "45678", docket3prefix: "ZZ", docket3: "1", docket1: "0001285010" });
    expect(hit?.dockets).toEqual(["MC 1285010", "FF 45678"]);
    expect(hitFromCensus({ ...row, docket1prefix: undefined })?.dockets).toEqual([]);
  });
  it("takes a number for the USDOT and an empty truck count", () => {
    const hit = hitFromCensus({ ...row, dot_number: 53467, power_units: undefined });
    expect(hit?.dot).toBe("53467");
    expect(hit?.trucks).toBeNull();
  });
  it("skips a row with no name or no USDOT number", () => {
    expect(hitFromCensus({ ...row, legal_name: " " })).toBeNull();
    expect(hitFromCensus({ ...row, dot_number: undefined })).toBeNull();
  });
});

const hit = (over: Partial<CarrierHit>): CarrierHit => ({ dot: "1", name: "X", dba: null, city: null, state: null, active: true, trucks: null, dockets: [], ...over });

describe("sortHits", () => {
  it("puts active carriers first, then the biggest fleets, with an unknown fleet size last", () => {
    const sorted = sortHits([
      hit({ dot: "1", trucks: null }),
      hit({ dot: "2", trucks: 9863 }),
      hit({ dot: "3", trucks: 5000, active: false }),
      hit({ dot: "4", trucks: 12 }),
      hit({ dot: "5", trucks: 700, active: null }),
    ]);
    expect(sorted.map((h) => h.dot)).toEqual(["2", "4", "1", "5", "3"]);
  });
  it("keeps the order it was given between equals", () => {
    expect(sortHits([hit({ dot: "a", trucks: 3 }), hit({ dot: "b", trucks: 3 })]).map((h) => h.dot)).toEqual(["a", "b"]);
  });
});

describe("hitDetail", () => {
  it("gives the place, both numbers and the fleet size on one line", () => {
    expect(hitDetail(hit({ dot: "3687357", city: "ORLAND PARK", state: "IL", trucks: 33, dockets: ["MC 1285010"] }))).toBe(
      "Orland Park, IL · USDOT 3687357 · MC 1285010 · 33 trucks",
    );
  });
  it("leaves out what is not known", () => {
    expect(hitDetail(hit({ dot: "53467" }))).toBe("USDOT 53467");
    expect(hitDetail(hit({ dot: "53467", state: "NE", trucks: 0 }))).toBe("NE · USDOT 53467");
    expect(hitDetail(hit({ dot: "53467", city: "OMAHA", trucks: 1 }))).toBe("Omaha · USDOT 53467 · 1 truck");
  });
  it("writes city names the way people read them", () => {
    expect(hitDetail(hit({ dot: "9", city: "ST. LOUIS", state: "MO" }))).toBe("St. Louis, MO · USDOT 9");
    expect(hitDetail(hit({ dot: "9", city: "WINSTON-SALEM", state: "NC" }))).toBe("Winston-Salem, NC · USDOT 9");
    expect(hitDetail(hit({ dot: "9", city: "O'FALLON", state: "IL" }))).toBe("O'Fallon, IL · USDOT 9");
  });
  it("puts thousands separators in a big fleet and lists every docket", () => {
    expect(hitDetail(hit({ dot: "53467", trucks: 9863, dockets: ["MC 138328", "FF 2345"] }))).toBe("USDOT 53467 · MC 138328 · FF 2345 · 9,863 trucks");
  });
});

describe("makeKeyedLimiter", () => {
  it("allows each key its own number of tries in a window", () => {
    const allow = makeKeyedLimiter(2, 1000);
    expect([allow("a", 0), allow("a", 10), allow("a", 20)]).toEqual([true, true, false]);
    expect(allow("b", 30)).toBe(true);
  });
  it("opens again when the window has passed", () => {
    const allow = makeKeyedLimiter(1, 1000);
    expect(allow("a", 0)).toBe(true);
    expect(allow("a", 999)).toBe(false);
    expect(allow("a", 1000)).toBe(true);
  });
  it("forgets old keys instead of growing without limit", () => {
    const allow = makeKeyedLimiter(1, 1000, 3);
    for (const k of ["a", "b", "c"]) expect(allow(k, 0)).toBe(true);
    expect(allow("a", 1)).toBe(false);
    expect(allow("d", 2)).toBe(true); // a fourth key: the table is cleared first
    expect(allow("a", 3)).toBe(true); // so "a" starts over. Losing a few counts is fine; unbounded memory is not.
  });
});
