import { randomInt } from "crypto";

export const SHAPES = ["circle", "triangle", "cross", "square", "star"] as const;
export const DIFFICULTIES = ["easy", "hard", "impossible"] as const;
export type Shape = (typeof SHAPES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];
export type Card = { s: Shape | "whot"; n: number };
export type Seat = {
  id: string;
  name: string;
  bot: boolean;
  hand: Card[];
  avatar?: string;
  difficulty?: Difficulty;
  userId?: string;
  sessionId?: string;
  connected?: boolean;
  reconnectTimer?: NodeJS.Timeout;
};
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

export function sanitizeRules(raw: unknown, base: Rules = DEFAULT_RULES): Rules {
  if (!raw || typeof raw !== "object") return { ...base };
  const input = raw as Partial<Record<keyof Rules, unknown>>;
  const bool = (key: "holdOn" | "pickTwo" | "pickThree" | "suspension" | "generalMarket" | "defend") =>
    typeof input[key] === "boolean" ? (input[key] as boolean) : base[key];
  const rawCards = Number(input.startCards);
  const startCards = Number.isInteger(rawCards) && rawCards >= 4 && rawCards <= 7 ? rawCards : base.startCards;
  const defendMode: DefendMode = input.defendMode === "block" || input.defendMode === "stack"
    ? input.defendMode
    : (base.defendMode ?? "stack");
  return {
    holdOn: bool("holdOn"),
    pickTwo: bool("pickTwo"),
    pickThree: bool("pickThree"),
    suspension: bool("suspension"),
    generalMarket: bool("generalMarket"),
    defend: bool("defend"),
    defendMode,
    startCards,
  };
}

export type Room = {
  code: string; open: boolean; started: boolean; players: Seat[];
  deck: Card[]; pile: Card[]; turn: number; need: Shape | null;
  pick: number; pickCard?: 2 | 5 | null; rules?: Rules;
  log: string; winner: string | null; lastPoints?: number;
  turnSeconds?: number; turnEndsAt?: number | null;
  paused?: boolean; pausedRemainingMs?: number | null;
  matchEndsAt?: number | null;
  mode?: "ai" | "multiplayer" | "random" | "stake";
  stake?: number;
  pot?: number;
  lockedUserIds?: string[];
  lastPayout?: number;
  timer?: NodeJS.Timeout; turnTimer?: NodeJS.Timeout; matchTimer?: NodeJS.Timeout;
};

const getRules = (r: Room): Rules => r.rules ?? DEFAULT_RULES;

const round = [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14];
const boxed = [1, 2, 3, 5, 7, 10, 11, 13, 14];
const NUMS: Record<Shape, number[]> = { circle: round, triangle: round, cross: boxed, square: boxed, star: [1, 2, 3, 4, 5, 7, 8] };

function shuffle(cards: Card[]) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export const top = (r: Room) => r.pile[r.pile.length - 1];
export const fits = (r: Room, c: Card) => {
  const current = top(r);
  if (!current) return false;
  const rules = getRules(r);
  if (r.pick > 0) {
    return Boolean(rules.defend && r.pickCard && c.n === r.pickCard);
  }
  return c.n === 20 || (r.need ? c.s === r.need : c.s === current.s || c.n === current.n);
};

function draw(r: Room, p: Seat, count: number): number {
  let drawn = 0;
  while (drawn < count) {
    if (!r.deck.length && r.pile.length > 1) {
      const last = r.pile.pop()!;
      r.deck = shuffle(r.pile);
      r.pile = [last];
    }
    const card = r.deck.pop();
    if (!card) break;
    p.hand.push(card);
    drawn++;
  }
  return drawn;
}

const next = (r: Room, steps = 1) => { r.turn = (r.turn + steps) % r.players.length; };

function isActiveSpecial(rules: Rules, n: number): boolean {
  if (n === 20) return true;
  if (n === 1) return rules.holdOn;
  if (n === 2) return rules.pickTwo;
  if (n === 5) return rules.pickThree;
  if (n === 8) return rules.suspension;
  if (n === 14) return rules.generalMarket;
  return false;
}

