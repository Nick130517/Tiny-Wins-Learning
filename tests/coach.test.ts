/// <reference types="node" />
// Simulates children playing many sessions across every game and both free planets,
// and checks the coach's rules hold. Run: npm test
import assert from 'node:assert/strict';
import { uk } from '../src/content/packs/uk';
import { heardWord } from '../src/audio/wordMatch';
import {
  GAMES,
  applyAnswer,
  buildReport,
  chooseNextRound,
  completePractice,
  countsTowardsLength,
  emptyRecord,
  findIntro,
  gameAvailable,
  getRecord,
  isScored,
  isSessionDone,
  knownSounds,
  metSounds,
  mulberry32,
  newSession,
  noteRound,
  planetComplete,
  rescuedAliens,
  sameSound,
  seenRecords,
  setClipCheck,
  unlockedSounds,
  updateRecord,
  type GameId,
  type Records,
  type Round,
} from '../src/coach/coach';
import { dayKey, missionFor, updateStreak, earnedStickers, emptyMeta } from '../src/coach/rewards';

const DAY = 86400000;
const SPELLING_ONLY = ['ck', 'ff', 'll', 'ss'];
const graphemes = new Set(uk.sounds.map((s) => s.id));

/** A simulated child: answers right with probability `skill`. */
function play(skill: number, sessions: number, seed: number) {
  const rng = mulberry32(seed);
  const childRng = mulberry32(seed + 99);
  let records: Records = {};
  let now = Date.UTC(2027, 0, 1);
  const typeCounts: Record<string, number> = {};
  let maxMissStreak = 0;
  let planetId = 1;
  for (let s = 0; s < sessions; s++) {
    if (planetId === 1 && planetComplete(uk, 1, records)) planetId = 2;
    const playable = GAMES.filter((g) => gameAvailable(g, uk, planetId, records));
    const game: GameId = playable[s % playable.length];
    let session = newSession(planetId, 8, game);
    let scoredAtIntro = -99;
    const introDue = () => session.scoredRounds - scoredAtIntro >= 2;
    if (introDue()) session.pendingIntro = findIntro(uk, planetId, records);
    let guard = 0;
    while (!isSessionDone(session)) {
      assert.ok(guard++ < 80, 'session must end');
      const round = chooseNextRound(uk, records, session, now, rng);
      typeCounts[round.type] = (typeCounts[round.type] ?? 0) + 1;
      checkRound(round, records, planetId);
      session = noteRound(session, round);
      if (round.type === 'new-sound') {
        records = seenRecords(records, 'sound', [round.sound], now);
        scoredAtIntro = session.scoredRounds;
      } else if (isScored(round)) {
        const ok = childRng() < skill;
        const res = applyAnswer(records, session, round, ok, ok ? 2500 : 6000, now, rng, uk);
        records = res.records;
        session = res.session;
        maxMissStreak = Math.max(maxMissStreak, session.missStreak);
      } else if (countsTowardsLength(round)) {
        session = completePractice(session);
      }
      if (!session.pendingIntro && introDue()) session.pendingIntro = findIntro(uk, planetId, records);
      now += 20000;
    }
    now += DAY;
  }
  return { records, typeCounts, maxMissStreak, planetId };
}

function checkRound(round: Round, records: Records, planetId: number) {
  const known = new Set(knownSounds(uk, planetId, records));
  const unlockedAll = new Set([...known, ...unlockedSounds(uk, planetId, records)]);
  if (round.type === 'sound-hunt' || round.type === 'word-match' || round.type === 'tricky') {
    assert.ok(round.options.includes(round.target), 'options include the answer');
    assert.equal(new Set(round.options).size, round.options.length, 'no duplicate options');
    assert.ok(round.options.length >= 2, 'at least two options');
  }
  if (round.type === 'sound-hunt' || round.type === 'meteor' || round.type === 'bubbles') {
    assert.ok(known.has(round.target), `only introduced sounds are asked (${round.target})`);
    assert.ok(!SPELLING_ONLY.includes(round.target), 'spelling patterns are never asked on their own');
  }
  if (round.type === 'sound-hunt') {
    for (const o of round.options) {
      assert.ok(unlockedAll.has(o), 'only unlocked letters shown');
      if (o !== round.target) assert.ok(!sameSound(o, round.target), `no same-sound rival (${o} vs ${round.target})`);
    }
  }
  if (round.type === 'meteor' || round.type === 'bubbles') {
    const list = round.type === 'meteor' ? round.drops : round.bubbles;
    const hits = list.filter((x) => x === round.target).length;
    assert.ok(hits >= 2, 'at least two targets to catch');
    for (const x of list) if (x !== round.target) assert.ok(!sameSound(x, round.target), 'no same-sound decoys');
    if (round.type === 'meteor') assert.equal(round.drops[0], round.target, 'first meteor is the target');
  }
  if (round.type === 'word-match') {
    for (const o of round.options) {
      const w = uk.words.find((x) => x.id === o)!;
      for (const s of w.sounds) assert.ok(known.has(s), `word ${o} uses only known sounds`);
    }
  }
  if (round.type === 'build') {
    const w = uk.words.find((x) => x.id === round.word)!;
    const pool = round.tiles.slice();
    for (const s of w.sounds) {
      const i = pool.indexOf(s);
      assert.ok(i >= 0, `build tiles include ${s} for ${w.id}`);
      pool.splice(i, 1);
    }
    for (const spare of pool) assert.ok(!w.sounds.some((s) => sameSound(s, spare)), `no confusing spare tile ${spare} for ${w.id}`);
    for (const t of round.tiles) assert.ok(graphemes.has(t));
  }
  if (round.type === 'sort') {
    const list = round.real ? uk.words : uk.alienWords;
    assert.ok(list.some((x) => x.id === round.item), 'sort item exists in the right list');
  }
}

