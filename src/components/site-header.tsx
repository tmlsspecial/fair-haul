import Link from "next/link";
import { getSession } from "@/lib/session";
import { Logo } from "./logo";
import { ArrowRightIcon, MenuIcon } from "./icons";

/**
 * Floating dark-glass navigation pill. On the homepage it overlays the dark hero (overlay),
 * so it blends in; on other pages a spacer keeps content clear of it.
 */
export async function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const session = await getSession();
  const signedIn = Boolean(session.driverId);
  const links = [
    { href: "/rankings", label: "Rankings" },
    { href: "/#map", label: "Pay map" },
    { href: "/#how", label: "How it works" },
    signedIn ? { href: "/me", label: "My pay" } : { href: "/signup", label: "Log in" },
  ];
  const cta = { href: signedIn ? "/upload" : "/signup", label: signedIn ? "Upload" : "Sign up free" };

  return (
    <>
      <header className="sticky top-0 z-40 h-0">
        <div className="mx-auto max-w-[1200px] px-3 pt-3 sm:px-6">
          <div className="flex h-[58px] items-center justify-between gap-3 rounded-[20px] border border-white/10 bg-night/90 pl-4 pr-2 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.7)] backdrop-blur-xl backdrop-saturate-150 sm:pl-5">
            <Link href="/" aria-label="FAIR HAUL home" className="no-underline">
              <Logo onDark size="sm" />
            </Link>

            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="rounded-full px-3.5 py-2 text-[15px] font-medium !text-white/70 no-underline transition-colors duration-150 hover:bg-white/[0.08] hover:!text-white"
                >
                  {l.label}
                </Link>
              ))}
              <Link href={cta.href} className="btn-primary group ml-1.5 !min-h-[42px] !rounded-[14px] !px-4 !text-[15px]">
                {cta.label}
                <ArrowRightIcon size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </nav>

            <div className="flex items-center gap-1.5 md:hidden">
              <Link href={cta.href} className="btn-primary !min-h-[42px] !rounded-[14px] !px-4 !text-[15px]">
                {cta.label}
              </Link>
              <details className="relative">
                <summary
                  className="flex h-[42px] w-[42px] list-none items-center justify-center rounded-[14px] text-white transition-colors hover:bg-white/[0.08] [&::-webkit-details-marker]:hidden"
                  aria-label="Menu"
                >
                  <MenuIcon size={20} />
                </summary>
                <nav
                  aria-label="Main"
                  className="absolute right-0 top-[52px] flex w-60 flex-col rounded-[18px] border border-white/10 bg-night p-2 shadow-[0_24px_48px_-20px_rgb(0_0_0/0.8)] backdrop-blur-xl"
                >
                  {links.map((l) => (
                    <Link key={l.href} href={l.href} className="rounded-xl px-3.5 py-3 text-[16px] font-medium !text-white/85 no-underline hover:bg-white/[0.08] hover:!text-white">
                      {l.label}
                    </Link>
                  ))}
                </nav>
              </details>
            </div>
          </div>
        </div>
      </header>
      {overlay ? null : <div aria-hidden="true" className="h-[82px]" />}
    </>
  );
}
