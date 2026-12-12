// Sounding out a word (the blend round, and every round of Word rocket).
//
// Step by step, so it's always clear what to do and when:
// 1. First time ever: Zib shows how ("Watch me first!") on the same word.
// 2. "Tap each letter and say its sound." Only the next letter glows, with a pointing hand.
//    Tapping it plays its sound; the child says it too. Then the next one lights up.
// 3. "Now say the sounds fast, and read the word!" A finger slides under the word,
//    lighting each letter in turn: the blending slide.
// 4. Read it aloud to the alien (hold-to-talk), or Zib reads it if listening is off.
// 5. Word rocket: blast off!
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { native } from '../../components/art';
import { RocketArt } from '../../components/extras';
import { tapFeedback } from '../../components/ui';
import { uk } from '../../content/packs/uk';
import type { Round } from '../../coach/coach';
import { effect, play } from '../../audio/player';
import { colors, fonts } from '../../theme';
import { NextButton, Tile, type TileState } from './parts';
import { ReadAloudMoment } from './ReadAloud';
import type { RoundApi } from './rounds';

const TILE = 74; // width of a 'small' tile
const GAP = 10;
const HAND = 44;
const IDLE_NUDGE_MS = 7000;
const DEMO_TIP = 'blend_demo';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const soundAudio = (id: string) => uk.sounds.find((s) => s.id === id)!.audio;
const tileX = (i: number) => i * (TILE + GAP);

type Phase = 'demo' | 'tap' | 'slide' | 'say' | 'reveal' | 'ready';