// 0. Content sanity: every word is spelled by its sounds, every sound has audio-shaped keys.
{
  for (const w of [...uk.words, ...uk.alienWords]) {
    assert.equal(w.sounds.join(''), w.text, `${w.text} sounds spell the word`);
    for (const s of w.sounds) assert.ok(graphemes.has(s), `${w.text}: unknown sound ${s}`);
    const firstPlanetWithAll = uk.planets.findIndex((p, i) => w.sounds.every((s) => uk.planets.slice(0, i + 1).some((q) => q.sounds.includes(s)))) + 1;
    assert.ok(firstPlanetWithAll <= w.planet, `${w.text} is readable on its planet`);
  }
  const alienIds = new Set(uk.aliens.map((a) => a.id));
  for (const s of uk.sounds) if (s.alien) assert.ok(alienIds.has(s.alien), `alien ${s.alien} exists`);
  assert.equal(new Set(uk.words.map((w) => w.id)).size, uk.words.length, 'no duplicate words');
}

// 1. A strong reader works through Planet 1, opens Planet 2 and plays every game.
{
  // 70 sessions: with ~190 words there's more reading practice per sound, so Planet 1 takes a few more games.
  const { records, typeCounts, planetId } = play(0.95, 70, 1);
  assert.deepEqual(unlockedSounds(uk, 1, records), uk.planets[0].sounds, 'all of Planet 1 unlocked');
  assert.equal(planetId, 2, 'moves on to Planet 2');
  assert.ok(metSounds(uk, 2, records).length >= 8, 'meets plenty of Planet 2 sounds');
  const aliens = rescuedAliens(uk, records);
  assert.ok(aliens.length >= 10, `rescues many aliens (got ${aliens.length})`);
  for (const t of ['sound-hunt', 'word-match', 'blend', 'real-or-alien', 'tricky', 'new-sound', 'meteor', 'bubbles', 'build', 'sort']) {
    assert.ok((typeCounts[t] ?? 0) > 0, `round type ${t} appears`);
  }
  const report = buildReport(uk, 1, records);
  assert.ok(report.solid.length >= 6, 'report lists solid sounds');
  console.log('strong reader:', { planetId, aliens: aliens.length, met2: metSounds(uk, 2, records).join(' '), typeCounts });
}

// 2. A child who finds it hard is never stuck forever and never faces more than 3 misses before a break.
{
  const { records, maxMissStreak, typeCounts } = play(0.45, 40, 7);
  assert.ok(maxMissStreak <= 3, `miss streak capped by dance break (got ${maxMissStreak})`);
  assert.ok((typeCounts['dance-break'] ?? 0) > 0, 'dance breaks happen when struggling');
  console.log('struggling reader:', { unlocked: unlockedSounds(uk, 1, records).join(''), typeCounts, maxMissStreak });
}

// 3. Scores move the right way.
{
  let r = emptyRecord('sound', 's');
  r = updateRecord(r, true, 1000, 1);
  const afterRight = r.score;
  assert.ok(afterRight > 0, 'right answer raises score');
  const slow = updateRecord(emptyRecord('sound', 's'), true, 9000, 1).score;
  assert.ok(slow < afterRight, 'quick right raises more than slow right');
  r = updateRecord(r, false, 1000, 2);
  assert.ok(r.score < afterRight, 'wrong answer lowers score');
  assert.equal(getRecord({}, 'word', 'sat').seen, 0);
}

// 4. A brand-new child starts with s, a, t and meets s first; word games wait until words exist.
{
  assert.deepEqual(unlockedSounds(uk, 1, {}), ['s', 'a', 't']);
  assert.equal(findIntro(uk, 1, {}), 's');
  assert.ok(gameAvailable('meteor', uk, 1, {}));
  assert.ok(!gameAvailable('build', uk, 1, {}), 'build-a-word waits for words');
  assert.ok(!planetComplete(uk, 1, {}));
}

