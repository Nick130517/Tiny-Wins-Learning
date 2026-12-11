// Placeholder artwork drawn in code (original shapes in the brand palette).
// Swap for the children's drawings later: keep the same props and replace the SVG inside.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';
import type { Alien as AlienSpec } from '../content/types';

export const native = Platform.OS !== 'web';

export type ZibMood = 'happy' | 'cheer' | 'thinking' | 'learning';

/** Zib: a round green alien with one big eye and star-tipped antennae. */
// Arm poses for the happy dance: [left, right], cycled quickly so the arms flail.
const FLAIL: [string, string][] = [
  ['M40 118 Q14 96 20 66', 'M160 118 Q186 96 180 66'],
  ['M40 118 Q12 112 6 88', 'M160 118 Q182 84 168 60'],
  ['M40 118 Q18 84 32 60', 'M160 118 Q188 112 194 88'],
  ['M40 118 Q10 128 8 104', 'M160 118 Q190 128 192 104'],
];

/**
 * Zib: a round green alien with one big eye and star-tipped antennae.
 * Bump `dance` (any new number) to play the happy dance: arms flailing, a twirl and a big smile.
 */
export function Zib({
  size = 140,
  mood = 'happy',
  talking = false,
  line = colors.ink,
  dance = 0,
}: {
  size?: number;
  mood?: ZibMood;
  talking?: boolean;
  line?: string;
  dance?: number;
}) {
  const bob = useRef(new Animated.Value(0)).current;
  const mouth = useRef(new Animated.Value(0)).current;
  const twirl = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const [flail, setFlail] = useState<number | null>(null);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);

  useEffect(() => {
    if (!talking) {
      mouth.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(mouth, { toValue: 1, duration: 140, useNativeDriver: native }),
        Animated.timing(mouth, { toValue: 0.2, duration: 160, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [talking, mouth]);

  // The happy dance: ~1.6 s of flailing arms, a hop with a full twirl in the middle, then a bounce.
  useEffect(() => {
    if (!dance) return;
    let frame = 0;
    setFlail(0);
    const iv = setInterval(() => {
      frame += 1;
      setFlail(frame % FLAIL.length);
    }, 110);
    twirl.setValue(0);
    hop.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.delay(250),
        Animated.timing(twirl, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 120, useNativeDriver: native }), // squash
        Animated.timing(hop, { toValue: 2, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: native }), // up
        Animated.timing(hop, { toValue: 3, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: native }), // down
        Animated.timing(hop, { toValue: 4, duration: 120, useNativeDriver: native }), // land squash
        Animated.timing(hop, { toValue: 5, duration: 160, useNativeDriver: native }), // little bounce
        Animated.timing(hop, { toValue: 6, duration: 160, useNativeDriver: native }),
      ]),
    ]).start(() => {
      clearInterval(iv);
      setFlail(null);
    });
    return () => clearInterval(iv);
  }, [dance, twirl, hop]);

  const translateY = Animated.add(
    bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.04] }),
    hop.interpolate({ inputRange: [0, 1, 2, 3, 4, 5, 6], outputRange: [0, 0, -size * 0.42, 0, 0, -size * 0.1, 0] }),
  );
  // A 2D twirl: Zib turns side-on, flips round and turns back to face the child.
  const scaleX = Animated.multiply(
    twirl.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [1, 0.08, -1, -0.08, 1] }),
    hop.interpolate({ inputRange: [0, 1, 2, 3, 4, 5, 6], outputRange: [1, 1.12, 0.94, 1, 1.12, 1, 1] }),
  );
  const scaleY = hop.interpolate({ inputRange: [0, 1, 2, 3, 4, 5, 6], outputRange: [1, 0.84, 1.08, 1, 0.86, 1, 1] });

  const dancing = flail !== null;
  const cheer = mood === 'cheer' || dancing;
  const thinking = !dancing && (mood === 'thinking' || mood === 'learning');
  const wiggle = dancing && flail! % 2 === 1;
  const [armL, armR] = dancing
    ? FLAIL[flail!]
    : cheer
      ? ['M40 118 Q18 92 22 70', 'M160 118 Q182 92 178 70']
      : ['M38 122 Q20 138 28 154', thinking ? 'M162 122 Q170 100 150 92' : 'M162 122 Q180 138 172 154'];

  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY }, { scaleX }, { scaleY }] }}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        {/* antennae (they wiggle during the dance) */}
        <Path d={cheer ? (wiggle ? 'M78 62 L50 24' : 'M78 62 L58 18') : 'M80 62 L66 22'} stroke={line} strokeWidth={6} strokeLinecap="round" />
        <Path d={cheer ? (wiggle ? 'M122 62 L150 24' : 'M122 62 L142 18') : 'M120 62 L134 22'} stroke={line} strokeWidth={6} strokeLinecap="round" />
        <Star cx={cheer ? (wiggle ? 48 : 56) : 64} cy={cheer ? (wiggle ? 22 : 16) : 20} r={13} line={line} />
        <Star cx={cheer ? (wiggle ? 152 : 144) : 136} cy={cheer ? (wiggle ? 22 : 16) : 20} r={13} line={line} />
        {/* feet */}
        <Ellipse cx={72} cy={182} rx={20} ry={10} fill={line} />
        <Ellipse cx={128} cy={182} rx={20} ry={10} fill={line} />
        {/* arms */}
        <Path d={armL} stroke={line} strokeWidth={14} strokeLinecap="round" fill="none" />
        <Path d={armL} stroke={colors.leaf} strokeWidth={8} strokeLinecap="round" fill="none" />
        <Path d={armR} stroke={line} strokeWidth={14} strokeLinecap="round" fill="none" />
        <Path d={armR} stroke={colors.leaf} strokeWidth={8} strokeLinecap="round" fill="none" />
        {/* body */}
        <Path d="M100 52 C150 52 170 96 168 132 C166 166 138 180 100 180 C62 180 34 166 32 132 C30 96 50 52 100 52 Z" fill={colors.leaf} stroke={line} strokeWidth={6} />
        <Ellipse cx={100} cy={150} rx={42} ry={22} fill="#B8EC98" />
        {/* spots */}
        <Circle cx={56} cy={110} r={6} fill="#6CC447" />
        <Circle cx={146} cy={104} r={5} fill="#6CC447" />
        {/* rosy cheeks when dancing */}
        {dancing && <Circle cx={62} cy={134} r={9} fill={colors.coral} opacity={0.55} />}
        {dancing && <Circle cx={138} cy={134} r={9} fill={colors.coral} opacity={0.55} />}
        {/* eye: a happy closed arc while dancing */}
        {dancing ? (
          <>
            <Circle cx={100} cy={104} r={30} fill={colors.white} stroke={colors.ink} strokeWidth={5} />
            <Path d="M80 110 Q100 86 120 110" stroke={colors.ink} strokeWidth={8} fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <Circle cx={100} cy={104} r={30} fill={colors.white} stroke={colors.ink} strokeWidth={5} />
            <Circle cx={thinking ? 110 : 104} cy={thinking ? 96 : 108} r={14} fill={colors.ink} />
            <Circle cx={thinking ? 115 : 109} cy={thinking ? 91 : 103} r={5} fill={colors.white} />
          </>
        )}
        {mood === 'learning' && !dancing && <Path d="M72 70 Q100 60 128 70" stroke={colors.ink} strokeWidth={5} fill="none" strokeLinecap="round" />}
        {/* the big smile, drawn inside the SVG so it twirls with Zib */}
        {dancing && (
          <>
            <Path d="M74 140 Q100 176 126 140 Z" fill={colors.ink} stroke={colors.ink} strokeWidth={4} strokeLinejoin="round" />
            <Path d="M88 156 Q100 166 112 156 Q100 150 88 156 Z" fill={colors.coral} />
          </>
        )}
      </Svg>
      {/* everyday mouth sits on top so it can animate while Zib talks */}
      {!dancing && (
        <Animated.View
          style={{
            position: 'absolute',
            left: size * 0.43,
            top: size * 0.715,
            width: size * 0.14,
            height: size * 0.07,
            borderBottomLeftRadius: size,
            borderBottomRightRadius: size,
            backgroundColor: colors.ink,
            transform: [{ scaleY: talking ? mouth.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.4] }) : cheer ? 1.3 : 0.8 }],
          }}
        />
      )}
    </Animated.View>
  );
}