export function BlendRound({ round, api }: { round: Extract<Round, { type: 'blend' }>; api: RoundApi }) {
  const word = uk.words.find((w) => w.id === round.word)!;
  const n = word.sounds.length;
  const graphemes = word.sounds.map((s) => uk.sounds.find((x) => x.id === s)!.grapheme);
  const rocket = api.game === 'rocket';
  const alien = uk.aliens[word.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % uk.aliens.length];

  const [phase, setPhase] = useState<Phase>('demo');
  const phaseRef = useRef<Phase>('demo');
  const [nextIdx, setNextIdx] = useState(0);
  const nextRef = useRef(0);
  const [lit, setLit] = useState<number | 'all' | null>(null);
  const [handOn, setHandOn] = useState(false);
  const lastAction = useRef(Date.now());
  const handX = useRef(new Animated.Value(tileX(0) + TILE / 2 - HAND / 2)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const launch = useRef(new Animated.Value(0)).current;
  const [flame, setFlame] = useState(false);

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const moveHand = (x: number, ms = 300) =>
    new Promise<void>((resolve) => Animated.timing(handX, { toValue: x, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: native }).start(() => resolve()));
  const handTo = (i: number, ms?: number) => moveHand(tileX(i) + TILE / 2 - HAND / 2, ms);

  // The pointing hand bobs while it waits for a tap.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);

  /** The blending slide: the finger runs under the word, lighting each letter as it passes. */
  const slide = async (sayWordAtEnd: boolean) => {
    setHandOn(true);
    await handTo(0, 200);
    for (let i = 0; i < n; i++) {
      if (!api.alive()) return;
      setLit(i);
      await handTo(i, i === 0 ? 120 : 380);
      await wait(120);
    }
    await moveHand(tileX(n - 1) + TILE, 260);
    setLit('all');
    if (sayWordAtEnd) await play(word.audio);
  };

  const demo = async () => {
    go('demo');
    await api.say('watch_me');
    setHandOn(true);
    for (let i = 0; i < n; i++) {
      if (!api.alive()) return;
      setLit(i);
      await handTo(i);
      await Promise.all([play(soundAudio(word.sounds[i])), wait(750)]);
      setLit(null);
      await wait(200);
    }
    if (!api.alive()) return;
    await api.say('say_fast');
    if (!api.alive()) return;
    await slide(true);
    await wait(500);
    setLit(null);
    api.markTip(DEMO_TIP);
    if (api.alive()) await api.say('now_you');
  };

  const startTapping = async (explain: boolean) => {
    nextRef.current = 0;
    setNextIdx(0);
    setLit(null);
    setHandOn(true);
    handTo(0, 200);
    go('tap');
    lastAction.current = Date.now();
    if (explain) await api.say('tap_each');
    lastAction.current = Date.now();
  };

  useEffect(() => {
    (async () => {
      const showDemo = !api.seenTip(DEMO_TIP);
      if (showDemo) await demo();
      if (!api.alive()) return;
      await startTapping(showDemo || api.first);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // If nothing happens for a while, Zib explains again.
  useEffect(() => {
    if (phase !== 'tap') return;
    const iv = setInterval(() => {
      if (phaseRef.current !== 'tap' || !api.alive()) return;
      if (Date.now() - lastAction.current > IDLE_NUDGE_MS) {
        lastAction.current = Date.now();
        api.say('tap_each');
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const afterTaps = async () => {
    go('slide');
    await wait(350);
    if (!api.alive()) return;
    await api.say('say_fast');
    if (!api.alive()) return;
    await slide(false);
    if (!api.alive()) return;
    setHandOn(false);
    if (api.sayItMoments) {
      go('say'); // the read-aloud moment takes over and says the word at the end
      return;
    }
    await wait(1800); // time to say it themselves before Zib does
    if (!api.alive()) return;
    go('reveal');
    setLit('all');
    await play(word.audio);
    await blastOff();
    if (api.alive()) go('ready');
  };

  const blastOff = async () => {
    if (!rocket) return;
    setFlame(true);
    effect('whoosh');
    await new Promise<void>((resolve) =>
      Animated.timing(launch, { toValue: 1, duration: 1300, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => resolve()),
    );
  };

  const tapTile = async (i: number) => {
    tapFeedback();
    lastAction.current = Date.now();
    const p = phaseRef.current;
    if (p === 'tap') {
      if (i !== nextRef.current) {
        // Not that one yet: the hand jumps to show which.
        Animated.sequence([
          Animated.timing(bob, { toValue: 2.2, duration: 140, useNativeDriver: native }),
          Animated.timing(bob, { toValue: 0, duration: 220, useNativeDriver: native }),
        ]).start();
        return;
      }
      const nxt = i + 1;
      nextRef.current = nxt;
      setNextIdx(nxt);
      setLit(i);
      if (nxt < n) handTo(nxt);
      else setHandOn(false);
      await play(soundAudio(word.sounds[i]));
      setLit((l) => (l === i ? null : l));
      if (nxt >= n && phaseRef.current === 'tap') afterTaps();
      return;
    }
    if (p === 'ready' || p === 'reveal') {
      setLit(i);
      await play(soundAudio(word.sounds[i]));
      setLit(null);
    }
  };

  const stateOf = (i: number): TileState => {
    if (lit === 'all' || lit === i) return 'lit';
    if (phase === 'tap' || phase === 'slide' || phase === 'say') {
      if (i < nextIdx) return 'right';
      if (phase === 'tap') return i === nextIdx ? 'lit' : 'dim'; // only the next letter glows
    }
    return 'idle';
  };

  const showHand = handOn && (phase === 'demo' || phase === 'tap' || phase === 'slide');

  return (
    <View style={{ alignItems: 'center', gap: 18 }}>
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

      <View>
        <View style={{ flexDirection: 'row', gap: GAP }}>
          {graphemes.map((g, i) => (
            <View key={i} style={{ alignItems: 'center' }}>
              <Tile text={g} size="small" state={stateOf(i)} label={`Sound ${g}`} onPress={() => tapTile(i)} />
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
        {/* the pointing hand lives under the letters */}
        <View style={{ height: HAND + 14 }}>
          {showHand ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 6,
                left: 0,
                transform: [{ translateX: handX }, { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }],
              }}
            >
              <PointingHand size={HAND} />
            </Animated.View>
          ) : null}
        </View>
      </View>

      <StepHint phase={phase} />

      {phase === 'say' ? (
        <ReadAloudMoment
          word={word.text}
          wordAudio={word.audio}
          alien={alien}
          listen={api.listen}
          say={api.say}
          alive={api.alive}
          onHeard={api.onReadAloud}
          onDone={async () => {
            await blastOff();
            api.done();
          }}
        />
      ) : phase === 'ready' ? (
        <View style={{ alignItems: 'center', gap: 12 }}>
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
          <NextButton onPress={api.done} />
        </View>
      ) : (
        <View style={{ height: 62 }} />
      )}
    </View>
  );
}

/** A one-line reminder of the current step, for grown-ups reading along. */
function StepHint({ phase }: { phase: Phase }) {
  const text =
    phase === 'demo' ? 'Watch Zib sound it out' : phase === 'tap' ? 'Tap the glowing letter and say its sound' : phase === 'slide' ? 'Say the sounds fast to read the word' : null;
  if (!text) return null;
  return <Text style={{ fontFamily: fonts.heading, fontSize: 17, color: colors.star, textAlign: 'center' }}>{text}</Text>;
}

/** A cartoon hand pointing up at a letter. */
function PointingHand({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Rect x={18} y={2} width={11} height={24} rx={5.5} fill={colors.cream} stroke={colors.ink} strokeWidth={3} />
      <Path d="M10 24 Q10 18 15 18 L33 18 Q39 18 39 25 L39 33 Q39 44 27 44 L21 44 Q10 44 10 33 Z" fill={colors.cream} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M18 26 L18 31 M24 27 L24 32 M30 26 L30 31" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={23.5} cy={7} r={2} fill={colors.coral} opacity={0.5} />
    </Svg>
  );
}
