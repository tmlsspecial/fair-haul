import Link from "next/link";
import { getSession } from "@/lib/session";
import { Logo } from "./logo";
import { ArrowRightIcon, MenuIcon } from "./icons";

export async function SiteHeader() {
  const session = await getSession();
  const signedIn = Boolean(session.driverId);
  const links = [
    { href: "/rankings", label: "Rankings" },
    { href: "/#map", label: "Pay map" },
    { href: "/#how", label: "How it works" },
    signedIn ? { href: "/me", label: "My pay" } : { href: "/signup", label: "Log in" },
  ];
  const cta = { href: signedIn ? "/upload" : "/signup", label: signedIn ? "Upload settlement" : "Sign up free" };
  const linkCls = "rounded-full px-3.5 py-2 text-[14px] font-medium text-soft no-underline transition-colors hover:bg-card-2 hover:text-fg";

  return (
    <header className="header-scroll sticky top-0 z-30 border-b border-line/80 bg-white/75 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-[64px] max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-6">
        <Link href="/" aria-label="FAIR HAUL home" className="no-underline">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkCls}>
              {l.label}
            </Link>
          ))}
          <Link href={cta.href} className="btn-primary group ml-2 !min-h-10 !rounded-full !px-4 !text-[14px]">
            {cta.label}
            <ArrowRightIcon size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          <Link href={cta.href} className="btn-primary !min-h-10 !rounded-full !px-4 !text-[14px]">
            {cta.label}
          </Link>
          <details className="group relative">
            <summary className="flex h-10 w-10 list-none items-center justify-center rounded-full border border-line-2 bg-card text-fg [&::-webkit-details-marker]:hidden" aria-label="Menu">
              <MenuIcon size={18} />
            </summary>
            <nav aria-label="Main" className="card absolute right-0 top-12 flex w-56 flex-col p-2">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="rounded-xl px-3.5 py-3 text-[15px] font-medium text-fg no-underline hover:bg-card-2">
                  {l.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
