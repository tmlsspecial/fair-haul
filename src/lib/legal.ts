/**
 * One place for the facts the legal pages repeat. Change these here, not in the pages.
 * LEGAL_ENTITY is the company that runs the site. For now (owner's decision, Nov 29, 2026) that is the owner's
 * trucking company. A separate company (Fair Haul LLC) is planned: when it exists, put its exact registered name
 * here and the pages go back to the "same owner, separate company" wording on their own.
 * The two addresses below are mailboxes at Hostinger (hello@ for everything, disputes@ for carrier disputes).
 */
export const BRAND = "FAIR HAUL";
export const LEGAL_ENTITY: string = "PAGNALI TRANS INC";
export const CONTACT_EMAIL = "hello@fairhaul.net";
/** Privacy and delete-my-account requests go to the general inbox. Give them their own address here if that changes. */
export const PRIVACY_EMAIL = CONTACT_EMAIL;
export const DISPUTES_EMAIL = "disputes@fairhaul.net";
export const SITE_URL = "https://fairhaul.net";
export const GOVERNING_STATE = "Illinois";
export const VENUE_COUNTY = "Will County, Illinois";
export const LAST_UPDATED = "November 29, 2026";
/** The Privacy Policy changes on its own schedule (visit counting was added on this date). */
export const PRIVACY_UPDATED = "November 29, 2026";
/** Disclosed in the Terms and Privacy pages: the owner of FAIR HAUL also owns a trucking carrier. */
export const OWNER_CARRIER: string = "PAGNALI TRANS INC";
/**
 * True while the owner's carrier is itself the company that runs the site. The Terms, the Privacy Policy, one FAQ
 * answer and two short notes word themselves from this, so nothing on the site promises more than is true.
 */
export const RUN_BY_CARRIER = LEGAL_ENTITY === OWNER_CARRIER;
