import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { loadNumbers } from "@/lib/visits";
import { pct } from "@/lib/visit-rules";
import { plural } from "@/lib/stats";
import { adminLogout } from "../actions";

export const metadata = { title: "Numbers" };
export const dynamic = "force-dynamic";

const WINDOWS = [7, 28];

/** How a stored label reads on the page. Labels typed into a link (?ref=...) are shown as typed. */
const SOURCE_NAMES: Record<string, string> = {
  direct: "Direct",
  unknown: "Not recorded",
  other: "Other",
  invite: "Driver invite",
  share: "Shared by a driver",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  reddit: "Reddit",
  linkedin: "LinkedIn",
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  yahoo: "Yahoo",
  chatgpt: "ChatGPT",
  perplexity: "Perplexity",
  claude: "Claude",
  x: "X",
};
const sourceName = (source: string) => SOURCE_NAMES[source] ?? source;

const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/rankings": "Rankings",
  "/search": "Carrier search",
  "/carriers/:id": "A carrier page",
  "/signup": "Sign-up",
  "/upload": "Upload",
  "/me": "My pay",
  "/for-carriers": "For carriers",
  "/terms": "Terms",
  "/privacy": "Privacy",
  "/disputes": "Disputes",
  "/other": "Another page",
};

const count = (n: number) => n.toLocaleString("en-US");
const share = (part: number, whole: number) => {
  const p = pct(part, whole);
  return p === null ? null : `${p}%`;
};
const dayName = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

type Cell = string | number | null;

