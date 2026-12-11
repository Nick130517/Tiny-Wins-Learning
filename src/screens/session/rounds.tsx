import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { Alien, native, Zib } from '../../components/art';
import { tapFeedback } from '../../components/ui';
import { uk } from '../../content/packs/uk';
import type { ZibLineKey } from '../../content/types';
import type { GameId, Round } from '../../coach/coach';
import { RocketArt } from '../../components/extras';
import { effect, play } from '../../audio/player';
import { colors, fonts } from '../../theme';
import { ListenButton, NextButton, Tile, type TileState } from './parts';
import { ReadAloudMoment } from './ReadAloud';

export interface RoundApi {
  say: (line: ZibLineKey) => Promise<void>;
  /** Report a marked answer. Resolves after the effect and Zib's reaction. */
  answer: (correct: boolean, responseMs: number) => Promise<void>;
  /** Move on to the next round. */
  done: () => void;
  alive: () => boolean;
  sayItMoments: boolean;
  /** Zib may listen for the word (grown-up turned it on, permission given, phone supports it). */
  listen: boolean;
  /** Called when Zib hears the child read a word aloud. */
  onReadAloud: (word: string) => void;
  /** The coach wants an easier round (after misses). */
  easy: boolean;
  /** First round of this game session (so repeated instructions can be skipped later). */
  first: boolean;
  game: GameId;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const soundAudio = (id: string) => uk.sounds.find((s) => s.id === id)!.audio;
const wordAudio = (id: string) => uk.words.find((w) => w.id === id)!.audio;
const alienAudio = (id: string) => uk.alienWords.find((w) => w.id === id)!.audio;
const trickyOf = (id: string) => uk.trickyWords.find((w) => w.id === id)!;

/** Shared logic for "hear it, then tap the matching one" rounds. */
function useChoice(api: RoundApi, target: string, promptAudio: string) {
  const [states, setStates] = useState<Record<string, TileState>>({});
  const [locked, setLocked] = useState(true);
  const shownAt = useRef(0);

  useEffect(() => {
    shownAt.current = Date.now();
    setLocked(false);
  }, []);

  const choose = async (id: string) => {
    if (locked) return;
    setLocked(true);
    const ms = Date.now() - shownAt.current;
    const ok = id === target;
    setStates({ [id]: ok ? 'right' : 'wrong' });
    await api.answer(ok, ms);
    if (!api.alive()) return;
    if (!ok) {
      // Show and say the right one, so the child leaves the round having heard it.
      setStates({ [id]: 'wrong', [target]: 'reveal' });
      await play(promptAudio);
      await wait(500);
    }
    api.done();
  };
  return { states, choose, locked };
}

function Row({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18 }}>{children}</View>;
}

/** Meet a new sound: big letter, hear it, tap to hear again. Not marked. */
export function NewSoundRound({ round, api }: { round: Extract<Round, { type: 'new-sound' }>; api: RoundApi }) {
  const [ready, setReady] = useState(false);
  const [lit, setLit] = useState(false);
  const sound = uk.sounds.find((s) => s.id === round.sound)!;
  useEffect(() => {
    (async () => {
      await api.say('end_new_sound');
      if (!api.alive()) return;
      for (let i = 0; i < 2; i++) {
        setLit(true);
        await play(sound.audio);
        setLit(false);
        await wait(350);
        if (!api.alive()) return;
      }
      setReady(true);
    })();
    // Safety net: the Next button always appears, even if audio misbehaves.
    const t = setTimeout(() => setReady(true), 4500);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ alignItems: 'center', gap: 22 }}>
      <Tile
        text={sound.grapheme}
        state={lit ? 'lit' : 'idle'}
        style={{ transform: [{ scale: 1.5 }], marginVertical: 30 }}
        label={`Hear the ${sound.grapheme} sound`}
        onPress={async () => {
          setLit(true);
          await play(sound.audio);
          setLit(false);
        }}
      />
      <Text style={{ fontFamily: fonts.body, fontSize: 18, color: colors.cream, textAlign: 'center' }}>Tap the letter to hear it again</Text>
      {ready ? <NextButton onPress={api.done} /> : <View style={{ height: 62 }} />}
    </View>
  );
}