export function start(r: Room): boolean {
  if (r.players.length < 2) return false;
  clearTimeout(r.timer);
  clearTimeout(r.turnTimer);
  clearTimeout(r.matchTimer);
  const rules = getRules(r);
  r.rules = rules;
  const cards: Card[] = SHAPES.flatMap((s) => NUMS[s].map((n) => ({ s, n })));
  for (let i = 0; i < 5; i++) cards.push({ s: "whot", n: 20 });
  r.deck = shuffle(cards);
  r.players.forEach((p) => { p.hand = []; draw(r, p, rules.startCards); });
  const idx = r.deck.findIndex((c) => !isActiveSpecial(rules, c.n));
  r.pile = r.deck.splice(idx >= 0 ? idx : 0, 1);
  Object.assign(r, { turn: 0, need: null, pick: 0, pickCard: null, paused: false, pausedRemainingMs: null, matchEndsAt: null, winner: null, lastPoints: undefined, lastPayout: undefined, started: true, log: "Game don start." });
  return true;
}

/** Returns the winner's seat if this move ended the game. */
export function play(r: Room, p: Seat, i: number, shape?: Shape): Seat | undefined {
  if (!r.started || r.players[r.turn] !== p) return;
  if (!Number.isInteger(i) || i < 0 || i >= p.hand.length) return;
  const c = p.hand[i];
  if (!c || !fits(r, c)) return;
  if (c.n === 20 && (!shape || !SHAPES.includes(shape))) return;
  const rules = getRules(r);
  const wasDefending = r.pick > 0;
  p.hand.splice(i, 1);
  r.pile.push(c);
  r.need = c.n === 20 ? shape! : null;
  r.log = `${p.name} played ${c.s} ${c.n}`;
  if (!p.hand.length) {
    clearTimeout(r.timer);
    clearTimeout(r.turnTimer);
    Object.assign(r, { started: false, winner: p.name, pick: 0, pickCard: null, need: null, turnEndsAt: null, paused: false, pausedRemainingMs: null, log: `${p.name} don check up!` });
    return p;
  }
  if (c.n === 1 && rules.holdOn) {
    r.pickCard = null;
    r.log += ". Hold on!";
  } else if (c.n === 14 && rules.generalMarket) {
    r.pickCard = null;
    r.players.filter((x) => x !== p).forEach((x) => draw(r, x, 1));
    r.log += ". General market!";
  } else if (c.n === 8 && rules.suspension) {
    r.pickCard = null;
    r.log += ". Suspension!";
    next(r, 2);
  } else if (c.n === 2 && rules.pickTwo) {
    if (wasDefending && rules.defendMode === "block" && r.players.length === 2) {
      r.pick = 0;
      r.pickCard = null;
      r.log += ". Blocked!";
    } else {
      r.pick = wasDefending ? r.pick + 2 : 2;
      r.pickCard = 2;
      r.log += wasDefending ? `. Defended! Pick ${r.pick}!` : ". Pick two!";
    }
    next(r);
  } else if (c.n === 5 && rules.pickThree) {
    if (wasDefending && rules.defendMode === "block" && r.players.length === 2) {
      r.pick = 0;
      r.pickCard = null;
      r.log += ". Blocked!";
    } else {
      r.pick = wasDefending ? r.pick + 3 : 3;
      r.pickCard = 5;
      r.log += wasDefending ? `. Defended! Pick ${r.pick}!` : ". Pick three!";
    }
    next(r);
  } else {
    r.pickCard = null;
    if (c.n === 20) r.log += `. I need ${shape}.`;
    next(r);
  }
}

export function market(r: Room, p: Seat): boolean {
  if (!r.started || r.players[r.turn] !== p) return false;
  const count = r.pick || 1;
  const drawn = draw(r, p, count);
  r.pick = 0;
  r.pickCard = null;
  r.log = drawn > 0
    ? `${p.name} picked ${drawn} from market`
    : `${p.name} passed (market empty)`;
  next(r);
  return true;
}

export type BotMove = { index: number; shape?: Shape };

function cardFitsState(rules: Rules, topCard: Card, need: Shape | null, pick: number, pickCard: 2 | 5 | null, c: Card): boolean {
  if (pick > 0) return Boolean(rules.defend && pickCard && c.n === pickCard);
  return c.n === 20 || (need ? c.s === need : c.s === topCard.s || c.n === topCard.n);
}