/** A plain data table. First column is the row's name; every other column is a right-aligned figure. */
function Table({ caption, head, rows }: { caption: string; head: string[]; rows: Cell[][] }) {
  return (
    <table className="w-full border-collapse text-[15px]">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={h} scope="col" className={`pb-2 text-[12.5px] font-medium text-muted ${i === 0 ? "pr-2 text-left" : "pl-3 text-right"}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={String(row[0])} className="border-t border-line">
            {row.map((cell, i) =>
              i === 0 ? (
                <th key={i} scope="row" className="py-3 pr-2 text-left font-semibold [overflow-wrap:anywhere]">
                  {cell}
                </th>
              ) : (
                <td key={i} className="py-3 pl-3 text-right tabular-nums">
                  {cell === null ? "—" : typeof cell === "number" ? count(cell) : cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Section({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
      {note ? <p className="max-w-[68ch] text-sm leading-relaxed text-muted">{note}</p> : null}
    </section>
  );
}

export default async function NumbersPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const session = await getSession();
  if (!session.admin) redirect("/admin/login");

  const { days: asked } = await searchParams;
  const days = asked === "28" ? 28 : 7;
  const n = await loadNumbers(days);
  const today = n.days[n.days.length - 1];

  const h = await headers();
  const site = `https://${h.get("x-forwarded-host") ?? h.get("host") ?? "your-site"}`;
  const nothingYet = n.countingSince === null && n.signups === 0;

  return (
    <main className="mx-auto flex max-w-[860px] flex-col gap-10 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">Numbers</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin" className="btn-secondary !min-h-11 !text-sm">
            Review queue
          </Link>
          <form action={adminLogout}>
            <button className="btn-secondary !min-h-11 !text-sm">Log out</button>
          </form>
        </div>
      </div>

      <div className="-mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <nav aria-label="Time window" className="inline-flex gap-1 rounded-full border border-line bg-card-2/70 p-1">
          {WINDOWS.map((w) => (
            <Link
              key={w}
              href={`/admin/numbers?days=${w}`}
              aria-current={w === days ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold no-underline transition-colors duration-150 md:min-h-9 ${
                w === days ? "bg-card text-fg shadow-[0_1px_3px_var(--shadow)]" : "text-muted hover:text-fg"
              }`}
            >
              {w} days
            </Link>
          ))}
        </nav>
        <p className="text-sm text-muted">
          {dayName(n.days[0])} to today, Central Time. Today is still filling in.
        </p>
      </div>

      {nothingYet ? (
        <section className="flex max-w-[68ch] flex-col gap-3">
          <h2 className="text-xl font-bold">Nothing counted yet</h2>
          <p className="leading-relaxed text-soft">
            Counting starts with the first visit after this page went live. To test it, open the site in a private window or on your phone. Your own
            visits are left out on any browser that is logged in here, so this browser won&apos;t show up.
          </p>
        </section>
      ) : (
        <>
          <Section
            title="From visit to account"
            note={
              <>
                Visits here are by people who weren&apos;t signed in. Signed-in drivers came back {plural(n.memberVisits, "time")} on top of that. A code
                request counts only for a phone number that has no account yet.
              </>
            }
          >
            <Table
              caption="Each step from a visit to a new account"
              head={["Step", "Count", "Of the step before"]}
              rows={[
                ["Visits", n.visits, null],
                ["Opened the sign-up page", n.signupViews, share(n.signupViews, n.visits)],
                ["Asked for a code", n.codeRequests, share(n.codeRequests, n.signupViews)],
                ["New accounts", n.signups, share(n.signups, n.codeRequests)],
              ]}
            />
          </Section>

          <Section
            title="After sign-up"
            note="These rows follow the drivers who created an account on these days. A driver who signed up yesterday may still upload, so the numbers keep rising after the day is over."
          >
            <Table
              caption="How far new accounts got"
              head={["Step", "Drivers", "Of new accounts"]}
              rows={[
                ["New accounts", n.signups, null],
                ["CDL verified", n.verified, share(n.verified, n.signups)],
                ["First statement in", n.uploaded, share(n.uploaded, n.signups)],
                ["Second statement in", n.uploadedTwice, share(n.uploadedTwice, n.signups)],
              ]}
            />
          </Section>

          <Section title="Day by day">
            <Table
              caption="Visits and sign-ups for each day"
              head={["Day", "Visits", "Opened sign-up", "Sign-ups"]}
              rows={n.byDay.map((d) => [d.day === today ? "Today" : dayName(d.day), d.visits, d.signupViews, d.signups])}
            />
          </Section>

          <Section
            title="Where they came from"
            note="Direct means the visit gave no sign of where it started: a typed address, a bookmark, or an untagged link in a text. Not recorded means an account was created in a browser that sent no label."
          >
            <Table
              caption="Visits and sign-ups by where the visit came from"
              head={["Source", "Visits", "Sign-ups", "Rate", "Uploaded"]}
              rows={n.bySource.map((s) => [sourceName(s.source), s.visits, s.signups, share(s.signups, s.visits), s.uploaded])}
            />
          </Section>

          {n.byCampaign.length ? (
            <Section title="Tagged links">
              <Table
                caption="Visits and sign-ups for links tagged with a detail"
                head={["Link", "Visits", "Sign-ups"]}
                rows={n.byCampaign.map((c) => [`${sourceName(c.source)} · ${c.campaign}`, c.visits, c.signups])}
              />
            </Section>
          ) : null}

          {n.byLanding.length ? (
            <Section title="First page they saw">
              <Table caption="Visits by the first page seen" head={["Page", "Visits"]} rows={n.byLanding.map((l) => [PAGE_NAMES[l.landing] ?? l.landing, l.visits])} />
            </Section>
          ) : null}
        </>
      )}

      <Section title="Tag your links">
        <p className="max-w-[68ch] leading-relaxed text-soft">
          Links opened inside Instagram, Facebook or TikTok are recognized on their own. For everything else (a flyer, a QR code, a text, a forum post),
          add <code className="font-mono text-[14px]">?ref=</code> and a word of your choice to the end of the link. That word shows up under
          &quot;Where they came from.&quot; Add a dot and a second word to tell two flyers apart.
        </p>
        <ul className="flex flex-col gap-2 font-mono text-[14px] text-soft [overflow-wrap:anywhere]">
          <li>{site}/?ref=flyer</li>
          <li>{site}/?ref=flyer.joliet</li>
          <li>{site}/rankings?ref=podcast</li>
        </ul>
      </Section>

      <p className="max-w-[68ch] text-xs leading-relaxed text-muted">
        A visit is one browser tab opening the site. Bots, demo accounts and your own visits on a browser logged in here are left out. Only daily totals
        are stored: no visitor is identified and no IP address is kept.
        {n.countingSince ? ` Counting started ${dayName(n.countingSince)}.` : ""}
      </p>
    </main>
  );
}
