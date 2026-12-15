import { CHARACTER_MAP } from './characters.ts';
import { CHANCE_CARDS, FATE_CARDS } from './events.ts';
import { generateTrack } from './track.ts';
import type {
  EventCard,
  EventDeck,
  EventEffect,
  MatchState,
  PlayerSetup,
  PlayerState,
  StandingEntry,
  TrackLength,
  TurnStepLog,
} from './types.ts';

export const CATCH_UP_DISTANCE_THRESHOLD = 35;

export interface CreateMatchOptions {
  trackLength: TrackLength;
  players: PlayerSetup[];
  seed?: number;
}

export interface RollOptions {
  fixedDie?: number;
  drawCard?: (deck: EventDeck) => EventCard;
}

export interface TurnResult {
  state: MatchState;
  logs: TurnStepLog[];
}

export function clampPosition(pos: number, trackLength: TrackLength): number {
  return Math.max(0, Math.min(trackLength, pos));
}

export function createMatch(options: CreateMatchOptions): MatchState {
  const { trackLength, players } = options;
  if (players.length < 2 || players.length > 6) {
    throw new Error('賽局玩家人數必須介於 2 至 6 人之間。');
  }

  const seenChars = new Set<string>();
  const playerStates: PlayerState[] = players.map((p, idx) => {
    if (seenChars.has(p.characterId)) {
      throw new Error(`角色不可重複選擇：${p.characterId}`);
    }
    seenChars.add(p.characterId);
    const profile = CHARACTER_MAP[p.characterId];
    const trimmed = p.name?.trim();
    return {
      id: `p-${idx + 1}`,
      characterId: p.characterId,
      name: trimmed && trimmed.length > 0 ? trimmed : profile.defaultName,
      isAI: p.isAI,
      position: 0,
      skipTurns: 0,
    };
  });

  const seed = options.seed ?? Math.floor(Math.random() * 1_000_000_000);
  const tiles = generateTrack(trackLength, seed);

  return {
    id: `match-${Date.now()}-${seed}`,
    trackLength,
    seed,
    tiles,
    players: playerStates,
    currentPlayerIndex: 0,
    turnNumber: 1,
    status: 'playing',
    pendingChoice: null,
    standings: null,
    extraTurnGranted: false,
  };
}

export function getLeaderPosition(state: MatchState): number {
  return state.players.reduce((max, p) => Math.max(max, p.position), 0);
}

export function getCatchUpBonus(state: MatchState, player: PlayerState): number {
  const leaderPos = getLeaderPosition(state);
  return leaderPos - player.position > CATCH_UP_DISTANCE_THRESHOLD ? 1 : 0;
}

export function computeStandings(state: MatchState): StandingEntry[] {
  const sorted = [...state.players].sort((a, b) => b.position - a.position);
  const standings: StandingEntry[] = [];
  let currentRank = 1;

  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (i > 0 && p.position < sorted[i - 1].position) {
      currentRank = i + 1;
    }
    standings.push({
      playerId: p.id,
      characterId: p.characterId,
      name: p.name,
      position: p.position,
      rank: currentRank,
    });
  }

  return standings;
}

