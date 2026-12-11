import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { native } from '../../components/art';
import { styles as ui, tapFeedback } from '../../components/ui';
import { colors, fonts, radius, SHADOW_OFFSET } from '../../theme';

export type TileState = 'idle' | 'right' | 'wrong' | 'reveal' | 'lit' | 'dim' | 'alien';

const BG: Record<TileState, string> = {
  idle: colors.white,
  right: colors.leaf,
  wrong: colors.lockGrey,
  reveal: colors.star,
  lit: colors.star,
  dim: colors.white,
  alien: colors.lilac,
};

/** A big tappable letter or word in the school-style reading font. */
export function Tile({
  text,
  onPress,
  state = 'idle',
  size = 'letter',
  disabled,
  style,
  label,
}: {
  text: string;
  onPress?: () => void;
  state?: TileState;
  size?: 'letter' | 'word' | 'small';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const pop = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (state === 'right' || state === 'reveal' || state === 'lit') {
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.12, duration: 120, useNativeDriver: native }),
        Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: native }),
      ]).start();
    }
    if (state === 'wrong') {
      Animated.sequence(
        [8, -8, 6, -6, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: native })),
      ).start();
    }
  }, [state, pop, shake]);

  const dims = {
    letter: { minWidth: 96, height: 112, fontSize: 70 },
    word: { minWidth: 150, height: 92, fontSize: 48 },
    small: { minWidth: 64, height: 76, fontSize: 46 },
  }[size];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? text}
      disabled={disabled || !onPress}
      onPress={() => {
        tapFeedback();
        onPress?.();
      }}
      style={style}
    >
      <View style={[ui.shadow, { borderRadius: radius.md, opacity: state === 'dim' ? 0.3 : 1 }]} />
      <Animated.View
        style={{
          minWidth: dims.minWidth,
          height: dims.height,
          paddingHorizontal: 18,
          borderRadius: radius.md,
          borderWidth: 3,
          borderColor: colors.ink,
          backgroundColor: BG[state],
          alignItems: 'center',
          justifyContent: 'center',
          opacity: state === 'dim' ? 0.45 : state === 'wrong' ? 0.7 : 1,
          transform: [{ scale: pop }, { translateX: shake }],
        }}
      >
        <Text style={{ fontFamily: fonts.read, fontSize: dims.fontSize, color: colors.ink, includeFontPadding: false, lineHeight: dims.fontSize * 1.15 }}>
          {text}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function SpeakerIcon({ size = 34, colour = colors.ink }: { size?: number; colour?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M6 15 H13 L22 7 V33 L13 25 H6 Z" fill={colour} stroke={colour} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M27 14 Q32 20 27 26" stroke={colour} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Path d="M31 9 Q40 20 31 31" stroke={colour} strokeWidth={3.5} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** "Hear it again" button. */
export function ListenButton({ onPress, big = false }: { onPress: () => void; big?: boolean }) {
  const s = big ? 92 : 64;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Hear it again"
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => ({ transform: [{ translateX: pressed ? 3 : 0 }, { translateY: pressed ? 3 : 0 }] })}
    >
      <View style={[ui.shadow, { borderRadius: s / 2, left: SHADOW_OFFSET - 1, top: SHADOW_OFFSET - 1 }]} />
      <View style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: colors.sky, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
        <SpeakerIcon size={big ? 48 : 34} colour={colors.white} />
      </View>
    </Pressable>
  );
}

/** Big "next" arrow used after unscored rounds. */
export function NextButton({ onPress, label = 'Next' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => ({ transform: [{ translateX: pressed ? 3 : 0 }, { translateY: pressed ? 3 : 0 }] })}
    >
      <View style={[ui.shadow, { borderRadius: 999 }]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 26, paddingVertical: 14, borderRadius: 999, backgroundColor: colors.star, borderWidth: 3, borderColor: colors.ink }}>
        <Text style={{ fontFamily: fonts.headingBold, fontSize: 24, color: colors.ink }}>{label}</Text>
        <Svg width={26} height={26} viewBox="0 0 30 30">
          <Path d="M5 15 H24 M16 6 L25 15 L16 24" stroke={colors.ink} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

/** Little stars that burst out on a right answer. */
export function StarBurst({ trigger }: { trigger: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: native }).start();
  }, [trigger, anim]);
  if (!trigger) return null;
  const n = 8;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '45%' }}>
      {Array.from({ length: n }).map((_, i) => {
        const a = (Math.PI * 2 * i) / n;
        return (
          <Animated.Text
            key={i}
            style={{
              position: 'absolute',
              fontSize: 30,
              color: colors.star,
              opacity: anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * 130] }) },
                { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * 130] }) },
                { scale: anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1.3, 0.8] }) },
              ],
            }}
          >
            ★
          </Animated.Text>
        );
      })}
    </View>
  );
}
