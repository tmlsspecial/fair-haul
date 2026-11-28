import Link from "next/link";
import { getSession } from "@/lib/session";
import { LogoMark } from "./logo";
import { MenuIcon } from "./icons";

/**
 * Header: three columns with the logo mark dead-center.
 * Why: a centered mark is calm and symmetric (reads "established", like a bank or a masthead),
 * and keeps the brand present without a wordmark competing with the nav.
 * Left = where to look (rankings, map, how it works). Right = what to do (log in, compare my pay).
 */
export async function SiteHeader(_props: { overlay?: boolean } = {}) {
  const session = await getSession();
  const signedIn = Boolean(session.driverId);
  const left = [
    { href: "/rankings", label: "Rankings" },
    { href: "/#map", label: "Pay map" },
    { href: "/#how", label: "How it works" },
  ];
  const account = signedIn ? { href: "/me", label: "My pay" } : { href: "/signup", label: "Log in" };
  const cta = signedIn ? { href: "/upload", label: "Upload settlement" } : { href: "/signup", label: "Compare my pay" };
  const link = "rounded-full px-3 py-2 text-[15px] font-medium !text-soft no-underline transition-colors duration-150 hover:bg-card-2 hover:!text-fg";

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-inv/80 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto grid h-[76px] max-w-[1280px] grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-6">
        <div className="flex items-center">
          <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
            {left.map((l) => (
              <Link key={l.href} href={l.href} className={link}>
                {l.label}
              </Link>
            ))}
          </nav>
          <details className="relative md:hidden">
            <summary
              className="-ml-2 flex h-11 w-11 list-none items-center justify-center rounded-xl text-fg hover:bg-card-2 [&::-webkit-details-marker]:hidden"
              aria-label="Menu"
            >
              <MenuIcon size={22} />
            </summary>
            <nav aria-label="Main" className="card absolute left-0 top-[52px] flex w-60 flex-col p-2">
              {[...left, account].map((l) => (
                <Link key={l.href} href={l.href} className="rounded-xl px-3.5 py-3 text-[16px] font-medium !text-fg no-underline hover:bg-card-2">
                  {l.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>

        <Link href="/" aria-label="FAIR HAUL home" className="flex items-center justify-center rounded-xl no-underline">
          <LogoMark size={42} />
        </Link>

        <div className="flex items-center justify-end gap-1.5">
          <Link href={account.href} className={`${link} hidden md:inline-flex`}>
            {account.label}
          </Link>
          <Link href={cta.href} className="btn-primary !min-h-[46px] !rounded-[10px] !px-[18px] !text-[15px]">
            <span className="sm:hidden">{signedIn ? "Upload" : "Compare pay"}</span>
            <span className="hidden sm:inline">{cta.label}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
