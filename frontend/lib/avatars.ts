export type AvatarPreset = {
  id: string;
  label: string;
  bgFrom: string;
  bgTo: string;
};

export const PLAYER_AVATARS: AvatarPreset[] = [
  { id: "crown", label: "Royal Ace", bgFrom: "#a41e35", bgTo: "#5b0b18" },
  { id: "lion", label: "Goldie", bgFrom: "#f59e0b", bgTo: "#b45309" },
  { id: "fire", label: "Blaze", bgFrom: "#f97316", bgTo: "#b91c1c" },
  { id: "bolt", label: "Spark", bgFrom: "#3b82f6", bgTo: "#1e3a8a" },
  { id: "star", label: "Nova", bgFrom: "#a855f7", bgTo: "#4c1d95" },
  { id: "tiger", label: "Koda", bgFrom: "#14b8a6", bgTo: "#0f766e" },
  { id: "eagle", label: "Shade", bgFrom: "#475569", bgTo: "#0f172a" },
  { id: "gem", label: "Luna", bgFrom: "#0ea5e9", bgTo: "#0369a1" },
];

const BOT_AVATARS: Record<string, AvatarPreset> = {
  sprout: { id: "sprout", label: "Easy Bot", bgFrom: "#22c55e", bgTo: "#14532d" },
  robot: { id: "robot", label: "Hard Bot", bgFrom: "#fb923c", bgTo: "#7c2d12" },
  skull: { id: "skull", label: "Impossible Bot", bgFrom: "#ef4444", bgTo: "#18181b" },
};

const ALL_MAP = new Map<string, AvatarPreset>([
  ...PLAYER_AVATARS.map((a) => [a.id, a] as const),
  ...Object.entries(BOT_AVATARS),
]);

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function resolveAvatar(avatarId?: string, name = "Player"): AvatarPreset {
  if (avatarId && ALL_MAP.has(avatarId)) {
    return ALL_MAP.get(avatarId)!;
  }
  return PLAYER_AVATARS[hashName(name.trim().toLowerCase() || "player") % PLAYER_AVATARS.length];
}
