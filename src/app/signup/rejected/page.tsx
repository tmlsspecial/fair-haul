import { StepShell } from "@/components/site";

export const metadata = { title: "Account not verified" };

export default function RejectedPage() {
  return (
    <StepShell>
      <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] text-brand">We couldn&apos;t verify this account</h1>
      <p className="text-[15px] leading-normal text-muted">
        If you think this is a mistake, email support with the phone number you signed up with and we&apos;ll take another look.
      </p>
    </StepShell>
  );
}
