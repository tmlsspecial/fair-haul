import { SiteFooter } from "./site";
import { SiteHeader } from "./site-header";

/** Simple text page. Legal pages are placeholders until a lawyer writes the final versions. */
export function DocPage({ title, children, draft = false }: { title: string; children: React.ReactNode; draft?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="bg-dots absolute inset-x-0 top-0 -z-10 h-[360px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div aria-hidden="true" className="absolute -top-40 left-1/2 -z-10 h-80 w-[640px] -translate-x-1/2 rounded-full bg-mist/40 blur-3xl" />
        <div className="mx-auto flex max-w-[760px] flex-col gap-6 px-6 pb-24 pt-16">
          <span className="eyebrow">FAIR HAUL</span>
          <h1 className="font-display text-[clamp(44px,7vw,64px)] font-extrabold leading-[0.98] tracking-[-0.005em] text-brand">{title}</h1>
          {draft ? (
            <div className="rounded-2xl border border-action/25 bg-action-soft px-4 py-3 text-sm text-fg">
              Draft. This page will be replaced by the version written by FAIR HAUL&apos;s lawyer before launch.
            </div>
          ) : null}
          <article className="card flex flex-col gap-5 p-7 text-[16px] leading-relaxed text-soft sm:p-10 [&_h2]:font-display [&_h2]:text-[22px] [&_h2]:font-bold [&_h2]:text-brand">
            {children}
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
