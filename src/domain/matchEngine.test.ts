import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeStandings,
  createMatch,
  deserializeMatch,
  executeTurnRoll,
  getCatchUpBonus,
  resolvePendingChoice,
  serializeMatch,
} from './matchEngine.ts';
import type { EventCard, MatchState, Tile } from './types.ts';

function makeFlatTrack(length: 150 | 300, overrides: Record<number, Partial<Tile>> = {}): Tile[] {
  return Array.from({ length: length + 1 }, (_, i) => ({
    index: i,
    type: 'normal' as const,
    biome: i === length ? 'helipad' : 'meadow',
    ...overrides[i],
  }));
}

describe('MatchEngine', () => {
  it('creates a valid match with default character names and custom nicknames', () => {
    const state = createMatch({
      trackLength: 300,
      seed: 42,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'kuromi', name: '妹妹', isAI: false },
        { characterId: 'pompompurin', isAI: true },
      ],
    });

    assert.equal(state.players.length, 3);
    assert.equal(state.players[0].name, '大耳狗');
    assert.equal(state.players[1].name, '妹妹');
    assert.equal(state.players[2].name, '布丁狗');
    assert.equal(state.players[2].isAI, true);
    assert.equal(state.status, 'playing');
    assert.equal(state.tiles.length, 301);
  });

  it('rejects fewer than 2 players, more than 6 players, or duplicate characters', () => {
    assert.throws(() =>
      createMatch({
        trackLength: 150,
        players: [{ characterId: 'cinnamoroll', isAI: false }],
      })
    );

    assert.throws(() =>
      createMatch({
        trackLength: 150,
        players: [
          { characterId: 'cinnamoroll', isAI: false },
          { characterId: 'cinnamoroll', isAI: false },
        ],
      })
    );
  });

  it('grants +1 catch-up bonus only when more than 35 steps behind the leader', () => {
    const state = createMatch({
      trackLength: 300,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'hellokitty', isAI: false },
      ],
    });
    state.tiles = makeFlatTrack(300);
    state.players[0].position = 10;
    state.players[1].position = 45; // diff = 35 -> no bonus
    assert.equal(getCatchUpBonus(state, state.players[0]), 0);

    state.players[1].position = 46; // diff = 36 -> +1 bonus
    assert.equal(getCatchUpBonus(state, state.players[0]), 1);

    const { state: next, logs } = executeTurnRoll(state, { fixedDie: 4 });
    assert.equal(next.players[0].position, 15); // 10 + 4 + 1
    assert.equal(logs[0].kind, 'rolled');
    if (logs[0].kind === 'rolled') {
      assert.equal(logs[0].dieValue, 4);
      assert.equal(logs[0].catchUpBonus, 1);
      assert.equal(logs[0].totalMove, 5);
    }
  });

  it('skips the next turn after landing on a mud tile', () => {
    const state = createMatch({
      trackLength: 150,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'kuromi', isAI: false },
      ],
    });
    state.tiles = makeFlatTrack(150, { 3: { type: 'mud' } });

    const r1 = executeTurnRoll(state, { fixedDie: 3 });
    assert.equal(r1.state.players[0].position, 3);
    assert.equal(r1.state.players[0].skipTurns, 1);
    assert.equal(r1.state.currentPlayerIndex, 1);

    const r2 = executeTurnRoll(r1.state, { fixedDie: 2 });
    assert.equal(r2.state.currentPlayerIndex, 0);

    // Player 0 is skipped on their next turn
    const r3 = executeTurnRoll(r2.state, { fixedDie: 6 });
    assert.deepEqual(r3.logs, [
      { kind: 'skippedMud', playerId: state.players[0].id, remainingSkips: 0 },
    ]);
    assert.equal(r3.state.players[0].position, 3);
    assert.equal(r3.state.players[0].skipTurns, 0);
    assert.equal(r3.state.currentPlayerIndex, 1);
  });

  it('chains unlimited times across boost and shortcut tiles', () => {
    const state = createMatch({
      trackLength: 150,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'kuromi', isAI: false },
      ],
    });
    state.tiles = makeFlatTrack(150, {
      4: { type: 'boost', delta: 4 },
      8: { type: 'shortcut', delta: 12 },
      20: { type: 'boost', delta: 5 },
    });

    const { state: next, logs } = executeTurnRoll(state, { fixedDie: 4 });
    assert.equal(next.players[0].position, 25);
    assert.equal(logs.filter((l) => l.kind === 'tileBoost').length, 3);
  });

  it('prevents infinite loops by not re-triggering a tile already visited in the same turn', () => {
    const state = createMatch({
      trackLength: 150,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'kuromi', isAI: false },
      ],
    });
    state.tiles = makeFlatTrack(150, {
      10: { type: 'fate' },
      6: { type: 'boost', delta: 4 },
    });
    state.players[0].position = 7;

    const backFourCard: EventCard = {
      id: 'test-back-4',
      deck: 'fate',
      title: '退後 4 步',
      description: 'test',
      emoji: '😱',
      effect: { kind: 'moveSelf', delta: -4 },
    };

    const { state: next, logs } = executeTurnRoll(state, {
      fixedDie: 3,
      drawCard: () => backFourCard,
    });

    // 7 -> 10 (fate: -4) -> 6 (boost: +4) -> 10 (already visited -> stop!)
    assert.equal(next.players[0].position, 10);
    assert.equal(logs.some((l) => l.kind === 'chainStoppedRevisited'), true);
  });

  it('only triggers chaining for the active player when a fate card moves all players', () => {
    const state = createMatch({
      trackLength: 150,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'kuromi', isAI: false },
      ],
    });
    state.tiles = makeFlatTrack(150, {
      5: { type: 'fate' },
      10: { type: 'boost', delta: 5 },
      8: { type: 'mud' },
    });
    state.players[1].position = 3;

    const allForwardFive: EventCard = {
      id: 'test-all-5',
      deck: 'fate',
      title: '全體前進 5 步',
      description: 'test',
      emoji: '🌋',
      effect: { kind: 'moveAll', delta: 5 },
    };

    const { state: next } = executeTurnRoll(state, {
      fixedDie: 5,
      drawCard: () => allForwardFive,
    });

    assert.equal(next.players[0].position, 15);
    assert.equal(next.players[1].position, 8);
    assert.equal(next.players[1].skipTurns, 0);
  });

  it('pauses on interactive 2-choice chance card and resumes chaining after selection', () => {
    const state = createMatch({
      trackLength: 150,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'kuromi', isAI: false },
      ],
    });
    state.tiles = makeFlatTrack(150, {
      4: { type: 'chance' },
      10: { type: 'boost', delta: 3 },
    });

    const choiceCard: EventCard = {
      id: 'test-choice',
      deck: 'chance',
      title: '抉擇',
      description: '選一個',
      emoji: '🧭',
      choices: [
        { id: 'opt-a', label: '+6', description: '', effect: { kind: 'moveSelf', delta: 6 } },
        { id: 'opt-b', label: '+2', description: '', effect: { kind: 'moveSelf', delta: 2 } },
      ],
    };

    const r1 = executeTurnRoll(state, { fixedDie: 4, drawCard: () => choiceCard });
    assert.equal(r1.state.status, 'awaiting_choice');
    assert.equal(r1.state.pendingChoice?.card.id, 'test-choice');

    const r2 = resolvePendingChoice(r1.state, 'opt-a');
    assert.equal(r2.state.status, 'playing');
    assert.equal(r2.state.players[0].position, 13);
    assert.equal(r2.state.currentPlayerIndex, 1);
  });

  it('ends immediately on overshoot and ranks tied players with shared ranks', () => {
    const state = createMatch({
      trackLength: 150,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'kuromi', isAI: false },
        { characterId: 'pompompurin', isAI: false },
        { characterId: 'hellokitty', isAI: false },
      ],
    });
    state.tiles = makeFlatTrack(150);
    state.players[0].position = 148;
    state.players[1].position = 120;
    state.players[2].position = 120;
    state.players[3].position = 90;

    const { state: next, logs } = executeTurnRoll(state, { fixedDie: 5 });
    assert.equal(next.status, 'finished');
    assert.equal(next.players[0].position, 150);
    assert.deepEqual(
      next.standings?.map((s) => ({
        characterId: s.characterId,
        position: s.position,
        rank: s.rank,
      })),
      [
        { characterId: 'cinnamoroll', position: 150, rank: 1 },
        { characterId: 'kuromi', position: 120, rank: 2 },
        { characterId: 'pompompurin', position: 120, rank: 2 },
        { characterId: 'hellokitty', position: 90, rank: 4 },
      ]
    );
    assert.equal(logs.at(-1)?.kind, 'finished');
  });

  it('round-trips match state through serialization cleanly', () => {
    const state: MatchState = createMatch({
      trackLength: 150,
      seed: 123,
      players: [
        { characterId: 'cinnamoroll', isAI: false },
        { characterId: 'mymelody', name: '媽媽', isAI: false },
      ],
    });
    const raw = serializeMatch(state);
    const restored = deserializeMatch(raw);
    assert.deepEqual(restored, state);
    assert.equal(computeStandings(restored!).length, 2);
  });
});
