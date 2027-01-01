import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Whot Champions",
    short_name: "Whot Champs",
    description:
      "Play classic Nigerian Whot card game online with multiplayer rooms, smart AI, custom house rules, and ranked leaderboards.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffc61a",
    theme_color: "#8c1d2c",
    icons: [
      {
        src: "/logo.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
