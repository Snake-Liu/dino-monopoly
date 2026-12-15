export type CharacterId =
  | 'cinnamoroll'
  | 'pompompurin'
  | 'hellokitty'
  | 'kuromi'
  | 'mymelody'
  | 'pochacco';

export type BiomeZoneId = 'gate' | 'meadow' | 'jungle' | 'volcano' | 'helipad';

export type TileType = 'normal' | 'chance' | 'fate' | 'boost' | 'mud' | 'shortcut';

export type TrackLength = 150 | 300;

export interface CharacterProfile {
  id: CharacterId;
  defaultName: string;
  englishName: string;
  primaryColor: string;
  accentColor: string;
  badgeEmoji: string;
}

export interface BiomeZoneInfo {
  id: BiomeZoneId;
  name: string;
  startRatio: number;
  endRatio: number;
  groundColor: number;
  accentColor: number;
}

export interface Tile {
  index: number;
  type: TileType;
  biome: BiomeZoneId;
  /** Forward step delta for boost (+3..+5) or shortcut (+10..+15) tiles. */
  delta?: number;
}

export interface PlayerSetup {
  characterId: CharacterId;
  name?: string;
  isAI: boolean;
}

export interface PlayerState {
  id: string;
  characterId: CharacterId;
  name: string;
  isAI: boolean;
  position: number;
  skipTurns: number;
}

export type EventDeck = 'chance' | 'fate';

export type EventEffect =
  | { kind: 'moveSelf'; delta: number }
  | { kind: 'moveAll'; delta: number }
  | { kind: 'moveLeader'; delta: number }
  | { kind: 'moveOthers'; delta: number }
  | { kind: 'skipSelf'; turns: number }
  | { kind: 'extraTurn' }
  | { kind: 'swapWithAhead' }
  | { kind: 'catchUpBurst'; maxSteps: number }
  | { kind: 'rallyAllToLeader'; steps: number };

export interface EventChoice {
  id: string;
  label: string;
  description: string;
  effect: EventEffect;
}

export interface EventCard {
  id: string;
  deck: EventDeck;
  title: string;
  description: string;
  emoji: string;
  effect?: EventEffect;
  choices?: [EventChoice, EventChoice];
}

export interface StandingEntry {
  playerId: string;
  characterId: CharacterId;
  name: string;
  position: number;
  rank: number;
}

export type TurnStepLog =
  | {
      kind: 'skippedMud';
      playerId: string;
      remainingSkips: number;
    }
  | {
      kind: 'rolled';
      playerId: string;
      dieValue: number;
      catchUpBonus: number;
      totalMove: number;
      from: number;
      to: number;
    }
  | {
      kind: 'tileBoost';
      playerId: string;
      tileIndex: number;
      tileType: 'boost' | 'shortcut';
      delta: number;
      from: number;
      to: number;
    }
  | {
      kind: 'tileMud';
      playerId: string;
      tileIndex: number;
    }
  | {
      kind: 'cardDrawn';
      playerId: string;
      tileIndex: number;
      card: EventCard;
      chosenOptionId?: string;
      summary: string;
      movements: Array<{ playerId: string; from: number; to: number }>;
      extraTurn?: boolean;
    }
  | {
      kind: 'chainStoppedRevisited';
      playerId: string;
      tileIndex: number;
    }
  | {
      kind: 'finished';
      winnerId: string;
      standings: StandingEntry[];
    };

export interface PendingChoice {
  playerId: string;
  tileIndex: number;
  card: EventCard;
  visitedTiles: number[];
}

export interface MatchState {
  id: string;
  trackLength: TrackLength;
  seed: number;
  tiles: Tile[];
  players: PlayerState[];
  currentPlayerIndex: number;
  turnNumber: number;
  status: 'playing' | 'awaiting_choice' | 'finished';
  pendingChoice: PendingChoice | null;
  standings: StandingEntry[] | null;
  extraTurnGranted: boolean;
}
