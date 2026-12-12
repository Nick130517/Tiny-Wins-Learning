// The smart coach: plain rules that run on the phone, no AI and no servers.
// Track -> Update -> Choose next -> Spot frustration -> Talk -> Report (see the plan doc).
// This file has no React Native imports so it can be unit-tested with plain Node.

import type { LanguagePack, SoundId, ZibLineKey } from '../content/types';

export type ItemKind = 'sound' | 'word' | 'alien' | 'tricky';

export interface MasteryRecord {
  key: string; // `${kind}:${id}`
  kind: ItemKind;
  id: string;
  score: number; // 0..1 confidence
  seen: number;
  correct: number;
  streak: number; // positive = right in a row, negative = wrong in a row
  lastSeen: number; // epoch ms, 0 = never
  best: number; // highest score ever reached: rewards never go backwards
}

export type Records = Record<string, MasteryRecord>;

/** The games a child can pick on a planet. */
export type GameId = 'quiz' | 'meteor' | 'bubbles' | 'build' | 'sort' | 'rocket';
export const GAMES: GameId[] = ['quiz', 'meteor', 'bubbles', 'build', 'sort', 'rocket'];
/** Marked rounds per game at the default length (8 questions); scaled by the grown-up's setting. */
export const GAME_LENGTH: Record<GameId, number> = { quiz: 8, meteor: 5, bubbles: 5, build: 5, sort: 8, rocket: 5 };

export type Round =
  | { type: 'new-sound'; sound: SoundId }
  | { type: 'sound-hunt'; target: SoundId; options: SoundId[] }
  | { type: 'word-match'; target: string; options: string[] }
  | { type: 'blend'; word: string }
  | { type: 'real-or-alien'; real: string; alien: string; realFirst: boolean }
  | { type: 'tricky'; target: string; options: string[] }
  | { type: 'meteor'; target: SoundId; drops: SoundId[] }
  | { type: 'bubbles'; target: SoundId; bubbles: SoundId[] }
  | { type: 'build'; word: string; tiles: SoundId[] }
  | { type: 'sort'; item: string; real: boolean }
  | { type: 'dance-break' };

export type RoundType = Round['type'];

export interface SessionState {
  planetId: number;
  game: GameId;
  scoredRounds: number; // rounds that count towards the session length
  targetLength: number;
  missStreak: number;
  lastTypes: RoundType[];
  lastTarget: string | null;
  pendingIntro: SoundId | null; // a newly unlocked sound to introduce
  stars: number;
  easyNext: boolean;
  recent: string[]; // the last few round targets, so the same word doesn't keep coming back
}

export const SOLID_SCORE = 0.7;
export const MASTERED_SCORE = 0.8;
export const FAST_MS = 4000;

export const keyOf = (kind: ItemKind, id: string) => `${kind}:${id}`;

export function emptyRecord(kind: ItemKind, id: string): MasteryRecord {
  return { key: keyOf(kind, id), kind, id, score: 0, seen: 0, correct: 0, streak: 0, lastSeen: 0, best: 0 };
}

export function getRecord(records: Records, kind: ItemKind, id: string): MasteryRecord {
  return records[keyOf(kind, id)] ?? emptyRecord(kind, id);
}

/** Update: right and quick raises the score; wrong lowers it. */
export function updateRecord(rec: MasteryRecord, correct: boolean, responseMs: number, now: number): MasteryRecord {
  let score = rec.score;
  if (correct) {
    const gain = responseMs <= FAST_MS ? 0.22 : 0.12;
    score = score + gain * (1 - score);
  } else {
    score = score - 0.25 * score - 0.03;
  }
  score = Math.round(Math.max(0, Math.min(1, score)) * 1000) / 1000;
  return {
    ...rec,
    score,
    best: Math.max(rec.best ?? 0, score),
    seen: rec.seen + 1,
    correct: rec.correct + (correct ? 1 : 0),
    streak: correct ? Math.max(1, rec.streak + 1) : Math.min(-1, rec.streak - 1),
    lastSeen: now,
  };
}

/** Exposure without marking (new-sound intros): counts as met, no score change. */
export function markSeen(rec: MasteryRecord, now: number): MasteryRecord {
  return { ...rec, lastSeen: now };
}

