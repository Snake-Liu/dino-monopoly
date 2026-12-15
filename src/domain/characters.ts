import type { BiomeZoneInfo, CharacterId, CharacterProfile } from './types.ts';

export const CHARACTER_LIST: CharacterProfile[] = [
  {
    id: 'cinnamoroll',
    defaultName: '大耳狗',
    englishName: 'Cinnamoroll',
    primaryColor: '#8fd3ff',
    accentColor: '#ff9ec4',
    badgeEmoji: '☁️',
  },
  {
    id: 'pompompurin',
    defaultName: '布丁狗',
    englishName: 'Pompompurin',
    primaryColor: '#ffd95e',
    accentColor: '#7a4726',
    badgeEmoji: '🍮',
  },
  {
    id: 'hellokitty',
    defaultName: '凱蒂貓',
    englishName: 'Hello Kitty',
    primaryColor: '#ff5d73',
    accentColor: '#ffd147',
    badgeEmoji: '🎀',
  },
  {
    id: 'kuromi',
    defaultName: '庫洛米',
    englishName: 'Kuromi',
    primaryColor: '#a36bff',
    accentColor: '#ff69b4',
    badgeEmoji: '😈',
  },
  {
    id: 'mymelody',
    defaultName: '美樂蒂',
    englishName: 'My Melody',
    primaryColor: '#ff8fb8',
    accentColor: '#fff0f6',
    badgeEmoji: '🌸',
  },
  {
    id: 'pochacco',
    defaultName: '帕恰狗',
    englishName: 'Pochacco',
    primaryColor: '#ff6b57',
    accentColor: '#2a2d34',
    badgeEmoji: '🐾',
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterProfile> = Object.fromEntries(
  CHARACTER_LIST.map((c) => [c.id, c])
) as Record<CharacterId, CharacterProfile>;

export const BIOME_ZONES: BiomeZoneInfo[] = [
  {
    id: 'gate',
    name: '園區大門',
    startRatio: 0,
    endRatio: 0.12,
    groundColor: 0x4f9d5a,
    accentColor: 0xd93838,
  },
  {
    id: 'meadow',
    name: '草食恐龍草原',
    startRatio: 0.12,
    endRatio: 0.42,
    groundColor: 0x62b85b,
    accentColor: 0xf4c542,
  },
  {
    id: 'jungle',
    name: '迅猛龍叢林',
    startRatio: 0.42,
    endRatio: 0.72,
    groundColor: 0x246b45,
    accentColor: 0x3bd689,
  },
  {
    id: 'volcano',
    name: '火山熔岩區',
    startRatio: 0.72,
    endRatio: 0.94,
    groundColor: 0x4b3838,
    accentColor: 0xff5a26,
  },
  {
    id: 'helipad',
    name: '撤離直升機坪',
    startRatio: 0.94,
    endRatio: 1.0,
    groundColor: 0x5c6f7e,
    accentColor: 0xffd700,
  },
];
