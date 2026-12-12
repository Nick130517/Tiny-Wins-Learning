import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useApp } from '../../app/AppContext';
import { native, Zib, type ZibMood } from '../../components/art';
import { Button, Card, H2, IconButton, ProgressDots, Screen, SpeechBubble } from '../../components/ui';
import { uk } from '../../content/packs/uk';
import type { ZibLineKey } from '../../content/types';
import {
  GAME_LENGTH,
  applyAnswer,
  chooseNextRound,
  completePractice,
  findIntro,
  isScored,
  isSessionDone,
  mulberry32,
  newSession,
  noteRound,
  rescuedAliens,
  seenRecords,
  type GameId,
  type Records,
  type Round,
  type SessionState,
} from '../../coach/coach';
import { effect, hasClip, play, stopAudio, zibKey } from '../../audio/player';
import { listeningSupported, micGranted } from '../../audio/listen';
import { colors, fonts } from '../../theme';
import { StarBurst } from './parts';
import { NewSoundRound, RealOrAlienRound, SoundHuntRound, TrickyRound, WordMatchRound, type RoundApi } from './rounds';
import { BlendRound } from './Blend';
import { DanceBreakRound } from './Dance';
import { stopMusic } from '../../audio/music';
import { BubblesRound, BuildRound, MeteorRound, SortRound } from './games';
import type { SessionSummary } from './types';

const INTRO_LINE: Record<GameId, ZibLineKey> = {
  quiz: 'quiz_intro',
  meteor: 'meteor_intro',
  bubbles: 'bubble_intro',
  build: 'build_intro',
  sort: 'sort_intro',
  rocket: 'rocket_intro',
};

