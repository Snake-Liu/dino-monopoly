import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateTrack } from './track.ts';

describe('Track generation', () => {
  it('generates 301 tiles (0..300) for standard 300-step track with start and finish normal', () => {
    const tiles = generateTrack(300, 42);

    assert.equal(tiles.length, 301);
    assert.equal(tiles[0].index, 0);
    assert.equal(tiles[0].type, 'normal');
    assert.equal(tiles[0].biome, 'gate');

    assert.equal(tiles[300].index, 300);
    assert.equal(tiles[300].type, 'normal');
    assert.equal(tiles[300].biome, 'helipad');
  });

  it('generates 151 tiles (0..150) for quick 150-step track covering all 5 biome zones', () => {
    const tiles = generateTrack(150, 99);
    const biomes = new Set(tiles.map((t) => t.biome));

    assert.equal(tiles.length, 151);
    assert.deepEqual(biomes, new Set(['gate', 'meadow', 'jungle', 'volcano', 'helipad']));
  });

  it('includes all 6 tile types with valid deltas for boost (+3..+5) and shortcut (+10..+15)', () => {
    const tiles = generateTrack(300, 1234);
    const types = new Set(tiles.map((t) => t.type));

    assert.deepEqual(types, new Set(['normal', 'chance', 'fate', 'boost', 'mud', 'shortcut']));

    for (const tile of tiles) {
      if (tile.type === 'boost') {
        assert.ok(tile.delta !== undefined && tile.delta >= 3 && tile.delta <= 5);
      } else if (tile.type === 'shortcut') {
        assert.ok(tile.delta !== undefined && tile.delta >= 10 && tile.delta <= 15);
      } else {
        assert.equal(tile.delta, undefined);
      }
    }
  });

  it('is deterministic for the same seed', () => {
    const a = generateTrack(300, 777);
    const b = generateTrack(300, 777);
    assert.deepEqual(a, b);
  });
});
