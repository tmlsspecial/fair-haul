/** Central place for feature switches, so dev fallbacks can never silently run in production. */

export const isProd = process.env.NODE_ENV === "production";

/** Dev mode shows phone codes on screen and uses sample AI output when keys are missing. */
export const devMode = process.env.FAIRHAUL_DEV_MODE === "1";

export const hasTwilio = Boolean(
  process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID,
);
export const hasAi = Boolean(process.env.ANTHROPIC_API_KEY);
export const hasFmcsa = Boolean(process.env.FMCSA_WEBKEY);

export function requireConfigured(name: string, ok: boolean) {
  if (!ok && !devMode) {
    throw new Error(`${name} is not configured. Set its environment variables, or FAIRHAUL_DEV_MODE=1 for local testing.`);
  }
}
