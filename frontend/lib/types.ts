export type Shape = "circle" | "triangle" | "cross" | "square" | "star";
export type Difficulty = "easy" | "hard" | "impossible";
export type Card = { s: Shape | "whot"; n: number };

export type DefendMode = "stack" | "block";

export type Rules = {
  holdOn: boolean;
  pickTwo: boolean;
  pickThree: boolean;
  suspension: boolean;
  generalMarket: boolean;
  defend: boolean;
  defendMode?: DefendMode;
  startCards: number;
};

export const DEFAULT_RULES: Rules = {
  holdOn: true,
  pickTwo: true,
  pickThree: true,
  suspension: true,
  generalMarket: true,
  defend: false,
  defendMode: "stack",
  startCards: 5,
};

export type RuleToggleKey = Exclude<keyof Rules, "startCards" | "defendMode">;

export const RULE_META: { key: RuleToggleKey; code: string; label: string; desc: string }[] = [
  { key: "holdOn", code: "1", label: "Hold On", desc: "Play again" },
  { key: "pickTwo", code: "2", label: "Pick Two", desc: "Next draws 2" },
  { key: "pickThree", code: "5", label: "Pick Three", desc: "Next draws 3" },
  { key: "suspension", code: "8", label: "Suspension", desc: "Skip next player" },
  { key: "generalMarket", code: "14", label: "General Market", desc: "Others draw 1" },
  { key: "defend", code: "2/5", label: "Defend & Stack", desc: "Block 2 w/ 2, 5 w/ 5" },
];

export type PlayerInfo = {
  name: string;
  cards: number;
  bot?: boolean;
  offline?: boolean;
  avatar?: string;
  difficulty?: Difficulty | null;
};

export type State = {
  code: string;
  me: number;
  started: boolean;
  turn: number;
  need: Shape | null;
  pick: number;
  pickCard?: 2 | 5 | null;
  rules: Rules;
  ranked?: boolean;
  canPause?: boolean;
  paused?: boolean;
  stake?: number;
  pot?: number;
  lastPayout?: number;
  matchmaking?: boolean;
  matchEndsAt?: number | null;
  turnSeconds?: number;
  turnEndsAt?: number | null;
  pausedRemainingMs?: number | null;
  log: string;
  winner: string | null;
  top: Card | null;
  deckCount: number;
  pileCount: number;
  lastPoints: number | null;
  players: PlayerInfo[];
  hand: Card[];
  ok: boolean[];
};

export type Leader = {
  name: string;
  avatar?: string;
  points: number;
  wins: number;
};

export const SHAPES: readonly Shape[] = ["circle", "triangle", "cross", "square", "star"];

export const ICON: Record<Card["s"], string> = {
  circle: "●",
  triangle: "▲",
  cross: "✚",
  square: "■",
  star: "★",
  whot: "W",
};

export const SPECIAL_TAG: Record<number, string> = {
  1: "HOLD",
  2: "+2",
  5: "+3",
  8: "SKIP",
  14: "MKT",
  20: "WHOT",
};

export function getCardTag(n: number, rules?: Rules): string | undefined {
  if (n === 20) return "WHOT";
  const r = rules ?? DEFAULT_RULES;
  if (n === 1) return r.holdOn ? "HOLD" : undefined;
  if (n === 2) return r.pickTwo ? "+2" : undefined;
  if (n === 5) return r.pickThree ? "+3" : undefined;
  if (n === 8) return r.suspension ? "SKIP" : undefined;
  if (n === 14) return r.generalMarket ? "MKT" : undefined;
  return undefined;
}

export const STAKE_OPTIONS = [0, 250, 500, 1000, 2500] as const;

export const DIFFICULTIES: { id: Difficulty; label: string; desc: string; points: string; color: string }[] = [
  { id: "easy", label: "Easy", desc: "Chill random plays", points: "1 pt", color: "#15803d" },
  { id: "hard", label: "Hard", desc: "Smart combo plays", points: "2 pts", color: "#c2410c" },
  { id: "impossible", label: "Impossible", desc: "Reads your hand", points: "3 pts", color: "#991b1b" },
];
