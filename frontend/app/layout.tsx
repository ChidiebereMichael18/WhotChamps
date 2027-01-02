import type { Metadata, Viewport } from "next";
import BuiltByBadge from "../components/BuiltByBadge";
import "./globals.css";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://whotchamps.vercel.app");

export const viewport: Viewport = {
  themeColor: "#ffc61a",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Whot Champions — Play Nigerian Whot Card Game Online",
    template: "%s | Whot Champions",
  },
  description:
    "Play classic Nigerian Whot card game online free! Create private multiplayer rooms with friends, challenge Easy, Hard & Impossible AI, customize house rules (Pick Two, Pick Three, Suspension, Hold On, Defend & Stack), enjoy Naija music, and climb the ranked leaderboard.",
  applicationName: "Whot Champions",
  keywords: [
    "Whot",
    "Whot card game",
    "Nigerian Whot",
    "play Whot online",
    "Whot multiplayer",
    "Naija card game",
    "free Whot game",
    "Whot Champions",
    "African card game",
    "Whot AI",
  ],
  authors: [{ name: "Whot Champions" }],
  creator: "Whot Champions",
  publisher: "Whot Champions",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "/",
    siteName: "Whot Champions",
    title: "Whot Champions — Play Nigerian Whot Card Game Online",
    description:
      "Challenge friends in real-time multiplayer or test your skills against Easy, Hard & Impossible AI with custom house rules, voice callouts, Naija music, and ranked leaderboards.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Whot Champions — Nigerian Whot Card Game",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Whot Champions — Play Nigerian Whot Online",
    description:
      "Multiplayer Nigerian Whot with custom rules, smart AI, real Naija freebeats, voice callouts, and leaderboards.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "VideoGame",
  name: "Whot Champions",
  url: SITE_URL,
  description:
    "Play classic Nigerian Whot online with real-time multiplayer rooms, customizable house rules, Easy/Hard/Impossible AI, Naija background music, and ranked leaderboards.",
  genre: ["Card Game", "Multiplayer", "Strategy"],
  playMode: ["SinglePlayer", "MultiPlayer"],
  numberOfPlayers: {
    "@type": "QuantitativeValue",
    minValue: 2,
    maxValue: 4,
  },
  operatingSystem: "Any (Web Browser)",
  applicationCategory: "Game",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <BuiltByBadge />
      </body>
    </html>
  );
}
