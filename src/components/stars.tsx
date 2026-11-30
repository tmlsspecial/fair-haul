import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/db/schema";
import { photoPath } from "@/lib/stars";

/** The star used for the program everywhere. It is the same one on the Founding Driver badge. */
export function Star({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`inline-block flex-none ${className}`}>
      <path d="M12 2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 16.9 6.1 20.1l1.3-6.6L2.5 8.9l6.6-.8z" style={{ fill: "var(--accent)" }} />
    </svg>
  );
}

/** "15 stars" with the star drawn, and the words still there for a screen reader. */
export function Stars({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <Star size={15} />
      <span className="num font-bold">{n.toLocaleString("en-US")}</span>
      <span className="sr-only">{n === 1 ? "star" : "stars"}</span>
    </span>
  );
}

/** A plain line drawing for each kind of gear: the picture of an item that has none of its own. */
function KindArt({ kind, px }: { kind: string; px: number }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width={px} height={px} viewBox="0 0 32 32">
      {kind === "wear" ? (
        <path {...common} d="M5 20a11 11 0 0 1 22 0M5 20h22l3 3H2zM16 9v2" />
      ) : kind === "load" ? (
        <path {...common} d="M3 12h14v8H3zM17 16h6a4 4 0 0 1 4 4v1a3 3 0 0 1-6 0M7 12v8M11 12v8" />
      ) : kind === "cab" ? (
        <path {...common} d="M16 5a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM16 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5.5 13.5 13 16M26.5 13.5 19 16M16 19v8" />
      ) : (
        <path {...common} d="M16 5a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM16 16l5-6M9 16h1.5M21.5 16H23M16 9v1.5M11 11l1 1" />
      )}
    </svg>
  );
}

const ART_BOX = { sm: "h-11 w-11 rounded-xl", md: "h-[76px] w-[76px] rounded-2xl", lg: "h-32 w-32 rounded-[28px]" } as const;
const ART_PX = { sm: 44, md: 76, lg: 128 } as const;

/**
 * The picture of an item. Each of the owner's 12 picks has a drawing in public/store (the kind of item, not a
 * photo of a particular product); a photo of the real item can take its place and then fills the tile.
 * An item with no picture, such as one the owner adds himself, gets the plain drawing for its kind.
 * The item's name is always written next to the picture, so the picture itself says nothing to a screen reader.
 */
export function GearArt({ product, size = "md" }: { product: { kind: string; photo: string | null }; size?: "sm" | "md" | "lg" }) {
  const src = photoPath(product.photo);
  const drawing = Boolean(src?.endsWith(".svg"));
  return (
    <span className={`flex flex-none items-center justify-center overflow-hidden bg-card-2 text-soft ${ART_BOX[size]}`} aria-hidden="true">
      {src ? (
        <Image
          src={src}
          alt=""
          width={ART_PX[size]}
          height={ART_PX[size]}
          unoptimized={drawing}
          loading={drawing ? "eager" : "lazy"} // a drawing is under 1 KB, so it comes with the page; a photo waits until it is scrolled to
          className={drawing ? "h-[82%] w-[82%]" : "h-full w-full object-cover"}
        />
      ) : (
        <KindArt kind={product.kind} px={Math.round(ART_PX[size] * 0.52)} />
      )}
    </span>
  );
}

/**
 * One item in the store. What the button says depends on the one thing in the way, if anything:
 * the store not being open yet, the item being sold out, or the driver being some stars short.
 */
export function GearCard({ product, balance, canOrder, storeOpen }: { product: Product & { stars: number }; balance: number | null; canOrder: boolean; storeOpen: boolean }) {
  const soldOut = product.stock !== null && product.stock <= 0;
  const short = balance === null ? null : Math.max(product.stars - balance, 0);
  return (
    <li className="card flex items-center gap-3.5 p-3.5">
      <GearArt product={product} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="text-[15.5px] font-semibold leading-snug text-fg [overflow-wrap:anywhere]">{product.name}</div>
        <div className="text-[13.5px] leading-snug text-muted">{product.blurb}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-fg">
          <Stars n={product.stars} />
          {soldOut ? (
            <span className="text-[13.5px] text-muted">Out for now</span>
          ) : canOrder && short === 0 ? (
            <Link href={`/stars/${product.slug}`} className="tap font-semibold" aria-label={`Get it: ${product.name}`}>
              Get it
            </Link>
          ) : short !== null && short > 0 ? (
            <span className="text-[13.5px] text-muted">{short === 1 ? "1 more star" : `${short} more stars`}</span>
          ) : balance !== null && !storeOpen ? (
            <span className="text-[13.5px] text-muted">Store opens soon</span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

type Earned = { earned: number; why?: "too_old" | "week_done" | "waiting" | "none" };

/**
 * Shown right after an upload, which is when a driver most wants to know what it got them.
 * Says what this statement earned, or the plain reason it earned nothing. `next` is the line from nextLine().
 */
export function StarsEarned({ result, balance, perStatement, next }: { result: Earned; balance: number; perStatement: number; next: string | null }) {
  if (result.earned === 0 && (!result.why || result.why === "none")) return null;
  const title =
    result.earned > 0
      ? `+${result.earned} stars`
      : result.why === "waiting"
        ? `${perStatement} stars waiting`
        : "No stars for this one";
  const text =
    result.earned > 0
      ? `You have ${balance}. ${next ?? "You can get anything in the store."}`
      : result.why === "waiting"
        ? "They land as soon as this statement has been checked."
        : result.why === "too_old"
          ? "Stars are for statements from the last 4 pay weeks."
          : "You already earned stars for that week. One statement a week earns.";
  return (
    <section className="card flex items-start gap-4 p-5" aria-label="Stars">
      <Star size={30} className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="font-display text-[19px] font-bold text-fg">{title}</h2>
        <p className="text-[14.5px] leading-normal text-soft">{text}</p>
        <Link href="/stars" className="tap mt-1 self-start text-[15px] font-semibold">
          See the gear
        </Link>
      </div>
    </section>
  );
}
