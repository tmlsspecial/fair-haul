import { getIronSession, type SessionOptions } from "iron-session";
import { cookies, headers } from "next/headers";
import { createHash } from "node:crypto";

export type SessionData = {
  driverId?: string;
  pendingPhone?: string; // phone waiting for its code
  devCode?: string; // dev mode only: the code, shown on screen instead of texted
  pendingInvite?: string; // an invite code typed at sign-up, kept until the account is created
  admin?: boolean;
};

function options(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) throw new Error("SESSION_SECRET must be set to 32+ characters.");
  return {
    password,
    cookieName: "fh_session",
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 90, // 90 days: drivers shouldn't need to log in every week
    },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), options());
}

/** Salted hash of the requester's IP, for fraud pattern checks. The raw IP is never stored. */
export async function ipHash(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256")
    .update((process.env.SESSION_SECRET ?? "") + ":ip:" + ip)
    .digest("hex")
    .slice(0, 32);
}
