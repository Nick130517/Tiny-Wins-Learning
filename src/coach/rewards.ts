// Rewards that bring children back: spendable stars, a daily mission and streak, alien care,
// ship upgrades and stickers. Pure functions and data only, so they can be unit-tested.
import type { GameId } from './coach';

export interface ProfileMeta {
  spent: number; // stars spent in the shops
  owned: string[]; // outfit, paint and ship-part ids bought
  outfits: Record<string, string | null>; // alien id -> outfit id it's wearing
  fedOn: Record<string, string>; // alien id -> day it was last fed
  ship: { paint: string; parts: string[] };
  stickers: string[]; // stickers already awarded (so each is announced once)
  streak: { count: number; lastDay: string | null; best?: number };
  missionsDone: number;
  missionDoneOn: string | null;
  planetsSeen: number[]; // planets whose "new planet" moment has been shown
  gamesSinceDance: number; // a dance break opens every third game
  tips: string[]; // one-time explanations already shown (e.g. Zib's sound-it-out demo)
}

export function emptyMeta(): ProfileMeta {
  return {
    spent: 0,
    owned: [],
    outfits: {},
    fedOn: {},
    ship: { paint: 'sky', parts: [] },
    stickers: [],
    streak: { count: 0, lastDay: null, best: 0 },
    missionsDone: 0,
    missionDoneOn: null,
    planetsSeen: [1],
    gamesSinceDance: 0,
    tips: [],
  };
}

/** Fill in anything missing from older saved data, so old saves always load. */
export function normaliseMeta(raw: unknown): ProfileMeta {
  const base = emptyMeta();
  if (!raw || typeof raw !== 'object') return base;
  const m = raw as Partial<ProfileMeta>;
  return {
    ...base,
    ...m,
    ship: { ...base.ship, ...(m.ship ?? {}) },
    streak: { ...base.streak, ...(m.streak ?? {}) },
    outfits: { ...(m.outfits ?? {}) },
    fedOn: { ...(m.fedOn ?? {}) },
    owned: Array.isArray(m.owned) ? m.owned : [],
    stickers: Array.isArray(m.stickers) ? m.stickers : [],
    planetsSeen: Array.isArray(m.planetsSeen) ? m.planetsSeen : [1],
    gamesSinceDance: typeof m.gamesSinceDance === 'number' ? m.gamesSinceDance : 0,
    tips: Array.isArray(m.tips) ? m.tips : [],
  };
}

/** Local calendar day as YYYY-MM-DD (not UTC, so a late-evening game counts for today). */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1, 12));
}

/** Today's mission: one playable game, the same all day, different from day to day. */
export function missionFor(day: string, games: GameId[], profileId: number): GameId {
  let h = profileId * 31;
  for (const ch of day) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return games[h % games.length];
}

/** Playing on consecutive days builds the streak; a missed day starts it again (gently, at 1). */
export function updateStreak(meta: ProfileMeta, today: string): ProfileMeta {
  const { lastDay, count, best = 0 } = meta.streak;
  if (lastDay === today) return meta;
  const next = lastDay === previousDay(today) ? count + 1 : 1;
  return { ...meta, streak: { count: next, lastDay: today, best: Math.max(best, next) } };
}

export function starBalance(earned: number, meta: ProfileMeta) {
  return Math.max(0, earned - meta.spent);
}

export const MISSION_BONUS = 3;

// ---------------------------------------------------------------------------------------------
// Shops

export interface Food {
  id: string;
  name: string;
  cost: number;
}
export const FOODS: Food[] = [
  { id: 'berry', name: 'Space berries', cost: 1 },
  { id: 'cheese', name: 'Moon cheese', cost: 1 },
  { id: 'cookie', name: 'Star cookie', cost: 2 },
];

export interface Outfit {
  id: string;
  name: string;
  cost: number;
  family: boolean; // family plan only
}
export const OUTFITS: Outfit[] = [
  { id: 'party', name: 'Party hat', cost: 4, family: false },
  { id: 'bow', name: 'Bow', cost: 4, family: false },
  { id: 'shades', name: 'Sunglasses', cost: 6, family: false },
  { id: 'flower', name: 'Flower', cost: 6, family: true },
  { id: 'cap', name: 'Star cap', cost: 8, family: true },
  { id: 'crown', name: 'Crown', cost: 10, family: true },
];

export interface ShipItem {
  id: string;
  name: string;
  cost: number;
  kind: 'paint' | 'part';
  colour?: string;
}
export const SHIP_ITEMS: ShipItem[] = [
  { id: 'paint-coral', name: 'Coral paint', cost: 5, kind: 'paint', colour: '#F5544C' },
  { id: 'paint-leaf', name: 'Leaf paint', cost: 5, kind: 'paint', colour: '#90DB68' },
  { id: 'paint-star', name: 'Sunny paint', cost: 5, kind: 'paint', colour: '#FCD00A' },
  { id: 'paint-lilac', name: 'Lilac paint', cost: 5, kind: 'paint', colour: '#B27EE7' },
  { id: 'flag', name: 'Flag', cost: 5, kind: 'part' },
  { id: 'lights', name: 'Party lights', cost: 6, kind: 'part' },
  { id: 'fins', name: 'Fins', cost: 8, kind: 'part' },
  { id: 'dish', name: 'Space dish', cost: 10, kind: 'part' },
  { id: 'booster', name: 'Rocket booster', cost: 12, kind: 'part' },
];

export interface Sticker {
  id: string;
  name: string;
  how: string; // how to earn it, shown on locked stickers
  shape: 'star' | 'heart' | 'planet' | 'flame' | 'book' | 'alien' | 'medal';
  colour: string;
}
export const STICKERS: Sticker[] = [
  { id: 'first-rescue', name: 'First rescue', how: 'Rescue your first alien', shape: 'alien', colour: '#90DB68' },
  { id: 'streak-3', name: '3-day streak', how: 'Play 3 days in a row', shape: 'flame', colour: '#F18B0F' },
  { id: 'streak-7', name: '7-day streak', how: 'Play 7 days in a row', shape: 'flame', colour: '#F5544C' },
  { id: 'words-10', name: 'Word reader', how: 'Read 10 different words', shape: 'book', colour: '#239FF8' },
  { id: 'words-25', name: 'Super reader', how: 'Read 25 different words', shape: 'book', colour: '#B27EE7' },
  { id: 'planet-1', name: 'Planet Sizzle', how: 'Meet every sound on Planet 1', shape: 'planet', colour: '#90DB68' },
  { id: 'planet-2', name: 'Planet Bounce', how: 'Meet every sound on Planet 2', shape: 'planet', colour: '#239FF8' },
  { id: 'missions-5', name: 'Mission star', how: 'Finish 5 daily missions', shape: 'medal', colour: '#FCD00A' },
];

export interface StickerStats {
  rescued: number;
  wordsRead: number;
  planetsDone: number;
}

/** All stickers the child qualifies for (already-awarded ones included). */
export function earnedStickers(meta: ProfileMeta, stats: StickerStats): string[] {
  const best = Math.max(meta.streak.best ?? 0, meta.streak.count);
  const got: string[] = [];
  if (stats.rescued >= 1) got.push('first-rescue');
  if (best >= 3) got.push('streak-3');
  if (best >= 7) got.push('streak-7');
  if (stats.wordsRead >= 10) got.push('words-10');
  if (stats.wordsRead >= 25) got.push('words-25');
  if (stats.planetsDone >= 1) got.push('planet-1');
  if (stats.planetsDone >= 2) got.push('planet-2');
  if (meta.missionsDone >= 5) got.push('missions-5');
  return got;
}
