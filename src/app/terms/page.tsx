import { DocPage } from "@/components/doc-page";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <DocPage title="Terms" draft>
      <ul className="list-disc space-y-2 pl-6">
        <li>Upload only your own real settlement statements. Uploading someone else&apos;s statement, or an edited one, gets your account removed.</li>
        <li>One account per driver.</li>
        <li>Ratings are your honest opinion of your own experience.</li>
        <li>Rankings are calculated from verified statements and driver ratings. Advertising never changes a ranking.</li>
        <li>Carriers can reply to ratings and dispute a specific statement with evidence. They cannot edit or remove verified statements.</li>
      </ul>
    </DocPage>
  );
}
