// "Say it out loud!" after sounding out a word: the child reads the word aloud, then taps their
// alien to check. The alien jumps and Zib reads the word, so the child hears whether they matched
// (self-checking, the way phonics is taught in class). Nothing listens: the app has no microphone.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Alien, native, StarIcon } from '../../components/art';
import type { Alien as AlienSpec, ZibLineKey } from '../../content/types';
import { effect, play } from '../../audio/player';
import { colors, fonts } from '../../theme';

const NUDGE_MS = 9000; // no tap yet: Zib reminds them what to do
const AUTO_MS = 20000; // still no tap: reveal the word anyway so the game never stalls
const SPARKS = 7;

export function SayItMoment({
  wordAudio,
  alien,
  say,
  alive,
  onDone,
}: {
  wordAudio: string;
  alien: AlienSpec;
  say: (line: ZibLineKey) => Promise<void>;
  alive: () => boolean;
  onDone: () => void;
}) {
  const [checked, setChecked] = useState(false);
  const checkedRef = useRef(false);
  const pulse = useRef(new Animated.Value(0)).current;
  const jump = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;

  // The alien bobs gently, asking to be tapped.
  useEffect(() => {
    if (checked) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [checked, pulse]);

  const check = async () => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    setChecked(true);
    effect('correct');
    if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    burst.setValue(0);
    spin.setValue(0);
    Animated.timing(burst, { toValue: 1, duration: 1000, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    Animated.parallel([
      Animated.sequence([
        Animated.timing(jump, { toValue: -60, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.spring(jump, { toValue: 0, friction: 3, useNativeDriver: native }),
      ]),
      Animated.timing(spin, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
    ]).start();
    await play(wordAudio);
    if (!alive()) return;
    await say('praise_reading');
    if (!alive()) return;
    setTimeout(() => alive() && onDone(), 400);
  };

  useEffect(() => {
    say('tap_check');
    const nudge = setTimeout(() => {
      if (!checkedRef.current && alive()) say('tap_check');
    }, NUDGE_MS);
    const auto = setTimeout(() => {
      if (!checkedRef.current && alive()) check();
    }, AUTO_MS);
    return () => {
      clearTimeout(nudge);
      clearTimeout(auto);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Tap ${alien.name} to check the word`} onPress={check} hitSlop={16}>
        <View style={{ width: 170, height: 140, alignItems: 'center', justifyContent: 'flex-end' }}>
          {/* sparks when checked */}
          {checked
            ? Array.from({ length: SPARKS }, (_, i) => {
                const a = (i / SPARKS) * Math.PI * 2;
                return (
                  <Animated.View
                    key={i}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: 50,
                      opacity: burst.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                      transform: [
                        { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * 80] }) },
                        { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * 60] }) },
                      ],
                    }}
                  >
                    <StarIcon size={22} />
                  </Animated.View>
                );
              })
            : null}
          <Animated.View
            style={{
              transform: [
                { translateY: checked ? jump : pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
                { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
                { scale: checked ? 1.1 : pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) },
              ],
            }}
          >
            <Alien spec={alien} size={110} line={colors.cream} />
          </Animated.View>
        </View>
      </Pressable>
      <Text style={{ fontFamily: fonts.heading, fontSize: 18, color: checked ? colors.star : colors.cream, textAlign: 'center' }}>
        {checked ? 'Did you say it the same?' : `Say it out loud, then tap ${alien.name}!`}
      </Text>
    </View>
  );
}