/** Hear a sound, tap the letter. */
export function SoundHuntRound({ round, api }: { round: Extract<Round, { type: 'sound-hunt' }>; api: RoundApi }) {
  const audio = soundAudio(round.target);
  const { states, choose } = useChoice(api, round.target, audio);
  useEffect(() => {
    (async () => {
      await api.say('tap_sound');
      if (api.alive()) await play(audio);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ alignItems: 'center', gap: 28 }}>
      <ListenButton big onPress={() => play(audio)} />
      <Row>
        {round.options.map((o) => (
          <Tile key={o} text={uk.sounds.find((s) => s.id === o)!.grapheme} state={states[o] ?? 'idle'} onPress={() => choose(o)} />
        ))}
      </Row>
    </View>
  );
}

/** Hear a word, tap the written word. */
export function WordMatchRound({ round, api }: { round: Extract<Round, { type: 'word-match' }>; api: RoundApi }) {
  const audio = wordAudio(round.target);
  const { states, choose } = useChoice(api, round.target, audio);
  useEffect(() => {
    (async () => {
      await api.say('listen');
      if (api.alive()) await play(audio);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ alignItems: 'center', gap: 26 }}>
      <ListenButton big onPress={() => play(audio)} />
      <View style={{ gap: 16, alignItems: 'center' }}>
        {round.options.map((o) => (
          <Tile key={o} text={o} size="word" state={states[o] ?? 'idle'} onPress={() => choose(o)} style={{ minWidth: 200 }} />
        ))}
      </View>
    </View>
  );
}

/** Tricky words: hear it, tap it (they can't be sounded out yet). */
export function TrickyRound({ round, api }: { round: Extract<Round, { type: 'tricky' }>; api: RoundApi }) {
  const audio = trickyOf(round.target).audio;
  const { states, choose } = useChoice(api, round.target, audio);
  useEffect(() => {
    (async () => {
      await api.say('listen');
      if (api.alive()) await play(audio);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ alignItems: 'center', gap: 26 }}>
      <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.star, letterSpacing: 1 }}>TRICKY WORD</Text>
      <ListenButton big onPress={() => play(audio)} />
      <View style={{ gap: 16, alignItems: 'center' }}>
        {round.options.map((o) => (
          <Tile key={o} text={trickyOf(o).text} size="word" state={states[o] ?? 'idle'} onPress={() => choose(o)} style={{ minWidth: 200 }} />
        ))}
      </View>
    </View>
  );
}

/** Which one is a real word? The child reads both (no audio first), then taps. */
export function RealOrAlienRound({ round, api }: { round: Extract<Round, { type: 'real-or-alien' }>; api: RoundApi }) {
  const [states, setStates] = useState<Record<string, TileState>>({});
  const [locked, setLocked] = useState(true);
  const shownAt = useRef(0);
  const items = round.realFirst ? [round.real, round.alien] : [round.alien, round.real];
  useEffect(() => {
    // Never lock the screen while Zib talks: the child can answer straight away.
    shownAt.current = Date.now();
    setLocked(false);
    api.say('real_word');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async (id: string) => {
    if (locked) return;
    setLocked(true);
    const ok = id === round.real;
    setStates({ [id]: ok ? 'right' : 'wrong' });
    await api.answer(ok, Date.now() - shownAt.current);
    if (!api.alive()) return;
    setStates({ [round.real]: ok ? 'right' : 'reveal', [round.alien]: 'dim' });
    await play(wordAudio(round.real));
    await wait(300);
    // Then hear the alien word too: alien words are fun, not wrong.
    setStates({ [round.real]: ok ? 'right' : 'reveal', [round.alien]: 'alien' });
    await play(alienAudio(round.alien));
    await wait(400);
    api.done();
  };

  return (
    <View style={{ alignItems: 'center', gap: 20 }}>
      {items.map((id) => (
        <Tile key={id} text={id} size="word" state={states[id] ?? 'idle'} onPress={() => choose(id)} style={{ minWidth: 220 }} disabled={locked} />
      ))}
      <Text style={{ fontFamily: fonts.body, fontSize: 16, color: colors.lockGrey, textAlign: 'center', maxWidth: 280 }}>
        One is a real word. One is an alien word!
      </Text>
    </View>
  );
}

/** Sound it out: each letter lights up with its sound, then the whole word. Not marked. */
export function BlendRound({ round, api }: { round: Extract<Round, { type: 'blend' }>; api: RoundApi }) {
  const word = uk.words.find((w) => w.id === round.word)!;
  const [lit, setLit] = useState<number | 'all' | null>(null);
  const [phase, setPhase] = useState<'demo' | 'say' | 'ready'>('demo');
  const swoosh = useRef(new Animated.Value(0)).current;
  const launch = useRef(new Animated.Value(0)).current;
  const [flame, setFlame] = useState(false);
  const rocket = api.game === 'rocket';
  const alien = uk.aliens[word.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % uk.aliens.length];

  const runDemo = async () => {
    // Each letter stays lit long enough to see, even for very short sounds like t and p.
    for (let i = 0; i < word.sounds.length; i++) {
      if (!api.alive()) return;
      setLit(i);
      await Promise.all([play(soundAudio(word.sounds[i])), wait(700)]);
      setLit(null);
      await wait(200);
    }
    if (!api.alive()) return;
    setLit(null);
    await api.say('blend');
    if (!api.alive()) return;
    swoosh.setValue(0);
    Animated.timing(swoosh, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    setLit('all');
    if (rocket) {
      setFlame(true);
      effect('whoosh');
      Animated.timing(launch, { toValue: 1, duration: 1300, easing: Easing.in(Easing.quad), useNativeDriver: native }).start();
    }
    await play(word.audio);
    setLit(null);
  };

  useEffect(() => {
    // Safety net: never leave the child waiting if audio misbehaves.
    const t = setTimeout(() => setPhase((p) => (p === 'demo' ? (api.sayItMoments ? 'say' : 'ready') : p)), 14000);
    (async () => {
      if (api.first || !rocket) await api.say('sound_out');
      if (!api.alive()) return;
      await runDemo();
      if (!api.alive()) return;
      if (api.sayItMoments) {
        setPhase('say');
        await api.say('say_it');
      } else setPhase('ready');
    })();
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const graphemes = word.sounds.map((s) => uk.sounds.find((x) => x.id === s)!.grapheme);
  return (
    <View style={{ alignItems: 'center', gap: 22 }}>
      {rocket ? (
        <Animated.View
          style={{
            height: 96,
            justifyContent: 'flex-end',
            transform: [
              { translateY: launch.interpolate({ inputRange: [0, 1], outputRange: [0, -700] }) },
              { rotate: launch.interpolate({ inputRange: [0, 0.1, 0.2, 1], outputRange: ['0deg', '-4deg', '4deg', '0deg'] }) },
            ],
          }}
        >
          <RocketArt size={96} flame={flame} />
        </Animated.View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {graphemes.map((g, i) => (
          <View key={i} style={{ alignItems: 'center' }}>
            <Tile
              text={g}
              size="small"
              state={lit === 'all' || lit === i ? 'lit' : 'idle'}
              label={`Hear ${g}`}
              onPress={async () => {
                setLit(i);
                await play(soundAudio(word.sounds[i]));
                setLit(null);
              }}
            />
            {/* sound buttons as used in UK classrooms: a dot for one letter, a bar for two letters making one sound */}
            <View
              style={{
                width: g.length > 1 ? 40 : 14,
                height: g.length > 1 ? 8 : 14,
                borderRadius: 7,
                backgroundColor: colors.star,
                borderWidth: 2.5,
                borderColor: colors.ink,
                marginTop: g.length > 1 ? 13 : 10,
              }}
            />
          </View>
        ))}
      </View>
      <Animated.View
        style={{
          height: 8,
          borderRadius: 4,
          backgroundColor: colors.star,
          borderWidth: 2,
          borderColor: colors.ink,
          width: swoosh.interpolate({ inputRange: [0, 1], outputRange: [0, graphemes.length * 74 + 10 * (graphemes.length - 1)] }),
          marginTop: -10,
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hear the whole word"
        onPress={async () => {
          tapFeedback();
          setLit('all');
          await play(word.audio);
          setLit(null);
        }}
      >
        <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.cream, textDecorationLine: 'underline' }}>Hear the whole word</Text>
      </Pressable>

      {phase === 'say' ? (
        <ReadAloudMoment
          word={word.text}
          wordAudio={word.audio}
          alien={alien}
          listen={api.listen}
          say={api.say}
          alive={api.alive}
          onHeard={api.onReadAloud}
          onDone={api.done}
        />
      ) : phase === 'ready' ? (
        <NextButton onPress={api.done} />
      ) : (
        <View style={{ height: 62 }} />
      )}
    </View>
  );
}

/** Spot frustration: a short, silly break, then an easier round. */
export function DanceBreakRound({ api }: { api: RoundApi }) {
  const wiggle = useRef(new Animated.Value(0)).current;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wiggle, { toValue: 1, duration: 260, useNativeDriver: native }),
        Animated.timing(wiggle, { toValue: -1, duration: 260, useNativeDriver: native }),
      ]),
    );
    loop.start();
    (async () => {
      await api.say('dance_break');
      await wait(2500);
      if (api.alive()) setReady(true);
    })();
    return () => loop.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] });
  const up = wiggle.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, -18, 0] });
  return (
    <View style={{ alignItems: 'center', gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
        {[0, 1, 2].map((i) => (
          <Animated.View key={i} style={{ transform: [{ rotate: i === 1 ? rotate : wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['12deg', '-12deg'] }) }, { translateY: i === 1 ? up : 0 }] }}>
            {i === 1 ? <Zib size={130} mood="cheer" line={colors.cream} /> : <Alien spec={uk.aliens[i * 3]} size={90} line={colors.cream} />}
          </Animated.View>
        ))}
      </View>
      {ready ? <NextButton label="Back to the mission" onPress={api.done} /> : <View style={{ height: 62 }} />}
    </View>
  );
}