function bestShapeForHand(rules: Rules, hand: Card[], ignoreIndex: number): Shape {
  const weights: Record<Shape, number> = { circle: 0, triangle: 0, cross: 0, square: 0, star: 0 };
  hand.forEach((c, idx) => {
    if (idx === ignoreIndex || c.s === "whot") return;
    weights[c.s] += isActiveSpecial(rules, c.n) ? 1.5 : 1;
  });
  return [...SHAPES].sort((a, b) => weights[b] - weights[a])[0];
}

function keepsTurn(rules: Rules, c: Card, playerCount: number): boolean {
  return (c.n === 1 && rules.holdOn)
    || (c.n === 14 && rules.generalMarket)
    || (c.n === 8 && rules.suspension && playerCount === 2);
}

function canChainWin(rules: Rules, hand: Card[], topCard: Card, need: Shape | null, playerCount: number, depth: number): boolean {
  if (!hand.length) return true;
  if (depth <= 0) return false;
  for (let i = 0; i < hand.length; i++) {
    const c = hand[i];
    if (!cardFitsState(rules, topCard, need, 0, null, c)) continue;
    const rest = hand.filter((_, idx) => idx !== i);
    if (!rest.length) return true;
    if (!keepsTurn(rules, c, playerCount)) continue;
    if (canChainWin(rules, rest, c, null, playerCount, depth - 1)) return true;
  }
  return false;
}

function scoreHardMove(r: Room, p: Seat, i: number, shape?: Shape): number {
  const rules = getRules(r);
  const c = p.hand[i];
  const rest = p.hand.filter((_, idx) => idx !== i);
  if (!rest.length) return 10000;

  const opponents = r.players.filter((x) => x !== p);
  const minOppCards = Math.min(...opponents.map((x) => x.hand.length));
  const nextOpp = r.players[(r.turn + 1) % r.players.length];
  let score = 0;

  // Prefer keeping Whot cards as finishers / emergency outs
  if (c.n === 20) score -= minOppCards <= 2 ? 10 : 42;

  // Tempo & attack cards (only when enabled by rules!)
  if (c.n === 5 && rules.pickThree) score += nextOpp.hand.length <= 2 ? 95 : 42;
  else if (c.n === 2 && rules.pickTwo) score += nextOpp.hand.length <= 2 ? 80 : 34;
  else if (c.n === 14 && rules.generalMarket) score += minOppCards <= 2 ? 72 : 36;
  else if (c.n === 1 && rules.holdOn) score += 32;
  else if (c.n === 8 && rules.suspension) score += r.players.length === 2 ? 32 : 24;

  // Follow-up potential on our remaining hand
  const nextNeed = c.n === 20 ? shape ?? null : null;
  if (keepsTurn(rules, c, r.players.length)) {
    const followUps = rest.filter((x) => cardFitsState(rules, c, nextNeed, 0, null, x));
    score += followUps.length > 0 ? 45 : -10;
  } else {
    const sameSuit = c.s === "whot" ? (nextNeed ? rest.filter((x) => x.s === nextNeed).length : 0)
      : rest.filter((x) => x.s === c.s).length;
    score += sameSuit * 8;
  }

  // Slight tie-breaker to shed higher non-special numbers first
  if (!isActiveSpecial(rules, c.n)) score += c.n * 0.5;
  return score;
}