// 5. Rewards never go backwards: a rescued alien stays rescued after a bad day.
{
  let r = emptyRecord('sound', 's');
  for (let i = 0; i < 8; i++) r = updateRecord(r, true, 1000, i);
  assert.ok(rescuedAliens(uk, { [r.key]: r }).includes('mip'), 'mastering s rescues Mip');
  let bad = r;
  for (let i = 0; i < 6; i++) bad = updateRecord(bad, false, 1000, 100 + i);
  assert.ok(rescuedAliens(uk, { [bad.key]: bad }).includes('mip'), 'Mip stays rescued');
  assert.ok(buildReport(uk, 1, { [bad.key]: bad }).workingOn.includes('s'), 'parent report stays honest');
}

// 6. Read-aloud matching: finds the word among the recogniser's guesses, never invents a match.
{
  assert.ok(heardWord('sat', ['Sat.']), 'case and punctuation ignored');
  assert.ok(heardWord('sat', ['that', 'sad', 'sat']), 'any alternative counts');
  assert.ok(heardWord('pin', ['I said pin']), 'word inside a phrase counts');
  assert.ok(heardWord('in', ['inn']), 'look-alike spelling counts');
  assert.ok(!heardWord('sat', ['sad', 'set']), 'a different word does not count');
  assert.ok(!heardWord('at', ['that', 'cat']), 'no partial-word matches');
  for (const w of uk.words) assert.ok(heardWord(w.text, [w.text]), w.text);
}

// 7. Daily mission and streak.
{
  const d1 = dayKey(new Date(2027, 0, 5, 9));
  const d2 = dayKey(new Date(2027, 0, 6, 20));
  const d4 = dayKey(new Date(2027, 0, 8, 8));
  assert.equal(d1, '2027-01-05');
  let meta = emptyMeta();
  meta = updateStreak(meta, d1);
  assert.equal(meta.streak.count, 1);
  meta = updateStreak(meta, d1);
  assert.equal(meta.streak.count, 1, 'same day does not double count');
  meta = updateStreak(meta, d2);
  assert.equal(meta.streak.count, 2, 'next day continues');
  meta = updateStreak(meta, d4);
  assert.equal(meta.streak.count, 1, 'a missed day starts again');
  const games: GameId[] = ['quiz', 'meteor', 'bubbles'];
  assert.ok(games.includes(missionFor(d1, games, 1)), 'mission is a playable game');
  assert.equal(missionFor(d1, games, 1), missionFor(d1, games, 1), 'same mission all day');
  const st = earnedStickers({ ...emptyMeta(), streak: { count: 3, lastDay: d1 }, missionsDone: 5 }, { rescued: 1, wordsRead: 12, planetsDone: 1 });
  for (const id of ['first-rescue', 'streak-3', 'words-10', 'planet-1', 'missions-5']) assert.ok(st.includes(id), `sticker ${id}`);
}

console.log('coach tests passed');

// Freshness: within a game, a word doesn't come back for a few rounds; unrecorded words never come up.
{
  const rng = mulberry32(7);
  const now = Date.UTC(2027, 0, 1);
  let records: Records = {};
  for (const sd of uk.planets[0].sounds) {
    records[`sound:${sd}`] = { ...emptyRecord('sound', sd), score: 0.9, best: 0.9, seen: 9, correct: 8, lastSeen: now - 86400000 };
  }
  for (const game of ['rocket', 'build', 'quiz'] as GameId[]) {
    let session = newSession(1, 40, game);
    const seen: string[] = [];
    for (let i = 0; i < 30; i++) {
      const r = chooseNextRound(uk, records, session, now, rng);
      session = noteRound(session, r);
      const t = r.type === 'blend' || r.type === 'build' ? r.word : r.type === 'word-match' ? r.target : null;
      if (t) {
        assert.ok(!seen.slice(-5).includes(t), `${game}: ${t} repeated within 5 word rounds`);
        seen.push(t);
      }
    }
    assert.ok(new Set(seen).size >= Math.min(seen.length, 12), `${game}: plenty of different words (${new Set(seen).size})`);
  }
  // Pretend only the original words are recorded: the new ones must never be picked.
  const recorded = new Set('at in it an am sat pat tap mat map man pan nap tan sad mad dad pad tip sit pit pin tin dip sip did dim'.split(' '));
  setClipCheck((key) => !key.startsWith('words/') || recorded.has(key.slice(6)));
  let session = newSession(1, 60, 'rocket');
  for (let i = 0; i < 60; i++) {
    const r = chooseNextRound(uk, records, session, now, rng);
    session = noteRound(session, r);
    if (r.type === 'blend') assert.ok(recorded.has(r.word), `unrecorded word ${r.word} picked`);
  }
  setClipCheck(() => true);
  console.log('freshness and recording checks passed');
}
