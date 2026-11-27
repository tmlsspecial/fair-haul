import { DocPage } from "@/components/doc-page";

export const metadata = { title: "Carrier disputes" };

export default function Disputes() {
  return (
    <DocPage title="Carrier disputes" draft>
      <p>
        If you&apos;re a carrier and believe a statement counted on your profile is fake, altered or not from your company, contact us with your USDOT
        number, the pay week, and your evidence (for example, your payroll record for that week).
      </p>
      <p>
        We review every dispute by hand. If a statement fails review, it&apos;s removed and your rank is recalculated. We never tell anyone who
        uploaded a statement, and we don&apos;t remove accurate statements because they&apos;re unflattering.
      </p>
    </DocPage>
  );
}
