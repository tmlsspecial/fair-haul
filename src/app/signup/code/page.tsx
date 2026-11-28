import Link from "next/link";
import { redirect } from "next/navigation";
import { StepShell, Progress } from "@/components/site";
import { getSession } from "@/lib/session";
import { devMode } from "@/lib/env";
import { CodeForm } from "../forms";

export const metadata = { title: "Enter your code" };

function pretty(phone: string) {
  const d = phone.replace(/\D/g, "").slice(-10);
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export default async function CodePage() {
  const session = await getSession();
  if (!session.pendingPhone) redirect("/signup");

  return (
    <StepShell step="Verify · 1 of 3">
      <Progress total={3} done={1} />
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] text-brand">Enter the code we texted you</h1>
        <p className="text-[15px] leading-normal text-muted">
          Sent to {pretty(session.pendingPhone)}. <Link href="/signup">Change number</Link>
        </p>
      </div>
      <CodeForm devCode={devMode ? session.devCode : undefined} />
    </StepShell>
  );
}
