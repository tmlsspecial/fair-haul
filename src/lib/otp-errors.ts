/**
 * What to tell a driver when a sign-in text could not be sent.
 * The texting service's error code says whose problem it is, and the driver should only be asked to
 * check their number when the number is actually the problem.
 */

/** The number itself: not valid, not a mobile, or a landline. */
const BAD_NUMBER = new Set([60200, 60033, 60205, 21211, 21614]);
/** Too many codes requested for one number, or too many requests at once. */
const TOO_MANY = new Set([60203, 60212, 20429]);

export function sendFailureMessage(code: unknown): string {
  if (typeof code === "number" && BAD_NUMBER.has(code)) return "We couldn't text that number. Check that it's a mobile number and try again.";
  if (typeof code === "number" && TOO_MANY.has(code)) return "Too many codes were sent to that number. Wait 10 minutes and try again.";
  // Everything else is ours to fix: the texting account is restricted (21608), its credentials are wrong (20003), or the service is down.
  return "We can't send texts right now. The problem is on our side, not your number. Please try again later.";
}
