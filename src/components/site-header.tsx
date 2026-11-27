import Link from "next/link";
import { getSession } from "@/lib/session";

export async function SiteHeader() {
  const session = await getSession();
  const signedIn = Boolean(session.driverId);
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="font-display text-2xl font-bold text-amber no-underline">
          Fair Haul
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-medium">
          <Link href="/rankings" className="text-soft no-underline hover:text-fg">
            Rankings
          </Link>
          <Link href="/#how" className="text-soft no-underline hover:text-fg">
            How it works
          </Link>
          {signedIn ? (
            <Link href="/me" className="text-soft no-underline hover:text-fg">
              My pay
            </Link>
          ) : (
            <Link href="/signup" className="text-soft no-underline hover:text-fg">
              Log in
            </Link>
          )}
          <Link href={signedIn ? "/upload" : "/signup"} className="btn-primary !min-h-11 !rounded-[10px] !px-4 !text-[15px]">
            Upload settlement
          </Link>
        </nav>
      </div>
    </header>
  );
}
