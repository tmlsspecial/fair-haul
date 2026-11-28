import { StepShell } from "@/components/site";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata = { title: "Account not verified" };

export default function RejectedPage() {
  return (
    <StepShell>
      <h1 className="step-title">We couldn&apos;t verify this account</h1>
      <p className="text-[16px] leading-relaxed text-muted">
        If you think this is a mistake, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the phone number you signed up with and
        we&apos;ll take another look.
      </p>
    </StepShell>
  );
}
