import { DocPage } from "@/components/doc-page";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <DocPage title="Privacy" draft>
      <p>Plain-English summary of how FAIR HAUL handles your information today:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong className="text-fg">Phone number:</strong> used only to sign you in. Never shown, sold or shared with carriers.
        </li>
        <li>
          <strong className="text-fg">CDL photo:</strong> we read only the printed text (name, license class, expiration date, issuing state). We do not
          scan, measure or analyze your face, and we create no face template or other biometric data. The photo is deleted right after the check and
          never stored. We never keep your license number.
        </li>
        <li>
          <strong className="text-fg">Settlement statements:</strong> we read the pay numbers and keep those numbers plus a fingerprint of the file (to
          catch duplicates). The file itself is not stored.
        </li>
        <li>
          <strong className="text-fg">What carriers and the public see:</strong> only anonymous totals and ranges, and only once enough drivers report. Your
          name is never shown, and carriers never learn who uploaded or rated them.
        </li>
        <li>
          <strong className="text-fg">Delete your data:</strong> contact us and we&apos;ll remove your account and every statement and rating tied to it.
        </li>
      </ul>
    </DocPage>
  );
}
