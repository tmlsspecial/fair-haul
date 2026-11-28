import { SiteFooter } from "./site";
import { SiteHeader } from "./site-header";

/** Simple text page used for Privacy, Terms and Carrier disputes. */
export function DocPage({ title, children, draft = false }: { title: string; children: React.ReactNode; draft?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main className="relative isolate overflow-hidden">
        {/* 672px keeps the body text near 75 characters a line; legal text is read, not scanned. */}
        <div className="mx-auto flex max-w-[672px] flex-col gap-6 px-6 pb-24 pt-16">
          <h1 className="font-display text-[clamp(40px,7vw,64px)] leading-[1] text-fg">{title}</h1>
          {draft ? (
            <div className="rounded-2xl border border-action/25 bg-action-soft px-4 py-3 text-sm text-fg">
              Draft. This page is not final.
            </div>
          ) : null}
          <article className="card flex flex-col gap-5 p-7 text-[16px] leading-relaxed text-soft sm:p-10 [&_h2]:-mb-2 [&_h2]:font-display [&_h2]:text-[22px] [&_h2]:font-bold [&_h2]:text-brand [&_h2:not(:first-child)]:mt-6">
            {children}
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
