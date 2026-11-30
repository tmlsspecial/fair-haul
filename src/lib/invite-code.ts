/**
 * A founding driver's invite code: six characters on their personal link, or said out loud at a truck stop.
 * Pure functions with no other imports, so the browser's visit counter can use them without pulling in the rest
 * of the star program.
 */

/** Letters and digits that cannot be mistaken for each other when read off a phone or said over a CB. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE = /^[A-HJKMNP-Z2-9]{6}$/;

export function makeInviteCode(random: Uint8Array): string {
  return Array.from(random.slice(0, 6), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/** A code as a friend typed it or as it arrived in a link: "k7m-2xq" → "K7M2XQ". Null when it cannot be a code. */
export function cleanInviteCode(raw: string | null | undefined): string | null {
  const code = (raw ?? "").toUpperCase().replace(/[\s-]/g, "");
  return CODE.test(code) ? code : null;
}

/** The personal link. It uses the same ?ref= label the visit counter reads, so invited visits are counted too. */
export function inviteLink(origin: string, code: string): string {
  return `${origin}/?ref=invite.${code.toLowerCase()}`;
}

/** The invite code in the label a visit arrived with ("invite" + "k7m2xq"), if there is one. */
export function inviteFromVisit(source: string | null | undefined, campaign: string | null | undefined): string | null {
  return source === "invite" ? cleanInviteCode(campaign) : null;
}

/**
 * The text a driver sends with an invite. When the link earns the sender a star, the message says so: the person
 * reading it should know the sender gets something for it.
 */
export function inviteMessage(o: { link: string; carrier?: string | null; rewarded: boolean }): string {
  const why = o.carrier ? `I put my settlement on FAIR HAUL to see if ${o.carrier} pays fair.` : "I put my settlements on FAIR HAUL to see which carriers really pay.";
  const reward = o.rewarded ? " Heads up: I get a star toward free gear if you add a statement." : "";
  return `${why} It's free and your name is never shown.${reward} Takes 30 seconds: ${o.link}`;
}