export const isSolid = (r: MasteryRecord) => r.score >= SOLID_SCORE && r.seen >= 3;
export const isMastered = (r: MasteryRecord) => r.score >= MASTERED_SCORE && r.seen >= 4;
/** For rewards (aliens, ship repairs): once mastered, always mastered, even if a later day goes badly. */
export const everMastered = (r: MasteryRecord) => (r.best ?? 0) >= MASTERED_SCORE && r.seen >= 4;
const met = (r: MasteryRecord) => r.seen > 0 || r.lastSeen > 0;

// ---------------------------------------------------------------------------------------------
// Sounds, planets and what a child can meet

/** Spellings that make the same sound. Never offer two of these as rival answers. */
const SAME_SOUND: SoundId[][] = [
  ['c', 'k', 'ck'],
  ['f', 'ff'],
  ['l', 'll'],
  ['s', 'ss'],
];
export function sameSound(a: SoundId, b: SoundId) {
  return a === b || SAME_SOUND.some((g) => g.includes(a) && g.includes(b));
}
/** Two-letter spellings that only appear in words; they're never asked as a sound on their own. */
const SPELLING_ONLY = new Set<SoundId>(['ck', 'ff', 'll', 'ss']);

export function planetOf(pack: LanguagePack, planetId: number) {
  return pack.planets.find((p) => p.id === planetId);
}

/** Every sound from the planets before this one. */
export function earlierSounds(pack: LanguagePack, planetId: number): SoundId[] {
  return pack.planets.filter((p) => p.id < planetId).flatMap((p) => p.sounds);
}

/** Sounds the child can meet now on this planet. A new sound unlocks only when the current ones are solid. */
export function unlockedSounds(pack: LanguagePack, planetId: number, records: Records): SoundId[] {
  const planet = planetOf(pack, planetId);
  if (!planet) return [];
  const order = planet.sounds;
  let n = Math.min(planet.start || 1, order.length);
  // Once a sound has been met it stays unlocked, even if scores dip later.
  while (n < order.length && met(getRecord(records, 'sound', order[n]))) n += 1;
  while (n < order.length) {
    const current = order.slice(0, n).filter((s) => !SPELLING_ONLY.has(s)).map((s) => getRecord(records, 'sound', s));
    const allSolid = current.every(isSolid);
    // Safety valves so a child is never stuck: plenty of practice with a fair average, or lots of
    // practice full stop (like a teacher moving the class on and revisiting later).
    const avg = current.reduce((a, r) => a + r.score, 0) / Math.max(1, current.length);
    const practised = current.every((r) => r.seen >= 6) && avg >= 0.6;
    const lotsOfPractice = current.every((r) => r.seen >= 14);
    if (allSolid || practised || lotsOfPractice) n += 1;
    else break;
  }
  return order.slice(0, n);
}

/** Unlocked sounds on this planet the child has actually been introduced to. */
export function metSounds(pack: LanguagePack, planetId: number, records: Records): SoundId[] {
  const unlocked = unlockedSounds(pack, planetId, records);
  const m = unlocked.filter((s) => met(getRecord(records, 'sound', s)));
  return m.length ? m : unlocked.slice(0, 1);
}

/** Everything the child can read with on this planet: earlier planets plus what they've met here. */
export function knownSounds(pack: LanguagePack, planetId: number, records: Records): SoundId[] {
  return [...earlierSounds(pack, planetId), ...metSounds(pack, planetId, records)];
}

/** Sounds that can be asked on their own (no 'ck', 'ff' ...). */
function askable(sounds: SoundId[]) {
  return sounds.filter((s) => !SPELLING_ONLY.has(s));
}

/** A planet's sounds have all been met: the next planet's door opens. */
export function planetComplete(pack: LanguagePack, planetId: number, records: Records): boolean {
  const planet = planetOf(pack, planetId);
  if (!planet || !planet.sounds.length) return false;
  return planet.sounds.every((s) => met(getRecord(records, 'sound', s)));
}

// Words only come up once their recording exists. The app installs a real check at start-up;
// until then (and in tests) every word counts as recorded.
let clipCheck: (audioKey: string) => boolean = () => true;
export function setClipCheck(fn: (audioKey: string) => boolean) {
  clipCheck = fn;
}

export function availableWords(pack: LanguagePack, planetId: number, known: SoundId[]) {
  const set = new Set(known);
  return pack.words.filter((w) => w.planet <= planetId && w.sounds.every((s) => set.has(s)) && clipCheck(w.audio));
}