function scoreImpossibleMove(r: Room, p: Seat, i: number, shape?: Shape): number {
  const rules = getRules(r);
  const c = p.hand[i];
  const rest = p.hand.filter((_, idx) => idx !== i);
  if (!rest.length) return 100000;

  const nPlayers = r.players.length;
  const nextNeed = c.n === 20 ? shape ?? null : null;
  const sameTurn = keepsTurn(rules, c, nPlayers);
  const nextStep = c.n === 8 && rules.suspension ? 2 : 1;
  const nextTurnIdx = sameTurn ? r.turn : (r.turn + nextStep) % nPlayers;
  const nextSeat = r.players[nextTurnIdx];
  const wasDefending = r.pick > 0;
  const nextPick = c.n === 2 && rules.pickTwo ? (wasDefending ? r.pick + 2 : 2)
    : c.n === 5 && rules.pickThree ? (wasDefending ? r.pick + 3 : 3)
    : 0;
  const nextPickCard: 2 | 5 | null = c.n === 2 && rules.pickTwo ? 2 : c.n === 5 && rules.pickThree ? 5 : null;

  let score = 0;

  // Guaranteed multi-card winning chain
  if (sameTurn && canChainWin(rules, rest, c, nextNeed, nPlayers, 4)) {
    return 90000;
  }

  // Penalize wasting Whot early unless strategic
  if (c.n === 20) score -= 28;

  // Exact evaluation of the opponent who moves next
  if (!sameTurn) {
    const oppPlayable = nextSeat.hand.filter((oc) => cardFitsState(rules, c, nextNeed, nextPick, nextPickCard, oc));
    const oppCanWin = oppPlayable.length > 0 && nextSeat.hand.length === 1;

    if (oppCanWin) score -= 50000;

    if (nextPick > 0) {
      if (rules.defend && oppPlayable.length > 0) {
        // Opponent can defend & bounce the stacked penalty back!
        score -= 40;
      } else {
        // Unblockable draw penalty
        score += nextPick >= 3 ? 170 : 140;
        if (nextSeat.hand.length <= 2) score += 120;
      }
    } else if (oppPlayable.length === 0) {
      // Full lockout — force opponent to market!
      score += 210;
      if (nextSeat.hand.length <= 2) score += 110;
    } else {
      // Minimize opponent options and avoid feeding their Whot/power threats
      score -= oppPlayable.length * 22;
      const oppPower = oppPlayable.filter((oc) => oc.n !== 20 && isActiveSpecial(rules, oc.n)).length;
      score -= oppPower * 18;
      if (nextSeat.hand.length <= 2) score -= 90;
    }

    // If nextSeat is threatening to check up, prioritize cards that disrupt them
    const nonWhotPlayable = oppPlayable.filter((oc) => oc.n !== 20).length;
    score -= nonWhotPlayable * 10;
  } else {
    // Tempo chain bonus
    const followUps = rest.filter((x) => cardFitsState(rules, c, nextNeed, 0, null, x));
    score += followUps.length > 0 ? 115 + followUps.length * 14 : -15;
    if (c.n === 14 && rules.generalMarket) {
      const oppDanger = r.players.filter((x) => x !== p && x.hand.length <= 2).length;
      score += 65 + oppDanger * 50;
    }
  }

  // Own hand shape synergy
  const targetShape = c.s === "whot" ? nextNeed : c.s;
  if (targetShape) {
    const suitCount = rest.filter((x) => x.s === targetShape).length;
    score += suitCount * 15;
  }
  const restWhots = rest.filter((x) => x.n === 20).length;
  score += restWhots * 12;

  if (!isActiveSpecial(rules, c.n)) score += c.n * 0.4;
  return score;
}

export function chooseBotMove(r: Room, p: Seat): BotMove | null {
  if (!r.started || r.players[r.turn] !== p) return null;
  const rules = getRules(r);
  const playable = p.hand
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => fits(r, card));
  if (!playable.length) return null;

  const difficulty: Difficulty = p.difficulty ?? "hard";

  if (difficulty === "easy") {
    const nonWhot = playable.filter((x) => x.card.n !== 20);
    const pool = nonWhot.length ? nonWhot : playable;
    const choice = pool[randomInt(pool.length)];
    if (choice.card.n === 20) {
      return { index: choice.index, shape: SHAPES[randomInt(SHAPES.length)] };
    }
    return { index: choice.index };
  }

  let best: BotMove | null = null;
  let bestScore = -Infinity;

  for (const { card, index } of playable) {
    const candidateShapes: (Shape | undefined)[] =
      card.n === 20
        ? difficulty === "impossible"
          ? [...SHAPES]
          : [bestShapeForHand(rules, p.hand, index)]
        : [undefined];

    for (const shape of candidateShapes) {
      const score = difficulty === "impossible"
        ? scoreImpossibleMove(r, p, index, shape)
        : scoreHardMove(r, p, index, shape);
      if (score > bestScore) {
        bestScore = score;
        best = shape ? { index, shape } : { index };
      }
    }
  }

  return best;
}