export function Star({ cx, cy, r, fill = colors.star, line = colors.ink }: { cx: number; cy: number; r: number; fill?: string; line?: string }) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.48;
    pts.push(`${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`);
  }
  return <Path d={`M${pts.join(' L')} Z`} fill={fill} stroke={line} strokeWidth={3} strokeLinejoin="round" />;
}

export function StarIcon({ size = 28, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Star cx={20} cy={21} r={17} fill={filled ? colors.star : colors.lockGrey} />
    </Svg>
  );
}

const BODY: Record<AlienSpec['shape'], string> = {
  blob: 'M100 60 C148 60 164 100 162 134 C160 166 134 178 100 178 C66 178 40 166 38 134 C36 100 52 60 100 60 Z',
  bean: 'M100 50 C138 50 150 84 146 112 C142 140 160 176 104 178 C52 180 50 148 56 118 C62 88 58 50 100 50 Z',
  drop: 'M100 40 C120 70 162 100 160 136 C158 166 134 178 100 178 C66 178 42 166 40 136 C38 100 80 70 100 40 Z',
};

/** One of the aliens to rescue. Drawn from its spec; `locked` shows a mystery silhouette. */
export function Alien({ spec, size = 90, locked = false, line = colors.ink }: { spec: AlienSpec; size?: number; locked?: boolean; line?: string }) {
  const fill = locked ? colors.lockGrey : spec.colour;
  const eyeXs = spec.eyes === 1 ? [100] : spec.eyes === 2 ? [80, 120] : [72, 100, 128];
  const eyeR = spec.eyes === 1 ? 24 : spec.eyes === 2 ? 17 : 13;
  const antX = spec.antennae === 1 ? [100] : spec.antennae === 2 ? [78, 122] : [];
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {antX.map((x, i) => (
        <G key={i}>
          <Path d={`M${x} 66 L${x + (x < 100 ? -10 : x > 100 ? 10 : 0)} 28`} stroke={line} strokeWidth={6} strokeLinecap="round" />
          <Circle cx={x + (x < 100 ? -10 : x > 100 ? 10 : 0)} cy={24} r={10} fill={locked ? colors.lockGrey : colors.star} stroke={line} strokeWidth={4} />
        </G>
      ))}
      <Ellipse cx={76} cy={182} rx={16} ry={8} fill={line} />
      <Ellipse cx={124} cy={182} rx={16} ry={8} fill={line} />
      <Path d={BODY[spec.shape]} fill={fill} stroke={line} strokeWidth={6} />
      {locked ? (
        <Path d="M86 108 Q86 92 100 92 Q114 92 114 104 Q114 114 100 118 L100 128 M100 140 L100 142" stroke={colors.ink} strokeWidth={7} fill="none" strokeLinecap="round" />
      ) : (
        <>
          {eyeXs.map((x) => (
            <G key={x}>
              <Circle cx={x} cy={112} r={eyeR} fill={colors.white} stroke={colors.ink} strokeWidth={4} />
              <Circle cx={x + 3} cy={115} r={eyeR * 0.45} fill={colors.ink} />
            </G>
          ))}
          <Path d="M84 146 Q100 160 116 146" stroke={colors.ink} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

/** A planet with a ring and craters. */
export function PlanetArt({ size = 110, colour, locked = false, ring = true, line = colors.ink }: { size?: number; colour: string; locked?: boolean; ring?: boolean; line?: string }) {
  const fill = locked ? colors.lockGrey : colour;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {ring && <Ellipse cx={100} cy={104} rx={94} ry={26} fill="none" stroke={line} strokeWidth={14} />}
      {ring && <Ellipse cx={100} cy={104} rx={94} ry={26} fill="none" stroke={locked ? '#E2DDCC' : colors.cream} strokeWidth={7} />}
      <Circle cx={100} cy={100} r={64} fill={fill} stroke={line} strokeWidth={6} />
      <Circle cx={78} cy={82} r={12} fill={colors.ink} opacity={0.15} />
      <Circle cx={122} cy={118} r={16} fill={colors.ink} opacity={0.15} />
      <Circle cx={112} cy={74} r={7} fill={colors.ink} opacity={0.15} />
      {ring && <Path d="M8 104 C20 124 180 124 192 104" fill="none" stroke={line} strokeWidth={14} />}
      {ring && <Path d="M8 104 C20 124 180 124 192 104" fill="none" stroke={locked ? '#E2DDCC' : colors.cream} strokeWidth={7} />}
    </Svg>
  );
}

export function LockBadge({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Rect x={8} y={17} width={24} height={18} rx={4} fill={colors.ink} />
      <Path d="M13 18 V13 A7 7 0 0 1 27 13 V18" stroke={colors.ink} strokeWidth={4} fill="none" />
      <Circle cx={20} cy={26} r={3} fill={colors.cream} />
    </Svg>
  );
}

/**
 * Zib's ship. One light per sound: `lit` of `lights` glow as sounds are mastered.
 * `paint` recolours the dome (ship upgrades); `children` can draw extra parts on top (same 260x160 box).
 */
export function Ship({
  size = 160,
  lights = 8,
  lit = 0,
  line = colors.ink,
  paint = colors.sky,
  children,
}: {
  size?: number;
  lights?: number;
  lit?: number;
  line?: string;
  paint?: string;
  children?: React.ReactNode;
}) {
  const gap = 200 / Math.max(1, lights - 1);
  const r = Math.max(3.5, Math.min(7, gap / 2.6));
  return (
    <View style={{ width: size, height: size * 0.62 }}>
      <Svg width={size} height={size * 0.62} viewBox="0 0 260 160">
        <Path d="M40 110 Q130 20 220 110 Z" fill={paint} stroke={line} strokeWidth={6} strokeLinejoin="round" />
        <Ellipse cx={130} cy={112} rx={118} ry={30} fill={colors.lilac} stroke={line} strokeWidth={6} />
        <Ellipse cx={130} cy={62} rx={34} ry={22} fill="#CDEBFF" stroke={line} strokeWidth={5} />
        {Array.from({ length: lights }).map((_, i) => (
          <Circle key={i} cx={30 + i * gap} cy={116} r={r} fill={i < lit ? colors.star : colors.inkSoft} stroke={line} strokeWidth={2.5} />
        ))}
        {lit < lights && <Path d="M196 96 L206 84 L212 98 L222 88" stroke={colors.coral} strokeWidth={5} fill="none" strokeLinecap="round" />}
        {children}
      </Svg>
    </View>
  );
}

/** Static starfield for space screens. */
export function Starfield({ width, height, seed = 3 }: { width: number; height: number; seed?: number }) {
  let a = seed;
  const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
  const dots = Array.from({ length: 46 }, () => ({ x: rnd() * width, y: rnd() * height, r: rnd() * 2.2 + 0.6, o: rnd() * 0.6 + 0.3 }));
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      {dots.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={colors.cream} opacity={d.o} />
      ))}
    </Svg>
  );
}