export function availableAlienWords(pack: LanguagePack, planetId: number, known: SoundId[]) {
  const set = new Set(known);
  return pack.alienWords.filter((w) => w.planet <= planetId && w.sounds.every((s) => set.has(s)) && clipCheck(w.audio));
}

export function availableTricky(pack: LanguagePack, planetId: number, records: Records) {
  if (planetId === 1 && metSounds(pack, 1, records).length < 4) return [];
  return pack.trickyWords.filter((t) => t.planet <= planetId);
}

/** Can this game be played yet? Word games need a few words the child can read. */
export function gameAvailable(game: GameId, pack: LanguagePack, planetId: number, records: Records): boolean {
  const known = knownSounds(pack, planetId, records);
  const words = availableWords(pack, planetId, known);
  if (game === 'build' || game === 'rocket') return words.length >= 3;
  if (game === 'sort') return words.length >= 2 && availableAlienWords(pack, planetId, known).length >= 1;
  return true;
}

// ---------------------------------------------------------------------------------------------
// Choosing

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function weightedPick<T>(items: T[], weight: (t: T) => number, rng: Rng): T {
  const ws = items.map((t) => Math.max(0.0001, weight(t)));
  const total = ws.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

const DAY = 24 * 60 * 60 * 1000;
const RECENT_MS = 15 * 60 * 1000;

/** Choose next: weak items and items not seen for a while come up more (spaced repetition). */
export function needWeight(rec: MasteryRecord, now: number): number {
  const weakness = 1 - rec.score;
  const fresh = rec.seen === 0 ? 0.4 : 0;
  const days = rec.lastSeen ? (now - rec.lastSeen) / DAY : 0;
  const due = rec.seen > 0 ? Math.min(0.6, days * 0.15) : 0;
  return 0.08 + weakness + fresh + due;
}

/** Words that differ by one letter make the best distractors (sat / sit / sad). */
function closeness(a: string, b: string): number {
  if (a.length !== b.length) return 0;
  let same = 0;
  for (let i = 0; i < a.length; i++) if (a[i] === b[i]) same++;
  return same;
}

function pickDistractors(target: string, pool: string[], count: number, rng: Rng, preferClose: boolean, isSound = false): string[] {
  const others = shuffle(
    pool.filter((p) => p !== target && !(isSound && sameSound(p, target))),
    rng,
  );
  if (preferClose) others.sort((a, b) => closeness(target, b) - closeness(target, a));
  return others.slice(0, count);
}

export function newSession(planetId: number, targetLength: number, game: GameId = 'quiz'): SessionState {
  return {
    planetId,
    game,
    scoredRounds: 0,
    targetLength,
    missStreak: 0,
    lastTypes: [],
    lastTarget: null,
    pendingIntro: null,
    stars: 0,
    easyNext: false,
    recent: [],
  };
}

export function isSessionDone(s: SessionState) {
  return s.scoredRounds >= s.targetLength;
}

/** The first unlocked sound the child has never met, if any, gets an introduction round. */
export function findIntro(pack: LanguagePack, planetId: number, records: Records): SoundId | null {
  const unlocked = unlockedSounds(pack, planetId, records);
  return unlocked.find((s) => !met(getRecord(records, 'sound', s))) ?? null;
}

export function chooseNextRound(pack: LanguagePack, records: Records, session: SessionState, now: number, rng: Rng): Round {
  const planetId = session.planetId;
  // Spot frustration: three misses in a row -> dance break, then something easy.
  if (session.missStreak >= 3) return { type: 'dance-break' };
  if (session.pendingIntro) return { type: 'new-sound', sound: session.pendingIntro };

  const metHere = metSounds(pack, planetId, records);
  const known = knownSounds(pack, planetId, records);
  const here = new Set(planetOf(pack, planetId)?.sounds ?? []);
  const words = availableWords(pack, planetId, known);
  const aliens = availableAlienWords(pack, planetId, known);
  const tricky = availableTricky(pack, planetId, records);
  const easy = session.easyNext || session.missStreak >= 2;
  const notLast = <T extends { id: string }>(xs: T[]) => (xs.length > 1 ? xs.filter((x) => x.id !== session.lastTarget) : xs);
  // Words: skip the ones used in the last few rounds (up to 5, never more than half the list).
  const fresh = <T extends { id: string }>(xs: T[]) => {
    const k = Math.min(5, Math.floor(xs.length / 2));
    const block = new Set((session.recent ?? []).slice(-k));
    const left = k > 0 ? xs.filter((x) => !block.has(x.id)) : xs;
    return left.length ? left : notLast(xs);
  };
  // Across games: something seen in the last quarter of an hour comes up much less.
  const notJustSeen = (rec: MasteryRecord) => (rec.lastSeen && now - rec.lastSeen < RECENT_MS ? 0.3 : 1);

  // This planet's sounds and words come up most; earlier ones are mixed in as review.
  const soundW = (s: string) => needWeight(getRecord(records, 'sound', s), now) * (here.has(s) ? 2.5 : 1);
  const wordW = (w: { id: string; planet: number }) => {
    const rec = getRecord(records, 'word', w.id);
    return needWeight(rec, now) * (w.planet === planetId ? 2.5 : 1) * notJustSeen(rec);
  };
  const alienW = (a: { id: string }) => {
    const rec = getRecord(records, 'alien', a.id);
    return needWeight(rec, now) * notJustSeen(rec);
  };

  const soundTargets = askable(known.filter((s) => here.has(s) ? metHere.includes(s) : true));
  const pickSound = (): SoundId => {
    const pool = notLast(soundTargets.map((id) => ({ id })));
    if (easy) return pool.slice().sort((a, b) => getRecord(records, 'sound', b.id).score - getRecord(records, 'sound', a.id).score)[0].id;
    return weightedPick(pool, (s) => soundW(s.id), rng).id;
  };
  // Distractor letters: introduced sounds first; borrow unlocked letters when there are too few.
  const letterPool = () => {
    const pool = askable(known);
    return pool.length >= 3 ? pool : askable([...known, ...unlockedSounds(pack, planetId, records)]);
  };

  let type: RoundType;
  switch (session.game) {
    case 'meteor':
      type = 'meteor';
      break;
    case 'bubbles':
      type = 'bubbles';
      break;
    case 'build':
      type = words.length ? 'build' : 'sound-hunt';
      break;
    case 'sort':
      type = words.length && aliens.length ? 'sort' : 'sound-hunt';
      break;
    case 'rocket':
      type = words.length ? 'blend' : 'sound-hunt';
      break;
    default: {
      // Listen and tap: a mix of quick question types.
      const options: { type: RoundType; w: number }[] = [{ type: 'sound-hunt', w: 0.4 }];
      if (words.length >= 3) options.push({ type: 'word-match', w: 0.3 });
      if (words.length >= 1 && aliens.length >= 1) options.push({ type: 'real-or-alien', w: 0.18 });
      if (tricky.length >= 3) options.push({ type: 'tricky', w: 0.12 });
      const allowed = easy
        ? options.filter((o) => o.type === 'sound-hunt')
        : options.filter((o) => !(session.lastTypes.length >= 2 && session.lastTypes.slice(-2).every((t) => t === o.type)));
      type = weightedPick(allowed.length ? allowed : options, (o) => o.w, rng).type;
    }
  }

  switch (type) {
    case 'sound-hunt': {
      const target = pickSound();
      const pool = letterPool();
      const distractors = pickDistractors(target, pool, easy || pool.length < 3 ? 1 : 2, rng, false, true);
      return { type, target, options: shuffle([target, ...distractors], rng) };
    }
    case 'meteor': {
      const target = pickSound();
      const others = pickDistractors(target, letterPool(), 4, rng, false, true);
      const hits = easy ? 2 : 3;
      const drops: SoundId[] = [];
      for (let i = 0; i < (easy ? 5 : 7) - hits; i++) drops.push(others[i % Math.max(1, others.length)] ?? target);
      for (let i = 0; i < hits; i++) drops.push(target);
      // The first meteor is always the target, so the child gets going straight away.
      const rest = shuffle(drops.slice(0, -1), rng);
      return { type, target, drops: [target, ...rest] };
    }
    case 'bubbles': {
      const target = pickSound();
      const others = pickDistractors(target, letterPool(), 4, rng, false, true);
      const hits = easy ? 2 : 3;
      const bubbles: SoundId[] = [];
      for (let i = 0; i < (easy ? 5 : 8) - hits; i++) bubbles.push(others[i % Math.max(1, others.length)] ?? target);
      for (let i = 0; i < hits; i++) bubbles.push(target);
      return { type, target, bubbles: shuffle(bubbles, rng) };
    }
    case 'word-match': {
      const target = weightedPick(fresh(words), wordW, rng).id;
      const distractors = pickDistractors(target, words.map((w) => w.id), 2, rng, true);
      return { type, target, options: shuffle([target, ...distractors], rng) };
    }
    case 'build': {
      const short = easy ? words.filter((w) => w.sounds.length <= 3) : words;
      const w = weightedPick(fresh(short.length ? short : words), wordW, rng);
      const extra = easy ? 0 : w.sounds.length >= 3 ? 2 : 1;
      const spare = pickDistractors('', askable(known).filter((s) => !w.sounds.some((ws) => sameSound(ws, s))), extra, rng, false);
      return { type, word: w.id, tiles: shuffle([...w.sounds, ...spare], rng) };
    }
    case 'sort': {
      const real = rng() < 0.55;
      if (real) return { type, item: weightedPick(fresh(words), wordW, rng).id, real: true };
      return { type, item: weightedPick(fresh(aliens), alienW, rng).id, real: false };
    }
    case 'blend': {
      const pool = fresh(words.filter((w) => w.sounds.length >= 2));
      const w = weightedPick(pool.length ? pool : words, wordW, rng);
      return { type, word: w.id };
    }
    case 'real-or-alien': {
      const real = weightedPick(fresh(words), wordW, rng);
      const alien = weightedPick(fresh(aliens), alienW, rng);
      return { type, real: real.id, alien: alien.id, realFirst: rng() < 0.5 };
    }
    case 'tricky': {
      const target = weightedPick(notLast(tricky), (t) => needWeight(getRecord(records, 'tricky', t.id), now), rng).id;
      const distractors = pickDistractors(target, tricky.map((t) => t.id), 2, rng, false);
      return { type, target, options: shuffle([target, ...distractors], rng) };
    }
    default:
      return { type: 'dance-break' };
  }
}

/** What a round is about, for repeat-avoidance. */
export function roundTarget(r: Round): string | null {
  switch (r.type) {
    case 'new-sound':
      return r.sound;
    case 'sound-hunt':
    case 'word-match':
    case 'tricky':
    case 'meteor':
    case 'bubbles':
      return r.target;
    case 'blend':
    case 'build':
      return r.word;
    case 'real-or-alien':
      return r.real;
    case 'sort':
      return r.item;
    default:
      return null;
  }
}

/** Sounding out with the rocket is practice, not a test; intros and breaks aren't marked either. */
export const isScored = (r: Round) => r.type !== 'dance-break' && r.type !== 'new-sound' && r.type !== 'blend';
/** Rocket rounds still count towards the game's length, so the game ends. */
export const countsTowardsLength = (r: Round) => isScored(r) || r.type === 'blend';

export interface AnswerResult {
  records: Records;
  session: SessionState;
  line: ZibLineKey;
}

const PRAISE: ZibLineKey[] = ['praise_well_done', 'praise_did_it', 'praise_knew'];

/** Apply an answer to the records and the session, and pick what Zib says. */
export function applyAnswer(
  records: Records,
  session: SessionState,
  round: Round,
  correct: boolean,
  responseMs: number,
  now: number,
  rng: Rng,
  pack?: LanguagePack,
): AnswerResult {
  const next: Records = { ...records };
  const soundsOf = (w: string) => pack?.words.find((x) => x.id === w)?.sounds ?? w.split('');
  const touch = (kind: ItemKind, id: string, ok: boolean) => {
    const r = updateRecord(getRecord(next, kind, id), ok, responseMs, now);
    next[r.key] = r;
  };
  // Reading or spelling a word is also evidence about each of its sounds, at a smaller weight.
  const nudgeSounds = (sounds: string[], ok: boolean) => {
    for (const s of new Set(sounds)) {
      const r = getRecord(next, 'sound', s);
      if (r.seen > 0) {
        const score = Math.round(Math.max(0, Math.min(1, r.score + (ok ? 0.03 : -0.02))) * 1000) / 1000;
        next[r.key] = { ...r, score, best: Math.max(r.best ?? 0, score) };
      }
    }
  };

  let line: ZibLineKey = correct ? PRAISE[Math.floor(rng() * PRAISE.length)] : 'help_try_again';
  switch (round.type) {
    case 'sound-hunt':
    case 'meteor':
    case 'bubbles':
      touch('sound', round.target, correct);
      if (correct) line = rng() < 0.5 ? 'praise_listening' : line;
      break;
    case 'word-match':
      touch('word', round.target, correct);
      nudgeSounds(soundsOf(round.target), correct);
      if (correct) line = 'praise_reading';
      break;
    case 'build':
      touch('word', round.word, correct);
      nudgeSounds(soundsOf(round.word), correct);
      if (correct) line = 'build_done';
      break;
    case 'real-or-alien':
      touch('word', round.real, correct);
      touch('alien', round.alien, correct);
      if (correct) line = 'praise_reading';
      break;
    case 'sort':
      touch(round.real ? 'word' : 'alien', round.item, correct);
      if (correct) line = 'praise_reading';
      break;
    case 'tricky':
      touch('tricky', round.target, correct);
      break;
    default:
      break;
  }

  const missStreak = correct ? 0 : session.missStreak + 1;
  if (!correct && missStreak === 1) line = 'help_try_again';
  if (!correct && missStreak === 2) line = 'help_easier';
  return {
    records: next,
    session: {
      ...session,
      scoredRounds: session.scoredRounds + 1,
      missStreak,
      stars: session.stars + (correct ? 1 : 0),
      easyNext: missStreak >= 2,
    },
    line,
  };
}

/** A sounding-out (rocket) round finished: it counts towards the game's length but isn't marked. */
export function completePractice(session: SessionState): SessionState {
  return { ...session, scoredRounds: session.scoredRounds + 1, stars: session.stars + 1 };
}

/** Record that a round happened (types and targets) so the next choice can avoid repeats. */
export function noteRound(session: SessionState, round: Round): SessionState {
  return {
    ...session,
    lastTypes: [...session.lastTypes, round.type].slice(-3),
    lastTarget: roundTarget(round),
    recent: [...(session.recent ?? []), roundTarget(round)].filter((x): x is string => !!x).slice(-8),
    pendingIntro: round.type === 'new-sound' ? null : session.pendingIntro,
    missStreak: round.type === 'dance-break' ? 0 : session.missStreak,
    easyNext: round.type === 'dance-break' ? true : session.easyNext,
  };
}

export function seenRecords(records: Records, kind: ItemKind, ids: string[], now: number): Records {
  const next = { ...records };
  for (const id of ids) {
    const r = getRecord(next, kind, id);
    next[r.key] = markSeen(r, now);
  }
  return next;
}

/** Aliens rescued = sounds mastered; each sound (not spelling pattern) has its own alien. */
export function rescuedAliens(pack: LanguagePack, records: Records): string[] {
  return pack.sounds.filter((s) => s.alien && everMastered(getRecord(records, 'sound', s.id))).map((s) => s.alien!);
}

/** Sounds mastered on a planet (for the ship repair lights). */
export function masteredOn(pack: LanguagePack, planetId: number, records: Records) {
  const sounds = askable(planetOf(pack, planetId)?.sounds ?? []);
  return { done: sounds.filter((s) => everMastered(getRecord(records, 'sound', s))).length, total: sounds.length };
}

export interface ParentReport {
  solid: SoundId[];
  workingOn: SoundId[];
  notStarted: SoundId[];
  wordsRead: number;
  tip: string | null;
}

/** Report: the same scores feed the parent view. */
export function buildReport(pack: LanguagePack, planetId: number, records: Records): ParentReport {
  const sounds = planetOf(pack, planetId)?.sounds ?? [];
  const solid: SoundId[] = [];
  const workingOn: SoundId[] = [];
  const notStarted: SoundId[] = [];
  for (const s of sounds) {
    const r = getRecord(records, 'sound', s);
    if (!met(r)) notStarted.push(s);
    else if (isSolid(r) || (SPELLING_ONLY.has(s) && r.seen === 0)) solid.push(s);
    else workingOn.push(s);
  }
  const wordsRead = pack.words.filter((w) => w.planet === planetId && getRecord(records, 'word', w.id).correct > 0).length;
  const weakest = workingOn
    .filter((s) => !SPELLING_ONLY.has(s))
    .sort((a, b) => getRecord(records, 'sound', a).score - getRecord(records, 'sound', b).score)[0];
  return { solid, workingOn, notStarted, wordsRead, tip: weakest ? pack.parentTips[weakest] ?? null : null };
}
