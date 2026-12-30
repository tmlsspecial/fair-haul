import { Logo } from "@/components/logo";
import { CONTACT_EMAIL } from "@/lib/legal";

/**
 * Holding page. The driver pay rankings were taken down on Dec 29, 2026 (owner's decision); the site is being
 * rebuilt as something else. Until that is ready, every address on fairhaul.net lands here.
 */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[620px] flex-col justify-center gap-8 px-6 py-24">
      <Logo />
      <h1 className="section-title">Something new is on the way.</h1>
      <p className="max-w-[520px] text-[18px] leading-relaxed text-muted">
        The driver pay rankings are closed, and new sign-ups are off. FAIR HAUL is being rebuilt.
      </p>
      <p className="max-w-[520px] text-[15px] leading-relaxed text-muted">
        Every driver account and all pay information from the old site were deleted on December 29, 2026. Questions? Write
        to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p className="font-mono text-[12.5px] text-muted">© {new Date().getFullYear()} FAIR HAUL</p>
    </main>
  );
}
