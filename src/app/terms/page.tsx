import Link from "next/link";
import { DocPage } from "@/components/doc-page";
import {
  BRAND,
  CONTACT_EMAIL,
  DISPUTES_EMAIL,
  GOVERNING_STATE,
  LAST_UPDATED,
  LEGAL_ENTITY,
  OWNER_CARRIER,
  RUN_BY_CARRIER,
  SITE_URL,
  VENUE_COUNTY,
} from "@/lib/legal";

export const metadata = { title: "Terms of Service" };

export default function Terms() {
  return (
    <DocPage title="Terms of Service">
      <p className="text-sm">Last updated: {LAST_UPDATED}</p>

      <p>
        These Terms of Service (&quot;Terms&quot;) are a binding agreement between you and {LEGAL_ENTITY} (&quot;{BRAND},&quot; &quot;we,&quot; &quot;us&quot;)
        covering your use of {SITE_URL}, any {BRAND} app, and everything we offer through them (the &quot;Service&quot;). By creating an account or using
        the Service you accept these Terms and our <Link href="/privacy">Privacy Policy</Link>. If you do not agree, do not use the Service.
      </p>

      <h2>1. What {BRAND} is</h2>
      <p>
        {BRAND} collects pay information from truck drivers&apos; own settlement statements, verifies it, and publishes aggregate pay figures, ratings
        and rankings for motor carriers. It exists so drivers can see what carriers really pay before they take a job. {BRAND} is an information
        service. We are not a carrier, broker, recruiter, employer, employment agency, financial adviser or law firm, and nothing on the Service is
        advice about whether to work for any particular company.
      </p>

      <h2>2. Who may use the Service</h2>
      <p>To create a driver account you must:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>be at least 18 years old;</li>
        <li>hold a valid commercial driver&apos;s license issued by a U.S. state or the District of Columbia;</li>
        <li>use your own mobile phone number; and</li>
        <li>not have been previously removed from the Service.</li>
      </ul>
      <p>
        One account per driver. You may not create an account for anyone else, share your account, or let anyone else upload under it. Carriers and
        the public may browse the parts of the Service we make available without an account.
      </p>

      <h2>3. Verification</h2>
      <p>
        To keep the data honest, every driver is verified and every statement is checked. You agree that we may: confirm your phone number by text
        message; read the printed text on your CDL (name, class, expiration, issuing state) and discard the image; check each statement for arithmetic
        consistency, duplicates, edits and signs of alteration; compare the name on a statement with the name on your CDL; confirm the carrier against
        FMCSA public records; and hold, flag, reject or remove any account or statement that does not pass. Verification decisions are made in good
        faith and are final, but you may ask us to take a second look by emailing {CONTACT_EMAIL}.
      </p>

      <h2>4. Your statements and ratings</h2>
      <p>When you upload a statement or submit a rating you promise that:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>the statement is your own, issued to you by the carrier named on it, for work you actually performed;</li>
        <li>you have not altered, edited, cropped out, fabricated or combined any part of it, other than correcting a reading error we ask you to confirm;</li>
        <li>the numbers you confirm are accurate to the best of your knowledge;</li>
        <li>your ratings and comments reflect your own honest experience with that carrier;</li>
        <li>you are not being paid, rewarded, pressured or instructed by a carrier, recruiter or anyone else to upload or rate; and</li>
        <li>you have the right to share the statement with us.</li>
      </ul>
      <p>
        Uploading a statement that is not yours, uploading a doctored statement, or submitting a rating you know to be false is a serious breach of
        these Terms. We will remove the content and the account, and we may report fraud to the carrier concerned or to law enforcement.
      </p>

      <h2>5. The license you give us</h2>
      <p>
        You keep whatever rights you have in your statements and comments. You grant {BRAND} a worldwide, non-exclusive, royalty-free, perpetual license
        to extract, store, analyze, aggregate and publish the information in them, and to display your ratings and comments, in order to operate,
        improve and promote the Service, including in rankings, carrier pages, comparisons and public reports. We will never publish your name, phone
        number, individual pay or anything else that identifies you, and we will not give the statement file itself to anyone, because we do not keep
        it. Aggregate figures that no longer identify you may remain on the Service after you delete your account.
      </p>

      <h2>6. Rankings, figures and what they mean</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          Rankings are calculated from verified statements and driver ratings over a rolling four-week window. A carrier appears in rankings only once it
          has at least four verified statements from at least two different drivers. Each driver counts once per carrier.
        </li>
        <li>Published pay figures are medians and ranges rounded to the nearest five dollars, never any one driver&apos;s pay.</li>
        <li>
          Figures reflect only the drivers who chose to upload. They are not a census of every driver at a carrier and may not reflect your own offer,
          route, experience or equipment.
        </li>
        <li>
          <strong className="text-fg">Advertising never changes a ranking.</strong> Paid placements are labeled &quot;Sponsored&quot; and are sold to
          carriers based on the rank they have earned; no carrier can buy a higher rank, a lower rank for a competitor, or the removal of a verified
          statement.
        </li>
        <li>Until a carrier or state has enough data we may show general industry figures, clearly labeled as such.</li>
      </ul>

      <h2>7. Carriers</h2>
      <p>
        If you are a motor carrier, its owner, officer, employee, recruiter or agent, the following also apply to you. You may read the aggregate figures
        on your profile and, where offered, claim your profile, reply publicly to ratings and purchase labeled advertising. You may dispute a specific
        statement you believe is fake, altered or not from your company by following the process on our{" "}
        <Link href="/disputes">Carrier disputes</Link> page and emailing {DISPUTES_EMAIL}. We review every dispute by hand; if a statement fails review it
        is removed and your rank is recalculated. You may not: edit or remove verified statements; demand the identity of a driver who uploaded or rated;
        upload statements, create driver accounts or submit ratings for your own company or a competitor; offer drivers anything in exchange for
        uploading or rating; threaten, retaliate against or attempt to identify drivers who use the Service; or use the Service to monitor individual
        drivers. Accurate statements are not removed because they are unflattering.
      </p>

      <h2>8. Ownership disclosure</h2>
      {RUN_BY_CARRIER ? (
        <p>
          {BRAND} is owned and operated by {OWNER_CARRIER}, which is also a motor carrier. To keep the Service fair: {OWNER_CARRIER} is never
          promoted, advertised, featured or recommended on the Service; its figures are calculated by the same rules as everyone else&apos;s; drivers
          may upload statements and rate {OWNER_CARRIER} exactly as they may any other carrier; and what drivers give the Service is not used in{" "}
          {OWNER_CARRIER}&apos;s own trucking operation. Section 6 of the <Link href="/privacy#ownership">Privacy Policy</Link> explains what this
          means if you drive for {OWNER_CARRIER}.
        </p>
      ) : (
        <p>
          {BRAND} is operated by {LEGAL_ENTITY}. Its owner also owns {OWNER_CARRIER}, a motor carrier. To keep the Service fair: {OWNER_CARRIER} is
          never promoted, advertised, featured or recommended on the Service; it has no access to any information other carriers do not have; its
          figures are calculated by the same rules as everyone else&apos;s; and drivers may upload statements and rate {OWNER_CARRIER} exactly as they
          may any other carrier. Section 6 of the <Link href="/privacy#ownership">Privacy Policy</Link> has a note for drivers of {OWNER_CARRIER}.
        </p>
      )}

      <h2>9. Rules of use</h2>
      <p>You may not:</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>scrape, crawl, harvest or bulk-download data from the Service, or build a dataset or competing product from it, without our written consent;</li>
        <li>attempt to identify any driver from information on the Service;</li>
        <li>probe, bypass or interfere with verification, rate limits, security or anti-fraud measures;</li>
        <li>use the Service to defame, harass or threaten anyone;</li>
        <li>upload malware or anything else intended to damage the Service or its users;</li>
        <li>impersonate another person or company, or misrepresent your affiliation; or</li>
        <li>use the Service in violation of any law, including laws on fair employment, privacy and unfair competition.</li>
      </ul>

      <h2>10. Content from users; our role</h2>
      <p>
        Statements, ratings and comments come from drivers, and carrier replies come from carriers. We verify statements as described above but we do
        not and cannot guarantee that every piece of user content is accurate, and we do not endorse any opinion expressed in a rating or reply.
        {" "}{BRAND} is an interactive computer service and, to the fullest extent permitted by 47 U.S.C. § 230 and similar laws, is not the publisher
        or speaker of information provided by its users. We may, but are not required to, remove any content at any time. If you believe content on
        the Service is unlawful, email {CONTACT_EMAIL} with the page link and the reason.
      </p>

      <h2>11. Our intellectual property</h2>
      <p>
        The Service, including its design, code, name, logo, rankings methodology, compiled data and the way the data is presented, belongs to{" "}
        {LEGAL_ENTITY} or its licensors and is protected by copyright, trademark and other laws. Carrier names and USDOT numbers are public facts. You may
        link to and share pages of the Service and quote aggregate figures with attribution to {BRAND}. You may not copy the Service or present our
        rankings as your own.
      </p>

      <h2>12. Paid features</h2>
      <p>
        Where we offer paid features to carriers, the price, term and any refund policy are stated at the time of purchase and form part of these Terms.
        Paid features never affect rankings (Section 6). We may change or discontinue paid features; if we discontinue one you have paid for, we will
        refund the unused portion.
      </p>

      <h2>13. Ending your account</h2>
      <p>
        You can delete your account at any time (see the Privacy Policy). We may suspend or terminate your account, remove your content, or restrict
        your access if we reasonably believe you have broken these Terms, the law, or the trust the Service depends on, or if we stop offering the
        Service. Sections 5 and 10 through 18 survive termination.
      </p>

      <h2>14. Disclaimer of warranties</h2>
      <p>
        THE SERVICE AND ALL INFORMATION ON IT ARE PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE.&quot; TO THE FULLEST EXTENT PERMITTED BY LAW, {BRAND}{" "}
        DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, NON-INFRINGEMENT,
        ACCURACY AND UNINTERRUPTED OR ERROR-FREE OPERATION. PAY FIGURES, RATINGS AND RANKINGS ARE STATISTICAL SUMMARIES OF VOLUNTARY SUBMISSIONS AND MAY
        BE INCOMPLETE OR OUT OF DATE. YOU ARE RESPONSIBLE FOR YOUR OWN EMPLOYMENT AND BUSINESS DECISIONS.
      </p>

      <h2>15. Limitation of liability</h2>
      <p>
        TO THE FULLEST EXTENT PERMITTED BY LAW, {LEGAL_ENTITY}, ITS OWNERS, EMPLOYEES AND SERVICE PROVIDERS WILL NOT BE LIABLE FOR ANY INDIRECT,
        INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR LOST PROFITS, LOST WAGES, LOST BUSINESS, LOST DATA OR REPUTATIONAL HARM, ARISING
        FROM OR RELATED TO THE SERVICE, HOWEVER CAUSED AND UNDER ANY THEORY OF LIABILITY, EVEN IF ADVISED OF THE POSSIBILITY. OUR TOTAL LIABILITY FOR ALL
        CLAIMS RELATING TO THE SERVICE IS LIMITED TO THE GREATER OF ONE HUNDRED U.S. DOLLARS ($100) OR THE AMOUNT YOU PAID US IN THE TWELVE MONTHS BEFORE
        THE CLAIM. Some jurisdictions do not allow some of these limits, in which case they apply to the extent permitted.
      </p>

      <h2>16. Indemnity</h2>
      <p>
        You agree to defend and indemnify {LEGAL_ENTITY} and its owners, employees and service providers against claims, damages and reasonable legal
        costs arising from content you submit, your breach of these Terms, or your violation of any law or of anyone&apos;s rights. This includes claims
        by a carrier arising from a statement or rating you submitted in breach of Section 4.
      </p>

      <h2>17. Disputes between you and us</h2>
      <p>
        <strong className="text-fg">Talk to us first.</strong> Before filing any claim, you agree to email {CONTACT_EMAIL} describing the problem and to
        give us 30 days to try to resolve it informally. Most problems are fixed this way.
      </p>
      <p>
        <strong className="text-fg">Governing law and courts.</strong> These Terms and any dispute relating to the Service are governed by the laws of the
        State of {GOVERNING_STATE}, without regard to conflict-of-laws rules. Any claim that is not resolved informally must be brought in the state or
        federal courts located in {VENUE_COUNTY}, and you consent to personal jurisdiction there. Either party may instead bring a qualifying claim in
        small claims court.
      </p>
      <p>
        <strong className="text-fg">Time limit.</strong> To the extent the law allows, any claim relating to the Service must be filed within one year
        after it arises or it is permanently barred.
      </p>

      <h2>18. General</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong className="text-fg">Changes.</strong> We may update these Terms. We will change the date at the top and, for material changes, notify you
          by text message or by a notice on the Service at least 14 days before they take effect. Using the Service after that date means you accept the
          new Terms.
        </li>
        <li>
          <strong className="text-fg">Notices.</strong> We may send notices to the phone number on your account. Notices to us go to {CONTACT_EMAIL}.
        </li>
        <li>
          <strong className="text-fg">Entire agreement.</strong> These Terms and the Privacy Policy are the whole agreement between you and {BRAND} about
          the Service.
        </li>
        <li>
          <strong className="text-fg">Severability; waiver.</strong> If any part of these Terms is unenforceable, the rest still applies. Our not enforcing a
          provision is not a waiver of it.
        </li>
        <li>
          <strong className="text-fg">Assignment.</strong> You may not transfer your account or these Terms. We may assign them to a successor of the
          Service.
        </li>
        <li>
          <strong className="text-fg">Text messages.</strong> By entering your phone number you consent to receive the one-time sign-in and verification
          codes you request. Message and data rates may apply. We do not send marketing texts.
        </li>
      </ul>

      <h2 id="stars" className="scroll-mt-24">
        19. Founding Driver stars
      </h2>
      <p>
        The first 1,000 drivers whose CDL check passes are Founding Drivers. While the star program is running, Founding Drivers earn stars and can
        exchange them for items in the store on the Service. Stars are a thank-you for contributing. They are not wages, and earning them does not make
        you our employee or contractor.
      </p>
      <p>
        <strong className="text-fg">Earning.</strong> You earn 2 stars for each of your statements that is verified, if its pay period ended no more than
        28 days before you uploaded it, for no more than one statement per calendar week. You earn 1 star when a driver who signed up with your invite
        link or code has a first statement verified. If a statement is later rejected, the stars it earned, and an invite star that rested on it, are
        removed.
      </p>
      <p>
        <strong className="text-fg">Stars never depend on what you report.</strong> You earn the same for a good week and a bad one, and for a good
        rating and a bad one. Statements and ratings must be real (Section 4). Do not ask anyone to upload something untrue to earn stars.
      </p>
      <p>
        <strong className="text-fg">The store.</strong> Items, their star prices and whether they are in stock are shown in the store and can change at
        any time before you place an order. Pictures in the store are drawings of the kind of item; the item you receive may differ in brand, color or
        detail. The lowest price is 10 stars. An order uses your stars when you place it. We ship at no charge to addresses in
        the 50 United States and Washington DC. If we cannot ship an item, we cancel the order and return the stars. If an item arrives damaged or is
        not what you ordered, email us within 30 days and we will replace it or return the stars.
      </p>
      <p>
        <strong className="text-fg">Limits.</strong> Stars have no cash value, are not your property, and cannot be sold, transferred or combined
        between accounts. One account per driver. We may remove stars, cancel orders and close accounts where stars were obtained with fake, duplicate
        or altered statements, fake accounts, or by inviting yourself. You are responsible for any tax on items you receive.
      </p>
      <p>
        <strong className="text-fg">Changes.</strong> We may change, pause or end the star program. If we end it, we will say so on the Service and you
        will have at least 30 days to use the stars you hold. Closing your account ends your stars.
      </p>

      <h2>20. Contact</h2>
      <p>
        {LEGAL_ENTITY}
        <br />
        {CONTACT_EMAIL}
        <br />
        Carrier disputes: {DISPUTES_EMAIL}
      </p>
    </DocPage>
  );
}
