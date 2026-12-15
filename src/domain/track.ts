import { BIOME_ZONES } from './characters.ts';
import type { BiomeZoneId, Tile, TileType, TrackLength } from './types.ts';

/** Mulberry32 deterministic PRNG */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getBiomeForIndex(index: number, trackLength: TrackLength): BiomeZoneId {
  const ratio = index / trackLength;
  for (const zone of BIOME_ZONES) {
    if (ratio >= zone.startRatio && ratio <= zone.endRatio) {
      return zone.id;
    }
  }
  return 'helipad';
}

export function generateTrack(trackLength: TrackLength, seed: number): Tile[] {
  const rng = createSeededRng(seed);
  const tiles: Tile[] = [];

  for (let i = 0; i <= trackLength; i++) {
    const biome = getBiomeForIndex(i, trackLength);

    // Start (0) and Finish (trackLength) are always normal tiles.
    if (i === 0 || i === trackLength) {
      tiles.push({ index: i, type: 'normal', biome });
      continue;
    }

    // Keep the final 3 tiles clear of mud/shortcut surprises for dramatic finish visibility
    if (i > trackLength - 3) {
      tiles.push({ index: i, type: 'normal', biome });
      continue;
    }

    // Keep tile 1-2 welcoming (no mud right at the gate)
    const r = rng();
    let type: TileType = 'normal';
    let delta: number | undefined;

    if (r < 0.14) {
      type = 'chance';
    } else if (r < 0.28) {
      type = 'fate';
    } else if (r < 0.39) {
      type = 'boost';
      delta = 3 + Math.floor(rng() * 3); // +3..+5
    } else if (r < 0.45 && i > 4 && i < trackLength - 12) {
      type = 'shortcut';
      delta = 10 + Math.floor(rng() * 6); // +10..+15
    } else if (r < 0.52 && i > 3) {
      type = 'mud';
    } else {
      type = 'normal';
    }

    // Avoid consecutive mud tiles so gameplay never feels sluggish
    if (type === 'mud' && tiles[i - 1]?.type === 'mud') {
      type = 'normal';
    }

    tiles.push(delta !== undefined ? { index: i, type, biome, delta } : { index: i, type, biome });
  }

  return tiles;
}
