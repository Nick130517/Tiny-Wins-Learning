// "Say it to your alien!" after blending a word.
// With listening on, Zib listens (on this phone only) and throws an extra celebration when it hears the word.
// Not hearing it is never treated as wrong: the alien still cheers and the game moves on.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Alien, native } from '../../components/art';
import type { Alien as AlienSpec, ZibLineKey } from '../../content/types';
import { effect, play, reclaimAudio, stopAudio } from '../../audio/player';
import { listenForWord, type Listening } from '../../audio/listen';
import { colors, fonts } from '../../theme';
import { NextButton } from './parts';

type Phase = 'listening' | 'celebrate' | 'cheer' | 'button';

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
  const [phase, setPhase] = useState<Phase>(listen ? 'listening' : 'button');
  const jump = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const session = useRef<Listening | null>(null);

  // Gentle idle pulse on the rings so the child can see Zib is listening even before they speak.
  useEffect(() => {
    if (phase !== 'listening') return;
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
    setPhase('celebrate');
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

  const cheer = async (withLine: boolean) => {
    setPhase('cheer');
    hop(false);
    if (withLine) await say('great_try');
    if (!alive()) return;
    setTimeout(() => alive() && onDone(), 500);
  };

  useEffect(() => {
    if (!listen) return;
    let cancelled = false;
    (async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        if (cancelled || !alive()) return;
        setPhase('listening');
        stopAudio();
        const s = listenForWord(word, {
          maxMs: 5000,
          onVolume: (v) => Animated.spring(ring, { toValue: v, friction: 6, useNativeDriver: native }).start(),
        });
        session.current = s;
        const r = await s.result;
        session.current = null;
        await reclaimAudio(); // give the speaker back after the microphone
        if (cancelled || !alive()) return;
        if (r === 'heard') return celebrate();
        if (r === 'other') return cheer(true);
        if (r === 'unavailable') return setPhase('button');
        // Silence: one friendly nudge, then listen once more; after that the tap button takes over.
        if (attempt === 0) await say('your_turn');
      }
      if (!cancelled && alive()) setPhase('button');
    })();
    return () => {
      cancelled = true;
      session.current?.cancel();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const ringScale = Animated.add(ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }), pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 0.08] }));

  return (
    <View style={{ alignItems: 'center', gap: 10, minHeight: 210 }}>
      <View style={{ width: 200, height: 150, alignItems: 'center', justifyContent: 'center' }}>
        {phase === 'listening' ? (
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

      {phase === 'listening' ? (
        <Text style={{ fontFamily: fonts.heading, fontSize: 20, color: colors.cream }}>{alien.name} is listening…</Text>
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
