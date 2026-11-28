import Link from "next/link";
import { DocPage } from "@/components/doc-page";
import { BRAND, DISPUTES_EMAIL, LAST_UPDATED } from "@/lib/legal";

export const metadata = { title: "Carrier disputes" };

export default function Disputes() {
  return (
    <DocPage title="Carrier disputes">
      <p className="text-sm">Last updated: {LAST_UPDATED}</p>

      <p>
        If you are a carrier and believe a statement counted on your profile is fake, altered or not from your company, this page explains how to
        dispute it and what happens next. The process is part of our <Link href="/terms">Terms of Service</Link>.
      </p>

      <h2>What can be disputed</h2>
      <p>
        A specific statement or rating that you believe is fraudulent: not issued by your company, altered after it was issued, issued to someone other
        than the person who uploaded it, or submitted in violation of our rules (for example, planted by a competitor). Accurate statements and honest
        ratings cannot be disputed because they are unflattering, and figures cannot be disputed because they differ from what you believe you pay on
        average.
      </p>

      <h2>How to file</h2>
      <p>Email {DISPUTES_EMAIL} from a company email address with:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>your legal company name and USDOT number;</li>
        <li>the pay period (week) of the statement and the figures shown for it, as they appear on your profile;</li>
        <li>why you believe the statement is not genuine; and</li>
        <li>evidence, such as your payroll register for that week, your settlement template, or confirmation from your settlement software provider.</li>
      </ul>
      <p>
        We may ask for more, and we may ask you to verify that you represent the carrier (for example, by replying from the email address on file with
        FMCSA or by phone to the number on file).
      </p>

      <h2>What we will and will not do</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>We acknowledge every dispute within 5 business days and aim to decide within 15 business days.</li>
        <li>A person reviews every dispute. We compare your evidence against the statement data and our own verification records.</li>
        <li>If the statement fails review, it is removed, the rating tied to it is removed, and your rank is recalculated immediately.</li>
        <li>If the statement holds up, it stays, and we tell you why.</li>
        <li>
          We never tell you, or anyone, who uploaded a statement or submitted a rating. Do not ask drivers to identify themselves, and do not retaliate
          against drivers you suspect of using {BRAND}; both are grounds for removing your profile&apos;s ability to reply and advertise.
        </li>
        <li>Disputes are free. Advertising spend has no effect on the outcome.</li>
      </ul>

      <h2>Replying publicly</h2>
      <p>
        Where profile replies are available, you may also respond publicly to ratings on your profile. Replies must be factual and professional, and
        may not identify or speculate about individual drivers.
      </p>
    </DocPage>
  );
}
