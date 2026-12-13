// "Say it to your alien!" after blending a word.
// With listening on, the child HOLDS the mic button while saying the word and lets go when done
// (so Zib never jumps in before they've spoken). Recognition happens on this phone only.
// Hearing the word throws an extra celebration; not hearing it is never treated as wrong:
// the alien still cheers, Zib says the word, and the game moves on.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Alien, native } from '../../components/art';
import type { Alien as AlienSpec, ZibLineKey } from '../../content/types';
import { effect, play, reclaimAudio, stopAudio, noteAudio } from '../../audio/player';
import { holdListen, type HoldListening } from '../../audio/listen';
import { colors, fonts } from '../../theme';
import { NextButton } from './parts';

type Phase = 'hold' | 'holding' | 'checking' | 'celebrate' | 'cheer' | 'button';
const SHORT_PRESS_MS = 500;

export function ReadAloudMoment({
  word,
  wordAudio,
  alien,
  listen,
  say,
  alive,
  onHeard,
  onDone,
}: {
  word: string;
  wordAudio: string;
  alien: AlienSpec;
  listen: boolean;
  say: (line: ZibLineKey) => Promise<void>;
  alive: () => boolean;
  onHeard: (word: string) => void;
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(listen ? 'hold' : 'button');
  const phaseRef = useRef<Phase>(phase);
  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const jump = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const session = useRef<HoldListening | null>(null);
  const pressedAt = useRef(0);
  const releasedAt = useRef<number | null>(null);
  const misses = useRef(0);

  // Gentle pulse: on the button while waiting to be held, on the rings while listening.
  useEffect(() => {
    if (phase !== 'hold' && phase !== 'holding') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, pulse]);

  const hop = (big: boolean) =>
    new Promise<void>((resolve) => {
      spin.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(jump, { toValue: big ? -70 : -40, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          Animated.spring(jump, { toValue: 0, friction: 3, useNativeDriver: native }),
          Animated.timing(jump, { toValue: big ? -40 : -25, duration: 170, useNativeDriver: native }),
          Animated.spring(jump, { toValue: 0, friction: 3, useNativeDriver: native }),
        ]),
        big ? Animated.timing(spin, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }) : Animated.delay(0),
      ]).start(() => resolve());
    });

  const celebrate = async () => {
    go('celebrate');
    onHeard(word);
    effect('correct');
    if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    burst.setValue(0);
    Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    hop(true);
    await say('heard_you');
    if (!alive()) return;
    await play(wordAudio);
    if (!alive()) return;
    setTimeout(() => alive() && onDone(), 600);
  };

  /** Not heard (or nothing said): cheer anyway, and Zib says the word so they hear it read. */
  const cheer = async () => {
    go('cheer');
    hop(false);
    await say('great_try');
    if (!alive()) return;
    await play(wordAudio);
    if (!alive()) return;
    setTimeout(() => alive() && onDone(), 500);
  };

  useEffect(() => {
    if (listen) say('hold_say');
    return () => {
      session.current?.cancel();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onResult = async (r: string) => {
    session.current = null;
    noteAudio(`listened for "${word}": ${r}`);
    await reclaimAudio(); // give the speaker back after the microphone
    if (!alive()) return;
    if (r === 'heard') return celebrate();
    if (r === 'unavailable') return go('button');
    const held = (releasedAt.current ?? Date.now()) - pressedAt.current;
    if (held < SHORT_PRESS_MS) {
      // A quick tap, not a hold: show how, and don't count it.
      go('hold');
      await say('hold_tip');
      return;
    }
    if (r === 'other') return cheer();
    // Nothing heard: one friendly nudge and another go, then move on.
    misses.current += 1;
    if (misses.current < 2) {
      go('hold');
      await say('your_turn');
      return;
    }
    cheer();
  };

  const pressIn = () => {
    if (phaseRef.current !== 'hold') return;
    stopAudio();
    pressedAt.current = Date.now();
    releasedAt.current = null;
    go('holding');
    if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const s = holdListen(word, {
      maxMs: 8000,
      onVolume: (v) => Animated.spring(ring, { toValue: v, friction: 6, useNativeDriver: native }).start(),
    });
    session.current = s;
    s.result.then(onResult);
  };

  const pressOut = () => {
    if (phaseRef.current !== 'holding') return;
    releasedAt.current = Date.now();
    go('checking');
    session.current?.release();
  };

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const ringScale = Animated.add(ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }), pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 0.08] }));

  return (
    <View style={{ alignItems: 'center', gap: 10, minHeight: 210 }}>
      <View style={{ width: 200, height: 150, alignItems: 'center', justifyContent: 'center' }}>
        {phase === 'holding' ? (
          <>
            <Animated.View style={[ringStyle(150, colors.sky), { transform: [{ scale: ringScale }] }]} />
            <Animated.View style={[ringStyle(120, colors.star), { transform: [{ scale: ringScale }] }]} />
          </>
        ) : null}
        {phase === 'celebrate' ? <Confetti progress={burst} /> : null}
        <Animated.View style={{ transform: [{ translateY: jump }, { rotate }] }}>
          <Alien spec={alien} size={110} line={colors.cream} />
        </Animated.View>
      </View>

      {phase === 'hold' || phase === 'holding' || phase === 'checking' ? (
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hold to talk"
            onPressIn={pressIn}
            onPressOut={pressOut}
            hitSlop={12}
          >
            <Animated.View
              style={{
                width: 112,
                height: 112,
                borderRadius: 56,
                borderWidth: 4,
                borderColor: colors.ink,
                backgroundColor: phase === 'holding' ? colors.coral : phase === 'checking' ? colors.lockGrey : colors.star,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: phase === 'holding' ? 1.12 : pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
              }}
            >
              <MicIcon size={54} />
            </Animated.View>
          </Pressable>
          <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: colors.cream, textAlign: 'center' }}>
            {phase === 'holding' ? 'Say the word… let go when you finish' : phase === 'checking' ? `${alien.name} is thinking…` : 'Hold the button and say the word'}
          </Text>
        </View>
      ) : phase === 'celebrate' ? (
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 18, color: colors.cream }}>I heard you say</Text>
          <View style={{ marginTop: 4, paddingHorizontal: 22, paddingVertical: 4, borderRadius: 18, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.star }}>
            <Text style={{ fontFamily: fonts.readBold, fontSize: 44, color: colors.ink }}>{word}</Text>
          </View>
        </View>
      ) : phase === 'cheer' ? (
        <Text style={{ fontFamily: fonts.headingBold, fontSize: 26, color: colors.star }}>Great try!</Text>
      ) : (
        <NextButton
          label="I said it!"
          onPress={async () => {
            await hop(false);
            onDone();
          }}
        />
      )}
    </View>
  );
}

function MicIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <Rect x={21} y={6} width={18} height={30} rx={9} fill={colors.white} stroke={colors.ink} strokeWidth={4} />
      <Path d="M13 28 Q13 45 30 45 Q47 45 47 28" fill="none" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" />
      <Path d="M30 45 L30 54 M21 54 L39 54" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

function ringStyle(size: number, colour: string) {
  return {
    position: 'absolute' as const,
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 4,
    borderColor: colour,
    opacity: 0.8,
  };
}

const CONFETTI = [colors.star, colors.coral, colors.sky, colors.leaf, colors.lilac, colors.orange];

/** Stars and dots that burst out from the alien and fall. */
function Confetti({ progress }: { progress: Animated.Value }) {
  const pieces = useRef(
    Array.from({ length: 22 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 22 + Math.random() * 0.3;
      const d = 90 + Math.random() * 70;
      return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 40, fall: 60 + Math.random() * 60, colour: CONFETTI[i % CONFETTI.length], star: i % 3 === 0, spin: Math.random() * 720 - 360 };
    }),
  ).current;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 100, top: 75 }}>
      {pieces.map((p, i) => (
        <Animated.Text
          key={i}
          style={{
            position: 'absolute',
            fontSize: p.star ? 26 : 18,
            color: p.colour,
            opacity: progress.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              { translateY: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.dy, p.dy + p.fall] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        >
          {p.star ? '★' : '●'}
        </Animated.Text>
      ))}
    </View>
  );
}
