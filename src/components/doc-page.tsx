import { SiteFooter } from "./site";
import { SiteHeader } from "./site-header";

/** Simple text page. Legal pages are placeholders until a lawyer writes the final versions. */
export function DocPage({ title, children, draft = false }: { title: string; children: React.ReactNode; draft?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-5 px-6 pb-20 pt-12 text-[16px] leading-relaxed text-soft">
        <h1 className="font-display text-4xl font-bold text-fg">{title}</h1>
        {draft ? (
          <div className="rounded-xl border border-action/30 bg-action-soft px-4 py-3 text-sm text-fg">
            Draft. This page will be replaced by the version written by FAIR HAUL&apos;s lawyer before launch.
          </div>
        ) : null}
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
