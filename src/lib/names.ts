/** Name helpers used to match the name on a settlement to the name read from the driver's CDL. */

const SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v"]);

export function nameTokens(raw: string): string[] {
  return raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents
    .toLowerCase()
    .replace(/[^a-z\s,'-]/g, " ")
    .replace(/[,'-]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !SUFFIXES.has(t));
}

/** Stable key for a person's name: sorted tokens, so "SMITH, JOHN A" and "John A Smith" match. */
export function nameKey(raw: string): string {
  return [...nameTokens(raw)].sort().join(" ");
}

/**
 * True when the settlement name plausibly belongs to the CDL holder.
 * Rules: last name must match, first name must match or be an initial,
 * middle names/initials may be missing on either side.
 */
export function namesMatch(cdlName: string, statementName: string): boolean {
  const a = nameTokens(cdlName);
  const b = nameTokens(statementName);
  if (a.length < 2 || b.length < 2) return false;

  // "Short" side = the one with fewer full-length (2+ letter) name parts.
  const full = (ts: string[]) => ts.filter((t) => t.length > 1);
  const [short, long] = full(a).length <= full(b).length ? [a, b] : [b, a];
  const shortFull = full(short);
  const longFull = new Set(full(long));
  const shared = shortFull.filter((t) => longFull.has(t));

  // Every full name part on the short side appears on the long side, and at least
  // first + last are shared. Middle names may be missing: "JOHN SMITH" = "SMITH, JOHN ROBERT".
  if (shared.length >= 2 && shared.length === shortFull.length) return true;

  // One shared full part plus a matching initial: "J SMITH" = "JOHN SMITH".
  if (shortFull.length === 1 && shared.length === 1) {
    const initials = short.filter((t) => t.length === 1);
    const others = [...longFull].filter((t) => t !== shared[0]);
    return initials.some((i) => others.some((t) => t.startsWith(i)));
  }
  return false;
}

/** Normalize a company name so "ABC Trucking, Inc." and "ABC TRUCKING INC" match. */
export function companyKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !["inc", "llc", "corp", "corporation", "co", "company", "ltd", "the"].includes(t))
    .join(" ");
}
