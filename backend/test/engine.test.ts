import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Card, DEFAULT_RULES, Room, Seat, SHAPES, chooseBotMove, fits, market, play, sanitizeRules, start, top } from "../src/game/engine";

function makeRoom(count: number): Room {
  const players: Seat[] = Array.from({ length: count }, (_, idx) => ({
    id: `p${idx}`,
    name: `P${idx + 1}`,
    bot: false,
    hand: [],
  }));
  return {
    code: "TEST01",
    open: false,
    started: false,
    players,
    deck: [],
    pile: [],
    turn: 0,
    need: null,
    pick: 0,
    log: "",
    winner: null,
  };
}

function countAllCards(r: Room): number {
  return r.deck.length + r.pile.length + r.players.reduce((sum, p) => sum + p.hand.length, 0);
}

describe("Whot engine", () => {
  it("refuses to start with fewer than 2 players", () => {
    const r = makeRoom(1);
    assert.equal(start(r), false);
    assert.equal(r.started, false);
  });

  it("deals 54-card deck properly with non-action opening card", () => {
    for (let players = 2; players <= 4; players++) {
      const r = makeRoom(players);
      assert.equal(start(r), true);
      assert.equal(r.started, true);
      assert.equal(countAllCards(r), 54);
      assert.equal(r.pile.length, 1);
      assert.equal([1, 2, 5, 8, 14, 20].includes(top(r).n), false);
      for (const p of r.players) assert.equal(p.hand.length, 5);
    }
  });

  it("enforces turn, started state, and index validation", () => {
    const r = makeRoom(2);
    start(r);
    r.pile = [{ s: "circle", n: 4 }];
    r.players[0].hand = [{ s: "circle", n: 7 }, { s: "circle", n: 10 }];
    r.players[1].hand = [{ s: "circle", n: 3 }, { s: "circle", n: 11 }];

    // Wrong player
    assert.equal(play(r, r.players[1], 0), undefined);
    assert.equal(market(r, r.players[1]), false);
    assert.equal(r.turn, 0);

    // Invalid indices
    assert.equal(play(r, r.players[0], -1), undefined);
    assert.equal(play(r, r.players[0], 1.5), undefined);
    assert.equal(play(r, r.players[0], Number.NaN), undefined);
    assert.equal(play(r, r.players[0], 99), undefined);
    assert.equal(r.turn, 0);

    // Game not started
    r.started = false;
    assert.equal(play(r, r.players[0], 0), undefined);
    assert.equal(market(r, r.players[0]), false);
  });

  it("handles Hold On (1), Suspension (8), General Market (14)", () => {
    const r = makeRoom(3);
    start(r);
    r.deck = [{ s: "star", n: 3 }, { s: "star", n: 4 }, { s: "star", n: 7 }];
    r.pile = [{ s: "circle", n: 4 }];
    r.players[0].hand = [
      { s: "circle", n: 1 },
      { s: "circle", n: 14 },
      { s: "circle", n: 8 },
      { s: "circle", n: 10 },
    ];
    r.players[1].hand = [{ s: "square", n: 3 }];
    r.players[2].hand = [{ s: "cross", n: 3 }];

    // Hold On keeps turn on P1
    play(r, r.players[0], 0);
    assert.equal(r.turn, 0);
    assert.match(r.log, /Hold on/i);

    // General Market makes P2 and P3 draw 1 and keeps turn on P1
    play(r, r.players[0], 0);
    assert.equal(r.turn, 0);
    assert.equal(r.players[1].hand.length, 2);
    assert.equal(r.players[2].hand.length, 2);
    assert.match(r.log, /General market/i);

    // Suspension skips P2 -> P3's turn
    play(r, r.players[0], 0);
    assert.equal(r.turn, 2);
    assert.match(r.log, /Suspension/i);
  });

  it("handles Pick Two (2), Pick Three (5), and Whot (20)", () => {
    const r = makeRoom(2);
    start(r);
    r.deck = [
      { s: "triangle", n: 3 },
      { s: "triangle", n: 4 },
      { s: "triangle", n: 7 },
      { s: "triangle", n: 10 },
      { s: "triangle", n: 11 },
    ];
    r.pile = [{ s: "circle", n: 4 }];
    r.players[0].hand = [{ s: "circle", n: 2 }, { s: "whot", n: 20 }, { s: "star", n: 3 }];
    r.players[1].hand = [{ s: "circle", n: 5 }, { s: "square", n: 10 }];

    // Pick Two
    play(r, r.players[0], 0);
    assert.equal(r.pick, 2);
    assert.equal(r.turn, 1);
    assert.equal(fits(r, r.players[1].hand[0]), false);
    market(r, r.players[1]);
    assert.equal(r.pick, 0);
    assert.equal(r.players[1].hand.length, 4);
    assert.equal(r.turn, 0);

    // Whot requires valid shape
    assert.equal(play(r, r.players[0], 0), undefined);
    assert.equal(play(r, r.players[0], 0, "invalid" as (typeof SHAPES)[number]), undefined);
    play(r, r.players[0], 0, "circle");
    assert.equal(r.need, "circle");
    assert.equal(r.turn, 1);
    assert.equal(fits(r, { s: "circle", n: 5 }), true);
    assert.equal(fits(r, { s: "triangle", n: 5 }), false);

    // Pick Three
    play(r, r.players[1], 0);
    assert.equal(r.pick, 3);
    assert.equal(r.need, null);
    market(r, r.players[0]);
    assert.equal(r.players[0].hand.length, 4);
  });

  it("handles reshuffling and completely empty market gracefully", () => {
    const r = makeRoom(2);
    start(r);
    r.deck = [];
    r.pile = [{ s: "star", n: 3 }, { s: "star", n: 4 }, { s: "circle", n: 4 }];
    r.players[0].hand = [{ s: "square", n: 10 }];
    r.players[1].hand = [{ s: "square", n: 11 }];

    // Reshuffles pile (minus top) into deck
    market(r, r.players[0]);
    assert.equal(r.players[0].hand.length, 2);
    assert.equal(r.pile.length, 1);
    assert.equal(r.deck.length, 1);

    // Drain last card
    market(r, r.players[1]);
    assert.equal(r.deck.length, 0);
    assert.equal(r.pile.length, 1);

    // Market completely empty: passes safely without undefined cards
    market(r, r.players[0]);
    assert.equal(r.players[0].hand.length, 2);
    assert.equal(r.players[0].hand.every((c: Card) => c && typeof c.n === "number"), true);
    assert.match(r.log, /empty/i);
  });

  it("declares winner cleanly when last card is played", () => {
    const r = makeRoom(2);
    start(r);
    r.pile = [{ s: "circle", n: 4 }];
    r.players[0].hand = [{ s: "circle", n: 2 }];
    r.players[1].hand = [{ s: "square", n: 10 }];
    r.need = null;
    r.pick = 2;
    r.pick = 0;

    const winner = play(r, r.players[0], 0);
    assert.equal(winner, r.players[0]);
    assert.equal(r.started, false);
    assert.equal(r.winner, "P1");
    assert.equal(r.pick, 0);
    assert.equal(r.need, null);
  });

  it("preserves all 54 cards throughout a full simulated game", () => {
    const r = makeRoom(4);
    start(r);
    let steps = 0;
    while (r.started && steps < 500) {
      const p = r.players[r.turn];
      const idx = p.hand.findIndex((c) => fits(r, c));
      if (idx >= 0) {
        play(r, p, idx, p.hand[idx].n === 20 ? "circle" : undefined);
      } else {
        market(r, p);
      }
      assert.equal(countAllCards(r), 54);
      assert.ok(r.pile.length >= 1);
      steps++;
    }
    assert.equal(r.started, false);
    assert.ok(r.winner !== null);
  });

  it("supports easy, hard, and impossible AI move selection", () => {
    const r = makeRoom(2);
    start(r);
    r.pile = [{ s: "circle", n: 4 }];
    r.players[0].bot = true;

    // Easy returns a legal move
    r.players[0].difficulty = "easy";
    r.players[0].hand = [{ s: "circle", n: 7 }, { s: "whot", n: 20 }];
    const easyMove = chooseBotMove(r, r.players[0]);
    assert.ok(easyMove !== null);
    assert.equal(fits(r, r.players[0].hand[easyMove.index]), true);

    // Hard picks winning move or attacks low-card opponent with Pick Three
    r.players[0].difficulty = "hard";
    r.players[1].hand = [{ s: "square", n: 7 }];
    r.players[0].hand = [{ s: "circle", n: 10 }, { s: "circle", n: 5 }, { s: "star", n: 3 }];
    const hardMove = chooseBotMove(r, r.players[0]);
    assert.equal(hardMove?.index, 1);

    // Impossible locks out opponent and avoids giving them a winning card
    r.players[0].difficulty = "impossible";
    r.players[1].hand = [{ s: "triangle", n: 4 }]; // Would win if given triangle or 4
    r.players[0].hand = [{ s: "circle", n: 4 }, { s: "circle", n: 10 }, { s: "square", n: 4 }];
    const impMove = chooseBotMove(r, r.players[0]);
    assert.equal(impMove?.index, 1); // circle 10 blocks triangle 4!

    // Impossible picks Whot shape that blocks opponent from checking up
    r.players[1].hand = [{ s: "circle", n: 7 }];
    r.players[0].hand = [{ s: "whot", n: 20 }, { s: "square", n: 11 }, { s: "triangle", n: 3 }];
    r.pile = [{ s: "star", n: 10 }];
    const whotMove = chooseBotMove(r, r.players[0]);
    assert.equal(whotMove?.index, 0);
    assert.notEqual(whotMove?.shape, "circle");

    // Impossible finds a multi-card chain win (Hold On -> final card)
    r.pile = [{ s: "square", n: 3 }];
    r.players[0].hand = [{ s: "square", n: 1 }, { s: "square", n: 10 }];
    r.players[1].hand = [{ s: "square", n: 7 }];
    const chainMove = chooseBotMove(r, r.players[0]);
    assert.equal(chainMove?.index, 0);
  });

  it("honors customizable house rules and Pick 2 / Pick 3 defense stacking", () => {
    const r = makeRoom(3);
    r.rules = sanitizeRules({
      holdOn: false,
      pickTwo: true,
      pickThree: false,
      suspension: false,
      generalMarket: false,
      defend: true,
      startCards: 6,
    });
    assert.equal(start(r), true);
    assert.equal(r.players[0].hand.length, 6);
    assert.equal(r.players[1].hand.length, 6);

    // Disabled Hold On, Suspension, General Market, and Pick Three act as normal cards
    r.pile = [{ s: "circle", n: 4 }];
    r.players[0].hand = [{ s: "circle", n: 1 }, { s: "star", n: 3 }];
    r.players[1].hand = [{ s: "circle", n: 8 }, { s: "star", n: 3 }];
    r.players[2].hand = [{ s: "circle", n: 14 }, { s: "star", n: 3 }];
    play(r, r.players[0], 0); // 1 advances turn when holdOn=false
    assert.equal(r.turn, 1);
    play(r, r.players[1], 0); // 8 advances by 1 when suspension=false
    assert.equal(r.turn, 2);
    play(r, r.players[2], 0); // 14 advances with no draws when generalMarket=false
    assert.equal(r.turn, 0);
    assert.equal(r.players[0].hand.length, 1);

    // Pick Three disabled -> no penalty
    r.players[0].hand = [{ s: "circle", n: 5 }, { s: "star", n: 3 }];
    play(r, r.players[0], 0);
    assert.equal(r.pick, 0);
    assert.equal(r.turn, 1);

    // Pick Two + Defend stacking (2 -> 4 -> market draws 4)
    r.players[1].hand = [{ s: "circle", n: 2 }, { s: "star", n: 3 }];
    r.players[2].hand = [{ s: "square", n: 2 }, { s: "square", n: 7 }, { s: "star", n: 3 }];
    r.players[0].hand = [{ s: "square", n: 10 }, { s: "star", n: 3 }];
    play(r, r.players[1], 0);
    assert.equal(r.pick, 2);
    assert.equal(r.pickCard, 2);
    assert.equal(fits(r, r.players[2].hand[0]), true); // can defend with 2!
    assert.equal(fits(r, r.players[2].hand[1]), false); // cannot play 7
    play(r, r.players[2], 0);
    assert.equal(r.pick, 4);
    assert.equal(r.turn, 0);
    assert.match(r.log, /Defended! Pick 4!/);

    // Ensure sanitizeRules clamps invalid startCards
    assert.equal(sanitizeRules({ startCards: 99 }).startCards, DEFAULT_RULES.startCards);
    assert.equal(sanitizeRules({ startCards: 7 }).startCards, 7);
    assert.equal(sanitizeRules({ defendMode: "block" }).defendMode, "block");
    assert.equal(sanitizeRules({ defendMode: "invalid" }).defendMode, "stack");

    // 1v1 Block (Cancel) mode cancels Pick 2 -> 0 instead of bouncing 4 back
    const r1v1 = makeRoom(2);
    r1v1.rules = sanitizeRules({ defend: true, defendMode: "block" });
    start(r1v1);
    r1v1.pile = [{ s: "circle", n: 4 }];
    r1v1.players[0].hand = [{ s: "circle", n: 2 }, { s: "star", n: 3 }];
    r1v1.players[1].hand = [{ s: "square", n: 2 }, { s: "star", n: 7 }];
    play(r1v1, r1v1.players[0], 0);
    assert.equal(r1v1.pick, 2);
    play(r1v1, r1v1.players[1], 0);
    assert.equal(r1v1.pick, 0);
    assert.equal(r1v1.pickCard, null);
    assert.match(r1v1.log, /Blocked!/);
  });
});
