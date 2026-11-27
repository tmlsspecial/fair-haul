import { DocPage } from "@/components/doc-page";

export const metadata = { title: "For carriers" };

export default function ForCarriers() {
  const email = process.env.CONTACT_EMAIL;
  return (
    <DocPage title="For carriers">
      <p>
        Carrier accounts are coming soon. You&apos;ll be able to claim your USDOT profile, add your description, website and photos, show your
        advertised pay next to your verified pay, take applications from verified CDL-A drivers, and reply to ratings.
      </p>
      <p>
        Ranked well? Hiring ads will put your rank in front of drivers who are comparing pay right now, priced per application. Ads never change
        rankings.
      </p>
      <p>
        {email ? (
          <>
            Want early access? Email <a href={`mailto:${email}`}>{email}</a> with your USDOT number.
          </>
        ) : (
          "Early access sign-up opens soon."
        )}
      </p>
    </DocPage>
  );
}
