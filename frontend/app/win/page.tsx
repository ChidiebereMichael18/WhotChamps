import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Logo from "../../components/Logo";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://whotchamps.vercel.app");

type Props = {
  searchParams: Promise<{ name?: string; pts?: string }>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const winner = (sp.name || "Champion").trim().slice(0, 16);
  const rawPts = Number(sp.pts || 0);
  const pts = Number.isFinite(rawPts) && rawPts > 0 && rawPts <= 10 ? Math.floor(rawPts) : 0;
  const ogUrl = `${SITE_URL}/api/og?winner=${encodeURIComponent(winner)}${pts ? `&pts=${pts}` : ""}`;
  const title = `${winner} just won on Whot Champions!`;
  const description = pts
    ? `${winner} checked up (+${pts} pts) on Whot Champions! Think you can beat them? Play free now.`
    : `${winner} just checked up on Whot Champions! Think you can beat them? Play free now.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/win?name=${encodeURIComponent(winner)}${pts ? `&pts=${pts}` : ""}`,
      images: [{ url: ogUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

async function WinContent({ searchParams }: Props) {
  const sp = await searchParams;
  const winner = (sp.name || "Champion").trim().slice(0, 16);
  const rawPts = Number(sp.pts || 0);
  const pts = Number.isFinite(rawPts) && rawPts > 0 && rawPts <= 10 ? Math.floor(rawPts) : 0;

  return (
    <div className="winner-card winner-you" style={{ maxWidth: 460 }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
        <Logo size={54} />
      </div>
      <div className="winner-crown">🏆</div>
      <div className="winner-eyebrow">CHECK UP! YOU WON!</div>
      <h1 className="winner-title">{winner} takes the crown!</h1>
      {pts > 0 && (
        <div className="points-burst">+{pts} {pts === 1 ? "point" : "points"} on leaderboard</div>
      )}
      <p className="loss-sub">Think you can beat {winner}? Jump into a live match now.</p>
      <Link href="/" className="btn btn-primary" style={{ display: "inline-block", textDecoration: "none" }}>
        ⚔️ Play Whot Champions
      </Link>
    </div>
  );
}

export default function WinPage({ searchParams }: Props) {
  return (
    <main className="app-shell" style={{ minHeight: "88vh", display: "grid", placeItems: "center" }}>
      <Suspense fallback={<div className="winner-card winner-you" style={{ maxWidth: 460 }}>Loading...</div>}>
        <WinContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