export default function SessionScreen({ planetId, game }: { planetId: number; game: GameId }) {
  useKeepAwake();
  const app = useApp();
  const { settings, saveRecords, replace, back, finishGame, updateMeta } = app;
  const length = Math.max(3, Math.round((GAME_LENGTH[game] * settings.sessionLength) / 8));

  const rng = useRef(mulberry32(Date.now() % 2147483647)).current;
  const records = useRef<Records>(app.records);
  const session = useRef<SessionState>(newSession(planetId, length, game));
  const alive = useRef(true);
  const answered = useRef(false); // has the current round already been marked?
  const roundCount = useRef(0);
  const summary = useRef({
    startedAt: Date.now(),
    correct: 0,
    rounds: 0,
    wordsRead: [] as string[],
    readAloud: [] as string[],
    newSounds: [] as string[],
    rescuedBefore: rescuedAliens(uk, app.records),
    scoredAtIntro: -99, // space new sounds out: at least 2 marked questions between introductions
    danced: false,
  });
  const tips = useRef<string[]>(app.meta.tips);
  const crew = useRef(
    rescuedAliens(uk, app.records)
      .map((id) => uk.aliens.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => !!a),
  );

  const [round, setRound] = useState<Round | null>(null);
  const [roundId, setRoundId] = useState(0);
  const [line, setLine] = useState('');
  const [talking, setTalking] = useState(false);
  const [mood, setMood] = useState<ZibMood>('happy');
  const [burst, setBurst] = useState(0);
  const [dance, setDance] = useState(0);
  const [done, setDone] = useState(0);
  const [paused, setPaused] = useState(false);
  // Listening needs: the grown-up's switch, the say-it moments, a phone that supports it, and mic permission.
  const [canListen, setCanListen] = useState(false);
  useEffect(() => {
    if (!settings.readAloud || !settings.sayItMoments || !listeningSupported()) return;
    micGranted().then(setCanListen);
  }, [settings.readAloud, settings.sayItMoments]);

  const say = useCallback(async (key: ZibLineKey) => {
    if (!alive.current) return;
    setLine(uk.zibLines[key]);
    setTalking(true);
    // A line that hasn't been recorded yet borrows a similar line's clip (or stays silent).
    const fallback = uk.zibLineFallback[key];
    const clip = hasClip(zibKey(key)) || !fallback ? key : fallback;
    await play(zibKey(clip));
    if (alive.current) setTalking(false);
  }, []);

  const finish = useCallback(
    async (finished: boolean) => {
      if (!alive.current) return;
      alive.current = false;
      stopAudio();
      stopMusic();
      const s = summary.current;
      const after = rescuedAliens(uk, records.current);
      const reward = await finishGame({
        planetId,
        game,
        startedAt: s.startedAt,
        endedAt: Date.now(),
        rounds: session.current.scoredRounds,
        correct: s.correct,
        stars: session.current.stars,
        finished,
        records: records.current,
        danced: s.danced,
      });
      const result: SessionSummary = {
        planetId,
        game,
        startedAt: s.startedAt,
        endedAt: Date.now(),
        rounds: session.current.scoredRounds,
        correct: s.correct,
        stars: session.current.stars,
        wordsRead: Array.from(new Set(s.wordsRead)),
        readAloud: Array.from(new Set(s.readAloud)),
        newSounds: s.newSounds,
        rescued: after.filter((a) => !s.rescuedBefore.includes(a)),
        finished,
        missionBonus: reward.missionBonus,
        streak: reward.streak,
        newStickers: reward.newStickers,
        newPlanet: reward.newPlanet,
      };
      if (session.current.scoredRounds > 0 || s.newSounds.length > 0) replace({ name: 'end', summary: result });
      else back();
    },
    [planetId, game, replace, back, finishGame],
  );

  const next = useCallback(() => {
    if (!alive.current) return;
    if (isSessionDone(session.current)) {
      finish(true);
      return;
    }
    const introDue = session.current.scoredRounds - summary.current.scoredAtIntro >= 2;
    if (!session.current.pendingIntro && introDue) session.current = { ...session.current, pendingIntro: findIntro(uk, planetId, records.current) };
    const r = chooseNextRound(uk, records.current, session.current, Date.now(), rng);
    session.current = noteRound(session.current, r);
    if (r.type === 'new-sound') {
      const updated = seenRecords(records.current, 'sound', [r.sound], Date.now());
      records.current = updated;
      saveRecords([updated[`sound:${r.sound}`]], updated);
      summary.current.newSounds.push(r.sound);
      summary.current.scoredAtIntro = session.current.scoredRounds;
    }
    answered.current = false;
    roundCount.current += 1;
    if (r.type === 'dance-break') summary.current.danced = true;
    setMood(r.type === 'dance-break' ? 'cheer' : 'happy');
    setRound(r);
    setRoundId((n) => n + 1);
  }, [finish, planetId, rng, saveRecords]);

  /** Called by unmarked rounds when they finish. Sounding out (rocket) counts towards the game's length. */
  const roundDone = useCallback(() => {
    if (round?.type === 'blend' && !answered.current) {
      answered.current = true;
      session.current = completePractice(session.current);
      setDone(session.current.scoredRounds);
      setDance((d) => d + 1);
    }
    if (round?.type === 'dance-break' && roundCount.current === 0) {
      // The game opened with a dance: now Zib introduces the game.
      setRound(null);
      (async () => {
        setMood('happy');
        await say(INTRO_LINE[game]);
        next();
      })();
      return;
    }
    next();
  }, [round, next, say, game]);

  const answer = useCallback(
    async (correct: boolean, ms: number) => {
      const r = round;
      if (!r || !isScored(r) || answered.current) return;
      answered.current = true;
      const res = applyAnswer(records.current, session.current, r, correct, ms, Date.now(), rng, uk);
      const changed = Object.values(res.records).filter((x) => records.current[x.key] !== x);
      records.current = res.records;
      session.current = res.session;
      saveRecords(changed, res.records).catch(() => {});
      summary.current.rounds += 1;
      if (correct) {
        summary.current.correct += 1;
        if (r.type === 'word-match') summary.current.wordsRead.push(r.target);
        if (r.type === 'real-or-alien') summary.current.wordsRead.push(r.real);
        if (r.type === 'build') summary.current.wordsRead.push(r.word);
        if (r.type === 'sort' && r.real) summary.current.wordsRead.push(r.item);
        setBurst((b) => b + 1);
        setDance((d) => d + 1);
        setMood('cheer');
        effect('correct');
        if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        setMood('thinking');
        effect('gentle');
      }
      setDone(res.session.scoredRounds);
      // In the mini-games the child has already finished the task, so "listen once more" makes no sense.
      const finishedTask = r.type === 'meteor' || r.type === 'bubbles' || r.type === 'build' || r.type === 'sort';
      await say(!correct && finishedTask ? 'great_try' : res.line);
      if (alive.current) setMood('happy');
    },
    [round, rng, saveRecords, say],
  );

  const api: RoundApi = {
    say,
    answer,
    done: roundDone,
    alive: () => alive.current && !paused,
    sayItMoments: settings.sayItMoments,
    listen: canListen,
    onReadAloud: (w: string) => {
      summary.current.readAloud.push(w);
    },
    easy: session.current.easyNext || session.current.missStreak >= 2,
    first: roundCount.current <= 1,
    game,
    seenTip: (id: string) => tips.current.includes(id),
    markTip: (id: string) => {
      if (tips.current.includes(id)) return;
      tips.current = [...tips.current, id];
      updateMeta((m) => ({ ...m, tips: m.tips.includes(id) ? m.tips : [...m.tips, id] })).catch(() => {});
    },
    crew: crew.current,
    outfits: app.meta.outfits,
    zibDance: () => setDance((d) => d + 1),
  };

  useEffect(() => {
    alive.current = true;
    (async () => {
      const firstEver = Object.keys(records.current).length === 0;
      setMood('cheer');
      // Every third game opens with a dance break (not on the very first game).
      if (!firstEver && app.meta.gamesSinceDance >= 2) {
        summary.current.danced = true;
        setMood('cheer');
        setRound({ type: 'dance-break' });
        setRoundId((n) => n + 1);
        return; // the dance's "Back to the mission" button carries on with the intro below
      }
      await say(firstEver ? 'welcome' : INTRO_LINE[game]);
      if (firstEver && game !== 'quiz') await say(INTRO_LINE[game]);
      next();
    })();
    return () => {
      alive.current = false;
      stopAudio();
      stopMusic();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const renderRound = () => {
    if (!round) return null;
    switch (round.type) {
      case 'new-sound':
        return <NewSoundRound key={roundId} round={round} api={api} />;
      case 'sound-hunt':
        return <SoundHuntRound key={roundId} round={round} api={api} />;
      case 'word-match':
        return <WordMatchRound key={roundId} round={round} api={api} />;
      case 'blend':
        return <BlendRound key={roundId} round={round} api={api} />;
      case 'real-or-alien':
        return <RealOrAlienRound key={roundId} round={round} api={api} />;
      case 'tricky':
        return <TrickyRound key={roundId} round={round} api={api} />;
      case 'meteor':
        return <MeteorRound key={roundId} round={round} api={api} />;
      case 'bubbles':
        return <BubblesRound key={roundId} round={round} api={api} />;
      case 'build':
        return <BuildRound key={roundId} round={round} api={api} />;
      case 'sort':
        return <SortRound key={roundId} round={round} api={api} />;
      case 'dance-break':
        return <DanceBreakRound key={roundId} api={api} />;
    }
  };

  const fullHeight = round?.type === 'meteor';
  return (
    <Screen bg={colors.spaceDeep}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton
          label="Pause"
          onPress={() => {
            stopAudio();
            stopMusic();
            setPaused(true);
          }}
        >
          <View style={{ flexDirection: 'row', gap: 5 }}>
            <View style={{ width: 6, height: 18, borderRadius: 2, backgroundColor: colors.ink }} />
            <View style={{ width: 6, height: 18, borderRadius: 2, backgroundColor: colors.ink }} />
          </View>
        </IconButton>
        <ProgressDots total={length} done={done} />
        <View style={{ width: 48 }} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginTop: 6, minHeight: fullHeight ? 90 : 112 }}>
        <Zib size={fullHeight ? 84 : 104} mood={mood} talking={talking} line={colors.cream} dance={dance} />
        {line ? <SpeechBubble text={line} style={{ marginLeft: 14, flexShrink: 1 }} /> : null}
      </View>

      <View style={{ flex: 1, justifyContent: fullHeight ? 'flex-start' : 'center', paddingHorizontal: 16, paddingBottom: 24 }}>{renderRound()}</View>
      <StarBurst trigger={burst} />

      <Modal visible={paused} transparent animationType="fade" onRequestClose={() => setPaused(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(19,28,68,0.7)', justifyContent: 'center', padding: 28 }}>
          <Card colour={colors.cream}>
            <H2 style={{ textAlign: 'center' }}>Paused</H2>
            <Text style={{ fontFamily: fonts.body, fontSize: 16, color: colors.inkSoft, textAlign: 'center', marginTop: 4 }}>
              {session.current.stars} stars so far
            </Text>
            <View style={{ gap: 14, marginTop: 18 }}>
              <Button
                label="Keep playing"
                size="lg"
                onPress={() => {
                  setPaused(false);
                  // If the round was already marked, move on; otherwise restart it so its audio plays again.
                  if (answered.current) setTimeout(next, 0);
                  else setRoundId((n) => n + 1);
                }}
              />
              <Button
                label="Stop for now"
                colour={colors.white}
                onPress={() => {
                  setPaused(false);
                  finish(false);
                }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