function defaultDrawCard(deck: EventDeck): EventCard {
  const pool = deck === 'chance' ? CHANCE_CARDS : FATE_CARDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

function finalizeIfFinished(
  state: MatchState,
  activePlayerId: string,
  logs: TurnStepLog[]
): boolean {
  const active = state.players.find((p) => p.id === activePlayerId);
  const finisher =
    active && active.position >= state.trackLength
      ? active
      : state.players.find((p) => p.position >= state.trackLength);

  if (!finisher) return false;

  state.status = 'finished';
  state.pendingChoice = null;
  state.standings = computeStandings(state);
  logs.push({
    kind: 'finished',
    winnerId: finisher.id,
    standings: state.standings,
  });
  return true;
}

function applyEventEffect(
  state: MatchState,
  activePlayer: PlayerState,
  effect: EventEffect
): {
  summary: string;
  movements: Array<{ playerId: string; from: number; to: number }>;
  activeMoved: boolean;
  extraTurn: boolean;
} {
  const movements: Array<{ playerId: string; from: number; to: number }> = [];
  let activeMoved = false;
  let extraTurn = false;
  let summary = '';

  const movePlayer = (p: PlayerState, delta: number) => {
    const from = p.position;
    const to = clampPosition(from + delta, state.trackLength);
    p.position = to;
    if (to !== from) {
      movements.push({ playerId: p.id, from, to });
      if (p.id === activePlayer.id) activeMoved = true;
    }
  };

  switch (effect.kind) {
    case 'moveSelf': {
      movePlayer(activePlayer, effect.delta);
      summary =
        effect.delta >= 0
          ? `${activePlayer.name} 前進了 ${effect.delta} 步！`
          : `${activePlayer.name} 後退了 ${Math.abs(effect.delta)} 步！`;
      break;
    }
    case 'moveAll': {
      for (const p of state.players) {
        movePlayer(p, effect.delta);
      }
      summary =
        effect.delta >= 0
          ? `全體玩家一起前進 ${effect.delta} 步！`
          : `全體玩家一起後退 ${Math.abs(effect.delta)} 步！`;
      break;
    }
    case 'moveLeader': {
      const leaderPos = getLeaderPosition(state);
      const leaders = state.players.filter((p) => p.position === leaderPos);
      for (const l of leaders) {
        movePlayer(l, effect.delta);
      }
      const names = leaders.map((l) => l.name).join('、');
      summary =
        effect.delta >= 0
          ? `領先者（${names}）前進 ${effect.delta} 步！`
          : `領先者（${names}）退後 ${Math.abs(effect.delta)} 步！`;
      break;
    }
    case 'moveOthers': {
      for (const p of state.players) {
        if (p.id !== activePlayer.id) {
          movePlayer(p, effect.delta);
        }
      }
      summary =
        effect.delta >= 0
          ? `其他所有對手前進 ${effect.delta} 步！`
          : `其他所有對手退後 ${Math.abs(effect.delta)} 步！`;
      break;
    }
    case 'skipSelf': {
      activePlayer.skipTurns += effect.turns;
      summary = `${activePlayer.name} 暫停 ${effect.turns} 回合！`;
      break;
    }
    case 'extraTurn': {
      state.extraTurnGranted = true;
      extraTurn = true;
      summary = `${activePlayer.name} 獲得再擲一次骰子的機會！`;
      break;
    }
    case 'swapWithAhead': {
      const ahead = state.players
        .filter((p) => p.id !== activePlayer.id && p.position > activePlayer.position)
        .sort((a, b) => a.position - b.position);
      if (ahead.length > 0) {
        const target = ahead[0];
        const myFrom = activePlayer.position;
        const targetFrom = target.position;
        activePlayer.position = targetFrom;
        target.position = myFrom;
        movements.push({ playerId: activePlayer.id, from: myFrom, to: targetFrom });
        movements.push({ playerId: target.id, from: targetFrom, to: myFrom });
        activeMoved = true;
        summary = `${activePlayer.name} 與 ${target.name} 交換了位置！`;
      } else {
        movePlayer(activePlayer, 4);
        summary = `${activePlayer.name} 已經是領先者，額外獲得前進 4 步獎勵！`;
      }
      break;
    }
    case 'catchUpBurst': {
      const leaderPos = getLeaderPosition(state);
      const gap = Math.max(0, leaderPos - activePlayer.position);
      const bonus = gap > 0 ? Math.min(effect.maxSteps, Math.max(4, Math.ceil(gap / 2))) : 4;
      movePlayer(activePlayer, bonus);
      summary = `${activePlayer.name} 乘著順風狂奔前進 ${bonus} 步！`;
      break;
    }
    case 'rallyAllToLeader': {
      const leaderPos = getLeaderPosition(state);
      for (const p of state.players) {
        if (p.position < leaderPos) {
          const step = Math.min(effect.steps, leaderPos - p.position);
          movePlayer(p, step);
        }
      }
      summary = `落後的玩家搭上接駁車，向第一名拉近最多 ${effect.steps} 步！`;
      break;
    }
  }

  return { summary, movements, activeMoved, extraTurn };
}

function advanceTurn(state: MatchState): void {
  if (state.status !== 'playing') return;
  if (state.extraTurnGranted) {
    state.extraTurnGranted = false;
    return;
  }
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.turnNumber += 1;
}

function resolveChainLoop(
  state: MatchState,
  activePlayer: PlayerState,
  visitedTiles: Set<number>,
  logs: TurnStepLog[],
  options?: RollOptions
): void {
  while (state.status === 'playing') {
    if (finalizeIfFinished(state, activePlayer.id, logs)) {
      return;
    }

    const tileIndex = activePlayer.position;
    const tile = state.tiles[tileIndex];
    if (!tile || tile.type === 'normal') {
      break;
    }

    if (visitedTiles.has(tileIndex)) {
      logs.push({
        kind: 'chainStoppedRevisited',
        playerId: activePlayer.id,
        tileIndex,
      });
      break;
    }
    visitedTiles.add(tileIndex);

    if (tile.type === 'boost' || tile.type === 'shortcut') {
      const delta = tile.delta ?? (tile.type === 'shortcut' ? 12 : 4);
      const from = activePlayer.position;
      const to = clampPosition(from + delta, state.trackLength);
      activePlayer.position = to;
      logs.push({
        kind: 'tileBoost',
        playerId: activePlayer.id,
        tileIndex,
        tileType: tile.type,
        delta,
        from,
        to,
      });
      continue;
    }

    if (tile.type === 'mud') {
      activePlayer.skipTurns += 1;
      logs.push({
        kind: 'tileMud',
        playerId: activePlayer.id,
        tileIndex,
      });
      break;
    }

    if (tile.type === 'chance' || tile.type === 'fate') {
      const card = options?.drawCard ? options.drawCard(tile.type) : defaultDrawCard(tile.type);

      if (card.choices && card.choices.length === 2) {
        state.status = 'awaiting_choice';
        state.pendingChoice = {
          playerId: activePlayer.id,
          tileIndex,
          card,
          visitedTiles: [...visitedTiles],
        };
        return;
      }

      if (card.effect) {
        const result = applyEventEffect(state, activePlayer, card.effect);
        logs.push({
          kind: 'cardDrawn',
          playerId: activePlayer.id,
          tileIndex,
          card,
          summary: result.summary,
          movements: result.movements,
          extraTurn: result.extraTurn || undefined,
        });

        if (finalizeIfFinished(state, activePlayer.id, logs)) {
          return;
        }
        if (result.activeMoved) {
          continue;
        }
      }
      break;
    }
  }

  advanceTurn(state);
}

export function executeTurnRoll(state: MatchState, options?: RollOptions): TurnResult {
  if (state.status !== 'playing') {
    throw new Error(`目前賽局狀態為 ${state.status}，無法擲骰。`);
  }

  const next: MatchState = structuredClone(state);
  const logs: TurnStepLog[] = [];
  const activePlayer = next.players[next.currentPlayerIndex];

  if (activePlayer.skipTurns > 0) {
    activePlayer.skipTurns -= 1;
    logs.push({
      kind: 'skippedMud',
      playerId: activePlayer.id,
      remainingSkips: activePlayer.skipTurns,
    });
    advanceTurn(next);
    return { state: next, logs };
  }

  const dieValue =
    options?.fixedDie !== undefined
      ? Math.max(1, Math.min(6, Math.round(options.fixedDie)))
      : 1 + Math.floor(Math.random() * 6);
  const catchUpBonus = getCatchUpBonus(next, activePlayer);
  const totalMove = dieValue + catchUpBonus;

  const from = activePlayer.position;
  const to = clampPosition(from + totalMove, next.trackLength);
  activePlayer.position = to;

  logs.push({
    kind: 'rolled',
    playerId: activePlayer.id,
    dieValue,
    catchUpBonus,
    totalMove,
    from,
    to,
  });

  resolveChainLoop(next, activePlayer, new Set<number>(), logs, options);
  return { state: next, logs };
}

export function resolvePendingChoice(
  state: MatchState,
  choiceId: string,
  options?: RollOptions
): TurnResult {
  if (state.status !== 'awaiting_choice' || !state.pendingChoice) {
    throw new Error('目前沒有待選擇的事件卡。');
  }

  const next: MatchState = structuredClone(state);
  const logs: TurnStepLog[] = [];
  const pending = next.pendingChoice!;
  const activePlayer = next.players.find((p) => p.id === pending.playerId);
  if (!activePlayer) {
    throw new Error('找不到待選擇的玩家。');
  }

  const chosen = pending.card.choices?.find((c) => c.id === choiceId);
  if (!chosen) {
    throw new Error(`無效的選項：${choiceId}`);
  }

  next.status = 'playing';
  next.pendingChoice = null;

  const result = applyEventEffect(next, activePlayer, chosen.effect);
  logs.push({
    kind: 'cardDrawn',
    playerId: activePlayer.id,
    tileIndex: pending.tileIndex,
    card: pending.card,
    chosenOptionId: chosen.id,
    summary: result.summary,
    movements: result.movements,
    extraTurn: result.extraTurn || undefined,
  });

  if (finalizeIfFinished(next, activePlayer.id, logs)) {
    return { state: next, logs };
  }

  if (result.activeMoved) {
    resolveChainLoop(next, activePlayer, new Set(pending.visitedTiles), logs, options);
  } else {
    advanceTurn(next);
  }

  return { state: next, logs };
}

export function chooseBestAIOption(state: MatchState, card: EventCard): string {
  if (!card.choices) return '';
  const active = state.players[state.currentPlayerIndex];
  const leaderPos = getLeaderPosition(state);
  const gap = leaderPos - active.position;

  // Prefer swap/catchUp when noticeably behind; otherwise pick forward boost / extra turn.
  for (const choice of card.choices) {
    if (choice.effect.kind === 'catchUpBurst' && gap >= 12) return choice.id;
    if (choice.effect.kind === 'swapWithAhead' && gap >= 8) return choice.id;
    if (choice.effect.kind === 'extraTurn') return choice.id;
  }
  return card.choices[0].id;
}

export function serializeMatch(state: MatchState): string {
  return JSON.stringify(state);
}

export function deserializeMatch(raw: string | null): MatchState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as MatchState;
    if (
      !parsed ||
      !Array.isArray(parsed.players) ||
      !Array.isArray(parsed.tiles) ||
      (parsed.trackLength !== 150 && parsed.trackLength !== 300)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
