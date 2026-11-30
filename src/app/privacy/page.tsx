import Link from "next/link";
import { DocPage } from "@/components/doc-page";
import { BRAND, CONTACT_EMAIL, LEGAL_ENTITY, OWNER_CARRIER, PRIVACY_EMAIL, PRIVACY_UPDATED, RUN_BY_CARRIER, SITE_URL } from "@/lib/legal";

export const metadata = { title: "Privacy Policy" };

export default function Privacy() {
  return (
    <DocPage title="Privacy Policy">
      <p className="text-sm">Last updated: {PRIVACY_UPDATED}</p>

      <p>
        This Privacy Policy explains what {BRAND} (&quot;{BRAND},&quot; &quot;we,&quot; &quot;us&quot;) collects when you use {SITE_URL} and any {BRAND} app
        (together, the &quot;Service&quot;), why we collect it, who can see it, and the choices you have. {BRAND} is operated by {LEGAL_ENTITY}, an Illinois
        company.{RUN_BY_CARRIER ? " That company is also a trucking carrier; Section 6 explains what that means for you." : ""} By using the Service you agree to this Policy and to our <Link href="/terms">Terms of Service</Link>.
      </p>

      <h2>The short version</h2>
      <ul className="list-disc space-y-2 pl-6">
        {RUN_BY_CARRIER ? (
          <li>
            <strong className="text-fg">Know who runs this.</strong> {BRAND} is run by {LEGAL_ENTITY}, which is also a trucking carrier.{" "}
            <Link href="#ownership">Section 6</Link> explains what that changes for you and what it does not.
          </li>
        ) : null}
        <li>
          We need your phone number to sign you in. It is never shown to anyone, never sold, and never given to {RUN_BY_CARRIER ? "other " : ""}carriers.
        </li>
        <li>
          We read the printed text on your CDL (name, class, expiration, issuing state) to confirm you are a real driver. We never scan your face, never
          create any biometric data, never keep your license number, and the photo is discarded as soon as it has been read.
        </li>
        <li>We keep the pay numbers from your settlement statements and a fingerprint of the file. We do not keep the file.</li>
        <li>The public only ever sees totals, medians and ranges, and only once enough different drivers have reported on a carrier.</li>
        <li>{RUN_BY_CARRIER ? "Other carriers" : "Carriers"} never learn who uploaded a statement or who rated them.</li>
        <li>We count visits ourselves, as daily totals. No advertising trackers, no outside analytics service, no tracking cookies.</li>
        <li>
          If you use stars to get gear, we ask for a shipping address at checkout, and only then. We use it to ship that order and erase it 60 days
          after the order ships.
        </li>
        <li>You can delete your account and everything tied to it at any time by contacting us.</li>
      </ul>

      <h2>1. Information we collect</h2>
      <p>
        <strong className="text-fg">Account information.</strong> Your mobile phone number, which we verify with a one-time code. One account per phone
        number. We also record the equipment type you tell us you run (dry van, reefer, flatbed, box truck, auto transport or other).
      </p>
      <p>
        <strong className="text-fg">Driver verification (CDL).</strong> When you sign up, you photograph your commercial driver&apos;s license. We use an
        automated reader to extract only the following printed text: your legal name, the license class, the expiration date and the issuing state. We
        keep those four items. We do not keep your license number, your address, your date of birth, your photo, your signature or any other field. The
        image is processed in memory and discarded immediately after reading; it is not written to our database or to any file storage.
      </p>
      <p>
        <strong className="text-fg">Settlement statements.</strong> When you upload a settlement (photo, screenshot or PDF), an automated reader extracts
        the carrier name and USDOT number, the pay period, the pay type, miles, rate, gross pay, deductions, net pay and the name printed on the
        statement. You review and confirm or correct these numbers before anything is saved. We store the confirmed numbers, the raw numbers the reader
        produced, a note of whether you edited them, and a cryptographic fingerprint (hash) of the file so the same statement cannot be uploaded twice.
        We do not store the statement file itself.
      </p>
      <p>
        <strong className="text-fg">Ratings.</strong> Your answers to the short rating questions about a carrier (for example whether you were paid as
        promised, home time, detention pay, layover pay and equipment condition) and any written comments you choose to submit.
      </p>
      <p>
        <strong className="text-fg">Technical and anti-fraud information.</strong> When you sign up or upload, we record a salted, one-way hash of your IP
        address. We cannot turn the hash back into your IP address; we use it only to spot patterns such as many new accounts coming from the same
        network. We also set a login cookie (see Section 7).
      </p>
      <p>
        <strong className="text-fg">Visit counts.</strong> We count visits on our own server, with no outside analytics service and no tracking
        cookie. When a browser tab first opens the Service, we add one to a daily total for how the visit arrived (for example &quot;instagram&quot;, a
        search engine, or a link another driver sent) and for the kind of page it started on. Two later steps add to the same totals: opening the
        sign-up page, and asking for a sign-in code with a phone number that has no account yet. So that one tab is counted once, your browser keeps a
        short note in that tab&apos;s temporary storage. The note holds only the arrival label, the kind of page and whether the sign-up page was
        opened, and it is erased when you close the tab. If you are signed in when the tab opens, the visit is also added to a total of returning
        visits, which does not record which driver it was. We do not store your IP address or anything about your device with these totals, and a
        total cannot be traced back to you. If you create an account, we save the arrival label and the kind of page with it, so we know which
        channels bring drivers in. We do not use advertising trackers, third-party analytics, tracking pixels or fingerprinting scripts.
      </p>
      <p>
        <strong className="text-fg">Carrier information.</strong> Carrier names, USDOT and MC numbers, locations, fleet sizes and registration status come from
        public records published by the Federal Motor Carrier Safety Administration (FMCSA) and from the statements drivers upload. Carrier business
        information is not personal information about you.
      </p>
      <p>
        <strong className="text-fg">Stars, invites and store orders.</strong> For Founding Drivers we keep a record of the stars earned and used, and
        which statement or invite each came from. If you signed up with another driver&apos;s invite link or code, we record that so they can be
        credited; that driver sees how many drivers joined through them, never who. When you exchange stars for an item, you type the name and address
        to ship it to. That is the only time we ask where you live. The people who run {BRAND} pack the orders, so they see the name and address on
        an order (<Link href="#ownership">Section 6</Link> says who that is).
      </p>
      <p>
        <strong className="text-fg">Messages you send us.</strong> If you email us, we keep the email and our reply so we can help you and keep a record of
        the request.
      </p>

      <h2>2. Biometric information</h2>
      <p>
        {BRAND} does not collect, capture, purchase, receive, store or use any biometric identifier or biometric information as those terms are used in
        the Illinois Biometric Information Privacy Act (740 ILCS 14) or any similar law. Specifically: we do not perform facial recognition, face
        matching, face geometry measurement, liveness detection or selfie comparison; we do not create a face template, faceprint or any other biometric
        template from your CDL photo or from any other image; and we do not retain the CDL image. Our CDL check is a text-reading step only, equivalent
        to a person reading the words printed on the card. If we ever decide to add any biometric feature in the future, we will not do so without first
        publishing a written biometric policy and obtaining your separate, informed written consent as the law requires.
      </p>

      <h2>3. How we use information</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>To create your account, sign you in and keep your session active.</li>
        <li>To confirm that each account belongs to one real, licensed driver, and that each statement belongs to the driver who uploaded it.</li>
        <li>To check statements for math errors, duplicates, edits and signs of tampering, and to route doubtful ones to human review.</li>
        <li>To calculate carrier rankings and pay comparisons, and to show you how your take-home compares with drivers like you.</li>
        <li>To detect and prevent fraud, abuse, carrier-planted reviews and attempts to game rankings.</li>
        <li>To respond to your requests and to carrier disputes.</li>
        <li>To count visits and sign-ups, so we can see which channels bring drivers in and where the sign-up steps lose people.</li>
        <li>To operate, secure, debug and improve the Service.</li>
        <li>To comply with law and to enforce our Terms.</li>
      </ul>
      <p>
        We do not use your information for advertising, we do not build marketing profiles of you, and we do not make automated decisions about you
        that have legal or similarly significant effects without human review. Statements that fail automated checks are held for a person to look at;
        they are not silently rejected.
      </p>

      <p>
        A shipping address is used only to ship the order it was typed for. An invite record is used only to credit the driver who invited you and to
        catch drivers inviting themselves.
      </p>

      <h2>4. Automated reading (AI)</h2>
      <p>
        The CDL and settlement readers are powered by a large language model provided by Anthropic, PBC through its commercial API. The image you
        upload is sent to Anthropic for the sole purpose of extracting the text and numbers described above, and the result is returned to us. Under
        Anthropic&apos;s commercial terms, inputs and outputs sent through the API are not used to train Anthropic&apos;s models. Anthropic may retain
        API data for a limited period for abuse monitoring under its own policies. We do not send your phone number to Anthropic.
      </p>

      <h2>5. Who we share information with</h2>
      <p>We do not sell personal information and we do not share it for cross-context behavioral advertising. We share information only as follows:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong className="text-fg">Service providers</strong> who process data on our instructions and may not use it for their own purposes: Twilio
          (sends your sign-in code by SMS and therefore receives your phone number), Anthropic (automated reading, Section 4) and Railway (cloud hosting
          and database storage in the United States).
        </li>
        <li>
          <strong className="text-fg">The public, in aggregate only.</strong> Carrier pages and rankings show medians and ranges rounded to the nearest
          five dollars, counts of statements and drivers, and rating percentages. A carrier is ranked only after it has at least four verified statements
          from at least two different drivers, and a pay figure for a driver type is shown only when at least four drivers contributed to it. We never
          publish a single driver&apos;s pay, name, phone number or pay period. When only a few drivers at a carrier have reported, someone who already
          knows what each of them earns may be able to work out who contributed.
        </li>
        <li>
          <strong className="text-fg">Carriers.</strong> A carrier can see the same aggregate figures the public sees and can reply to ratings and dispute a
          statement. Carriers are never told who uploaded a statement or submitted a rating, and we do not disclose that information in a dispute.
          {RUN_BY_CARRIER ? " The company that runs the Service is covered in Section 6." : ""}
        </li>
        <li>
          <strong className="text-fg">Legal.</strong> If required by a valid subpoena, court order or other legal process, or to protect the rights, safety
          or property of {BRAND}, our users or the public. Where the law allows, we will tell you before disclosing your information and will object to
          requests we consider overbroad.
        </li>
        <li>
          <strong className="text-fg">Business transfer.</strong> If {BRAND} is sold or merged, information may transfer to the new owner, who must honor
          this Policy.
        </li>
      </ul>

      <p>
        <strong className="text-fg">Shipping.</strong> When we ship a store order, the delivery company (for example the Postal Service or UPS) gets
        the name and address on the package.
      </p>

      <h2 id="ownership" className="scroll-mt-24">
        6. Ownership disclosure
      </h2>
      {RUN_BY_CARRIER ? (
        <>
          <p>
            {BRAND} is owned and operated by {OWNER_CARRIER}, an Illinois company that is also a motor carrier. That is a conflict of interest, and
            you should know about it before you upload anything. This is how we handle it:
          </p>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              {OWNER_CARRIER} is never promoted, advertised or featured on the Service, and its figures are calculated by the same rules as every
              other carrier&apos;s.
            </li>
            <li>It cannot block or remove statements or ratings about itself. Its drivers may upload and rate it like any other carrier.</li>
            <li>
              What you give {BRAND} is used only to run {BRAND}. {OWNER_CARRIER}&apos;s own trucking operation does not use it: not to hire,
              recruit or dispatch, and not for any decision about a driver.
            </li>
            <li>
              <strong className="text-fg">If you drive for {OWNER_CARRIER}:</strong> the company that runs this Service is your carrier. The people
              who run {BRAND} can see which account uploaded a statement, so the promise that your carrier never learns who uploaded cannot fully
              apply to you. Your uploads and ratings are never used in any decision about your work or your pay.
            </li>
            <li>{BRAND} is planned to move to a company of its own. When it does, we will update this Policy.</li>
          </ul>
        </>
      ) : (
        <>
          <p>
            {BRAND} is operated by {LEGAL_ENTITY}. Its owner also owns {OWNER_CARRIER}, a motor carrier. {OWNER_CARRIER} receives no special
            treatment: it is never promoted, advertised or featured on the Service, cannot see any information other carriers cannot see, and cannot
            block drivers from uploading statements about it. Nothing in this Policy gives {OWNER_CARRIER} or any other carrier access to your
            personal information.
          </p>
          <p>
            <strong className="text-fg">If you drive for {OWNER_CARRIER}:</strong> the owner of your carrier also owns the company that runs this
            Service, and the people who run {BRAND} can see which account uploaded a statement. Your uploads and ratings are never used in any
            decision about your work or your pay.
          </p>
        </>
      )}

      <h2>7. Cookies</h2>
      <p>
        We use one strictly necessary cookie, <code>fh_session</code>, an encrypted login cookie that keeps you signed in for up to 90 days. It contains no
        personal information in readable form. We do not use advertising, analytics or third-party cookies. You can delete the cookie in your browser at
        any time; you will simply be asked to sign in again.
      </p>
      <p>
        Visit counting (Section 1) sets no cookie of its own. It uses a short note in your browser tab&apos;s temporary storage that disappears when
        the tab is closed.
      </p>
      <p>
        If you open a driver&apos;s invite link, your browser also stores that driver&apos;s six-character invite code, so they are credited if you
        sign up later. The code identifies them, not you. We use the stored copy only if you sign up, and we do not count visits by code.
      </p>

      <h2>8. How long we keep information</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong className="text-fg">Account data</strong> (phone number, CDL text fields, equipment type) is kept while your account is active.
        </li>
        <li>
          <strong className="text-fg">Statement numbers and ratings</strong> are kept while your account is active so that rankings stay accurate. Only the
          most recent four weeks of statements count toward live rankings; older statements remain in your account history.
        </li>
        <li>
          <strong className="text-fg">CDL images and statement files</strong> are not kept at all. They are discarded after the automated reading step.
        </li>
        <li>
          <strong className="text-fg">Review records</strong> (approve/reject decisions and notes) are kept as an audit trail of how statements were handled.
        </li>
        <li>
          <strong className="text-fg">Visit totals</strong> are daily counts that identify no one, and we keep them. The arrival label saved with an
          account is deleted with the account.
        </li>
        <li>
          <strong className="text-fg">Shipping addresses</strong> are erased 60 days after the order is shipped or cancelled. The order line (item,
          stars, date) and your star history are kept while your account is active.
        </li>
        <li>
          <strong className="text-fg">After deletion</strong> (Section 9), we may keep file fingerprints and salted IP hashes, which do not identify you, so
          that the same statement cannot be re-uploaded and so that fraud patterns remain detectable. We may also keep what we need to comply with law
          or resolve disputes. Deleted statements stop counting toward rankings immediately.
        </li>
      </ul>

      <h2>9. Your rights and choices</h2>
      <p>Wherever you live, you can:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong className="text-fg">See</strong> what we hold about you. Your account page shows your statements and ratings; email us for a full copy.
        </li>
        <li>
          <strong className="text-fg">Correct</strong> a statement whose numbers are wrong. Corrections to verified statements go through review.
        </li>
        <li>
          <strong className="text-fg">Delete</strong> your account and every statement and rating tied to it. Email {PRIVACY_EMAIL} from any address and
          we will confirm your identity by sending a code to the phone number on the account. We complete deletion within 30 days and will confirm when
          it is done.
        </li>
        <li>
          <strong className="text-fg">Opt out of texts.</strong> We only text you sign-in codes you request. We do not send marketing texts.
        </li>
      </ul>
      <p>
        We will not treat you differently for exercising these rights. If you live in a state with a consumer privacy law (such as California, Virginia,
        Colorado, Connecticut, Texas or Oregon), you also have the right to know the categories of information we collect and share, which this Policy
        describes, and the right to appeal a decision we make about your request by replying to our response. We do not sell or share personal
        information as those laws define it, so there is nothing to opt out of in that respect.
      </p>

      <h2>10. Security</h2>
      <p>
        All traffic to the Service is encrypted in transit (HTTPS). The database is hosted on access-controlled infrastructure in the United States and
        is encrypted at rest by the hosting provider. Login cookies are encrypted and signed. We minimize what we store in the first place: no CDL
        images, no statement files, no license numbers, no raw IP addresses. No system is perfectly secure; if we learn of a breach affecting your
        personal information we will notify you as required by law.
      </p>

      <h2>11. Children</h2>
      <p>
        The Service is for licensed commercial drivers and is not directed to anyone under 18. We do not knowingly collect information from anyone under
        18. If you believe a minor has created an account, contact us and we will delete it.
      </p>

      <h2>12. Where data is processed</h2>
      <p>The Service is operated from the United States and your information is stored and processed in the United States.</p>

      <h2>13. Changes to this Policy</h2>
      <p>
        If we change this Policy in a material way, we will update the date at the top and, for significant changes, notify you by text message or by a
        notice on the Service before the change takes effect. Continued use after the effective date means you accept the updated Policy.
      </p>

      <h2>14. Contact</h2>
      <p>
        Privacy requests and general questions: {CONTACT_EMAIL}
        <br />
        {LEGAL_ENTITY}, Illinois, United States
      </p>
    </DocPage>
  );
}
