import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors, fonts, radius, SHADOW_OFFSET } from '../theme';
import { native } from './art';
import { effect } from '../audio/player';

export function Screen({ children, bg = colors.cream, style }: { children: React.ReactNode; bg?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: bg }, style]} edges={['top', 'bottom', 'left', 'right']}>
      {children}
    </SafeAreaView>
  );
}

export function tapFeedback() {
  if (native) Haptics.selectionAsync().catch(() => {});
}

/** Chunky sticker button with an offset ink shadow that presses down. */
export function Button({
  label,
  onPress,
  colour = colors.star,
  textColour = colors.ink,
  size = 'md',
  disabled,
  style,
  icon,
  accessibilityLabel,
}: {
  label?: string;
  onPress: () => void;
  colour?: string;
  textColour?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: React.ReactNode;
  accessibilityLabel?: string;
}) {
  const press = useRef(new Animated.Value(0)).current;
  const pad = { sm: 10, md: 14, lg: 18, xl: 22 }[size];
  const fontSize = { sm: 17, md: 21, lg: 26, xl: 34 }[size];
  const to = (v: number) => Animated.timing(press, { toValue: v, duration: 70, useNativeDriver: native }).start();
  const shift = press.interpolate({ inputRange: [0, 1], outputRange: [0, SHADOW_OFFSET - 1] });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPressIn={() => to(1)}
      onPressOut={() => to(0)}
      onPress={() => {
        tapFeedback();
        effect('tap');
        onPress();
      }}
      style={[{ opacity: disabled ? 0.5 : 1 }, style]}
    >
      <View style={[styles.shadow, { borderRadius: radius.lg }]} />
      <Animated.View
        style={[
          styles.button,
          { backgroundColor: colour, paddingVertical: pad, paddingHorizontal: pad * 1.5, transform: [{ translateX: shift }, { translateY: shift }] },
        ]}
      >
        {icon}
        {label ? <Text style={[styles.buttonText, { fontSize, color: textColour }]}>{label}</Text> : null}
      </Animated.View>
    </Pressable>
  );
}

export function Card({ children, colour = colors.white, style }: { children: React.ReactNode; colour?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <View style={[styles.shadow, { borderRadius: radius.md }]} />
      <View style={[styles.card, { backgroundColor: colour }]}>{children}</View>
    </View>
  );
}

export function H1({ children, style, colour = colors.ink }: { children: React.ReactNode; style?: StyleProp<TextStyle>; colour?: string }) {
  return <Text style={[{ fontFamily: fonts.headingBold, fontSize: 32, color: colour }, style]}>{children}</Text>;
}

export function H2({ children, style, colour = colors.ink }: { children: React.ReactNode; style?: StyleProp<TextStyle>; colour?: string }) {
  return <Text style={[{ fontFamily: fonts.heading, fontSize: 22, color: colour }, style]}>{children}</Text>;
}

export function Body({ children, style, colour = colors.ink }: { children: React.ReactNode; style?: StyleProp<TextStyle>; colour?: string }) {
  return <Text style={[{ fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colour }, style]}>{children}</Text>;
}

/** What Zib is saying, written out (helps grown-ups and children who read along). */
export function SpeechBubble({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.bubble, style]}>
      <Text style={styles.bubbleText}>{text}</Text>
      <View style={styles.bubbleTail} />
    </View>
  );
}

export function IconButton({ onPress, children, label, colour = colors.white }: { onPress: () => void; children: React.ReactNode; label: string; colour?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [styles.iconBtn, { backgroundColor: colour, transform: [{ scale: pressed ? 0.92 : 1 }] }]}
    >
      {children}
    </Pressable>
  );
}

export function BackArrow({ colour = colors.ink }: { colour?: string }) {
  return <Text style={{ fontFamily: fonts.headingBold, fontSize: 24, color: colour, marginTop: -2 }}>‹</Text>;
}

export function ProgressDots({ total, done, colour = colors.star }: { total: number; done: number; colour?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.dot, { backgroundColor: i < done ? colour : 'transparent' }]} />
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  shadow: {
    position: 'absolute',
    left: SHADOW_OFFSET,
    top: SHADOW_OFFSET,
    right: -SHADOW_OFFSET,
    bottom: -SHADOW_OFFSET,
    backgroundColor: colors.ink,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: colors.ink,
  },
  buttonText: { fontFamily: fonts.headingBold, letterSpacing: 0.3 },
  card: { borderRadius: radius.md, borderWidth: 3, borderColor: colors.ink, padding: 16 },
  bubble: {
    backgroundColor: colors.white,
    borderWidth: 3,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    maxWidth: 260,
  },
  bubbleText: { fontFamily: fonts.body, fontSize: 17, lineHeight: 23, color: colors.ink },
  bubbleTail: {
    position: 'absolute',
    left: -11,
    top: 18,
    width: 18,
    height: 18,
    backgroundColor: colors.white,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderColor: colors.ink,
    transform: [{ rotate: '45deg' }],
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2.5, borderColor: colors.cream },
});
