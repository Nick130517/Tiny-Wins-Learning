// Small drawings for the games, shops and rewards. Simple shapes in the brand palette, with the
// same chunky outlines as Zib, so they can be swapped for the children's drawings later.
import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '../theme';
import type { GameId } from '../coach/coach';
import type { Alien } from '../content/types';
import { View } from 'react-native';
import { Alien as AlienArt, Star } from './art';

const INK = colors.ink;

/** Outfits drawn on top of an alien (same 200x200 box as <Alien>). */
export function OutfitLayer({ outfit, shape, line = INK }: { outfit: string | null | undefined; shape: Alien['shape']; line?: string }) {
  if (!outfit) return null;
  const top = shape === 'blob' ? 62 : shape === 'bean' ? 54 : 50;
  switch (outfit) {
    case 'party':
      return (
        <G>
          <Path d={`M100 ${top - 56} L76 ${top + 6} L124 ${top + 6} Z`} fill={colors.coral} stroke={line} strokeWidth={5} strokeLinejoin="round" />
          <Path d={`M90 ${top - 22} L110 ${top - 30} M84 ${top - 6} L116 ${top - 16}`} stroke={colors.star} strokeWidth={5} strokeLinecap="round" />
          <Circle cx={100} cy={top - 58} r={9} fill={colors.star} stroke={line} strokeWidth={4} />
        </G>
      );
    case 'bow':
      return (
        <G>
          <Path d={`M128 ${top + 10} L108 ${top - 6} L108 ${top + 26} Z`} fill={colors.coral} stroke={line} strokeWidth={4} strokeLinejoin="round" />
          <Path d={`M128 ${top + 10} L148 ${top - 6} L148 ${top + 26} Z`} fill={colors.coral} stroke={line} strokeWidth={4} strokeLinejoin="round" />
          <Circle cx={128} cy={top + 10} r={7} fill={colors.star} stroke={line} strokeWidth={4} />
        </G>
      );
    case 'shades':
      return (
        <G>
          <Rect x={54} y={100} width={40} height={24} rx={10} fill={INK} />
          <Rect x={106} y={100} width={40} height={24} rx={10} fill={INK} />
          <Path d="M94 108 Q100 102 106 108" stroke={INK} strokeWidth={5} fill="none" />
          <Path d="M62 106 L74 106" stroke={colors.white} strokeWidth={4} strokeLinecap="round" />
          <Path d="M114 106 L126 106" stroke={colors.white} strokeWidth={4} strokeLinecap="round" />
        </G>
      );
    case 'flower':
      return (
        <G>
          {[0, 72, 144, 216, 288].map((a) => (
            <Circle key={a} cx={136 + 13 * Math.cos((a * Math.PI) / 180)} cy={top + 14 + 13 * Math.sin((a * Math.PI) / 180)} r={9} fill={colors.lilac} stroke={line} strokeWidth={3} />
          ))}
          <Circle cx={136} cy={top + 14} r={8} fill={colors.star} stroke={line} strokeWidth={3} />
        </G>
      );
    case 'cap':
      return (
        <G>
          <Path d={`M66 ${top + 12} Q66 ${top - 34} 100 ${top - 34} Q134 ${top - 34} 134 ${top + 12} Z`} fill={colors.sky} stroke={line} strokeWidth={5} />
          <Path d={`M120 ${top + 10} Q150 ${top + 6} 160 ${top + 16} L120 ${top + 18} Z`} fill={colors.sky} stroke={line} strokeWidth={5} strokeLinejoin="round" />
          <Star cx={100} cy={top - 10} r={12} line={line} />
        </G>
      );
    case 'crown':
      return (
        <G>
          <Path
            d={`M68 ${top + 8} L68 ${top - 30} L84 ${top - 12} L100 ${top - 40} L116 ${top - 12} L132 ${top - 30} L132 ${top + 8} Z`}
            fill={colors.star}
            stroke={line}
            strokeWidth={5}
            strokeLinejoin="round"
          />
          <Circle cx={100} cy={top - 4} r={6} fill={colors.coral} stroke={line} strokeWidth={3} />
          <Circle cx={80} cy={top - 2} r={4} fill={colors.sky} />
          <Circle cx={120} cy={top - 2} r={4} fill={colors.sky} />
        </G>
      );
    default:
      return null;
  }
}

/** Outfit on its own, for shop buttons. */
export function OutfitIcon({ outfit, size = 56 }: { outfit: string; size?: number }) {
  const viewBox = outfit === 'shades' ? '44 84 112 56' : outfit === 'flower' ? '106 40 60 60' : outfit === 'bow' ? '100 46 56 46' : '56 -10 110 84';
  return (
    <Svg width={size} height={size} viewBox={viewBox}>
      <OutfitLayer outfit={outfit} shape="blob" />
    </Svg>
  );
}

export function FoodIcon({ food, size = 52 }: { food: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {food === 'berry' ? (
        <G>
          {[
            [38, 56],
            [62, 56],
            [50, 36],
            [50, 70],
          ].map(([x, y], i) => (
            <Circle key={i} cx={x} cy={y} r={16} fill={i % 2 ? colors.lilac : colors.sky} stroke={INK} strokeWidth={4} />
          ))}
          <Path d="M50 20 Q58 10 68 14" stroke={colors.leaf} strokeWidth={6} fill="none" strokeLinecap="round" />
        </G>
      ) : food === 'cheese' ? (
        <G>
          <Path d="M14 72 L86 72 L86 46 L14 30 Z" fill={colors.star} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <Circle cx={40} cy={56} r={6} fill={colors.orange} />
          <Circle cx={66} cy={60} r={5} fill={colors.orange} />
          <Circle cx={58} cy={48} r={3} fill={colors.orange} />
        </G>
      ) : (
        <G>
          <Star cx={50} cy={52} r={38} fill="#D9984A" />
          <Circle cx={42} cy={48} r={4} fill={INK} />
          <Circle cx={58} cy={56} r={4} fill={INK} />
          <Circle cx={50} cy={36} r={3} fill={INK} />
        </G>
      )}
    </Svg>
  );
}

export function FlameIcon({ size = 24, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M20 3 C26 12 34 16 32 26 C30 34 24 38 20 38 C14 38 8 33 8 25 C8 18 14 16 14 9 C17 12 18 15 18 18 C20 14 21 9 20 3 Z" fill={lit ? colors.orange : colors.lockGrey} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M20 22 C24 26 25 30 22 34 C19 35 16 33 16 30 C16 27 19 26 20 22 Z" fill={lit ? colors.star : '#E2DDCC'} />
    </Svg>
  );
}

export function Ufo({ size = 90 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.7} viewBox="0 0 120 84">
      <Ellipse cx={60} cy={34} rx={24} ry={20} fill="#CDEBFF" stroke={INK} strokeWidth={4} />
      <Ellipse cx={60} cy={50} rx={54} ry={16} fill={colors.lilac} stroke={INK} strokeWidth={4} />
      {[24, 42, 60, 78, 96].map((x) => (
        <Circle key={x} cx={x} cy={52} r={4} fill={colors.star} />
      ))}
      <Path d="M44 66 L34 82 M76 66 L86 82" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

export function RocketArt({ size = 80, flame = false }: { size?: number; flame?: boolean }) {
  return (
    <Svg width={size * 0.6} height={size} viewBox="0 0 60 100">
      {flame && <Path d="M22 80 Q30 104 38 80 Z" fill={colors.orange} stroke={INK} strokeWidth={3} />}
      {flame && <Path d="M26 80 Q30 94 34 80 Z" fill={colors.star} />}
      <Path d="M14 70 L4 84 L18 80 Z M46 70 L56 84 L42 80 Z" fill={colors.coral} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M30 4 C44 18 46 40 44 80 L16 80 C14 40 16 18 30 4 Z" fill={colors.white} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
      <Circle cx={30} cy={38} r={9} fill={colors.sky} stroke={INK} strokeWidth={3} />
      <Path d="M18 22 Q30 10 42 22" fill={colors.coral} stroke={INK} strokeWidth={3} />
    </Svg>
  );
}

/** A meteor rock with a fiery tail and a letter on it. */
export function MeteorArt({ size = 74, letter, colour = colors.orange }: { size?: number; letter: string; colour?: string }) {
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 0 100 140">
      <Path d="M30 50 Q50 -10 70 50 Z" fill={colors.star} opacity={0.9} />
      <Path d="M38 52 Q50 10 62 52 Z" fill={colors.coral} opacity={0.9} />
      <Circle cx={50} cy={88} r={44} fill={colour} stroke={colors.cream} strokeWidth={5} />
      <Circle cx={26} cy={74} r={6} fill={INK} opacity={0.18} />
      <Circle cx={76} cy={104} r={8} fill={INK} opacity={0.18} />
      <Circle cx={50} cy={90} r={27} fill={colors.cream} />
      <SvgText x={50} y={104} fontSize={40} fontFamily="Andika_700Bold" fill={INK} textAnchor="middle">
        {letter}
      </SvgText>
    </Svg>
  );
}

export function GameIcon({ game, size = 64 }: { game: GameId; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {game === 'quiz' && (
        <G>
          <Rect x={10} y={14} width={80} height={60} rx={18} fill={colors.white} stroke={INK} strokeWidth={5} />
          <Path d="M30 74 L26 92 L46 74 Z" fill={colors.white} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <Path d="M30 36 H40 L52 26 V62 L40 52 H30 Z" fill={colors.sky} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M60 34 Q68 44 60 54 M66 28 Q80 44 66 60" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
        </G>
      )}
      {game === 'meteor' && (
        <G>
          <Path d="M20 20 L56 50 L44 58 Z" fill={colors.star} />
          <Path d="M30 16 L64 44 L58 50 Z" fill={colors.coral} />
          <Circle cx={64} cy={64} r={26} fill={colors.orange} stroke={INK} strokeWidth={5} />
          <Circle cx={56} cy={58} r={5} fill={INK} opacity={0.25} />
          <Circle cx={72} cy={72} r={6} fill={INK} opacity={0.25} />
        </G>
      )}
      {game === 'bubbles' && (
        <G>
          <Circle cx={36} cy={60} r={24} fill="#CDEBFF" stroke={INK} strokeWidth={4} />
          <Circle cx={68} cy={38} r={18} fill="#CDEBFF" stroke={INK} strokeWidth={4} />
          <Circle cx={74} cy={76} r={12} fill="#CDEBFF" stroke={INK} strokeWidth={4} />
          <Path d="M26 50 Q30 44 36 44" stroke={colors.white} strokeWidth={5} fill="none" strokeLinecap="round" />
          <Path d="M62 30 Q65 26 70 26" stroke={colors.white} strokeWidth={4} fill="none" strokeLinecap="round" />
        </G>
      )}
      {game === 'build' && (
        <G>
          {[
            [10, colors.coral, 'c'],
            [38, colors.star, 'a'],
            [66, colors.leaf, 't'],
          ].map(([x, c, l]) => (
            <G key={String(x)}>
              <Rect x={x as number} y={36} width={26} height={30} rx={6} fill={c as string} stroke={INK} strokeWidth={4} />
              <SvgText x={(x as number) + 13} y={59} fontSize={22} fontFamily="Andika_700Bold" fill={INK} textAnchor="middle">
                {l as string}
              </SvgText>
            </G>
          ))}
          <Path d="M10 78 H92" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        </G>
      )}
      {game === 'sort' && (
        <G>
          <Path d="M8 48 L46 48 L40 90 L14 90 Z" fill={colors.leaf} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M54 48 L92 48 L86 90 L60 90 Z" fill={colors.lilac} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <Rect x={30} y={12} width={40} height={26} rx={6} fill={colors.white} stroke={INK} strokeWidth={4} />
          <Path d="M50 40 L50 46" stroke={INK} strokeWidth={4} />
        </G>
      )}
      {game === 'rocket' && (
        <G>
          <Path d="M42 74 Q50 98 58 74 Z" fill={colors.orange} stroke={INK} strokeWidth={3} />
          <Path d="M36 64 L24 80 L40 76 Z M64 64 L76 80 L60 76 Z" fill={colors.coral} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <Path d="M50 6 C64 20 66 42 64 74 L36 74 C34 42 36 20 50 6 Z" fill={colors.white} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
          <Circle cx={50} cy={38} r={9} fill={colors.sky} stroke={INK} strokeWidth={3} />
        </G>
      )}
    </Svg>
  );
}

/** Sticker drawings for the sticker book and the ship. */
export function StickerArt({ shape, colour, size = 48, locked = false }: { shape: string; colour: string; size?: number; locked?: boolean }) {
  const fill = locked ? colors.lockGrey : colour;
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <Circle cx={30} cy={30} r={27} fill={colors.white} stroke={locked ? colors.inkSoft : INK} strokeWidth={3} />
      {shape === 'star' || shape === 'medal' ? (
        <>
          {shape === 'medal' && <Path d="M22 6 L30 20 L38 6" stroke={fill} strokeWidth={6} fill="none" />}
          <Star cx={30} cy={34} r={16} fill={fill} />
        </>
      ) : shape === 'flame' ? (
        <Path d="M30 10 C35 18 42 22 40 32 C38 40 34 46 30 46 C24 46 19 41 19 34 C19 27 25 25 25 18 C28 21 29 24 29 27 C31 23 31 16 30 10 Z" fill={fill} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      ) : shape === 'book' ? (
        <G>
          <Path d="M12 18 Q22 14 30 20 Q38 14 48 18 L48 44 Q38 40 30 46 Q22 40 12 44 Z" fill={fill} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <Path d="M30 20 V46" stroke={INK} strokeWidth={3} />
        </G>
      ) : shape === 'planet' ? (
        <G>
          <Circle cx={30} cy={30} r={13} fill={fill} stroke={INK} strokeWidth={3} />
          <Ellipse cx={30} cy={32} rx={22} ry={6} fill="none" stroke={INK} strokeWidth={3} />
        </G>
      ) : (
        <G>
          <Path d="M30 14 C42 14 46 24 45 32 C44 41 38 46 30 46 C22 46 16 41 15 32 C14 24 18 14 30 14 Z" fill={fill} stroke={INK} strokeWidth={3} />
          <Circle cx={30} cy={30} r={7} fill={colors.white} stroke={INK} strokeWidth={2} />
          <Circle cx={31} cy={31} r={3} fill={INK} />
        </G>
      )}
    </Svg>
  );
}

/** An alien wearing its outfit (the outfit is drawn in the same 200x200 box on top). */
export function DressedAlien({
  spec,
  size = 90,
  outfit,
  line = INK,
  locked = false,
}: {
  spec: Alien;
  size?: number;
  outfit?: string | null;
  line?: string;
  locked?: boolean;
}) {
  return (
    <View style={{ width: size, height: size }}>
      <AlienArt spec={spec} size={size} locked={locked} line={line} />
      {!locked && outfit ? (
        <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute', left: 0, top: 0 }}>
          <OutfitLayer outfit={outfit} shape={spec.shape} line={line} />
        </Svg>
      ) : null}
    </View>
  );
}

const STICKER_SPOTS: [number, number][] = [
  [92, 94],
  [168, 94],
  [108, 78],
  [152, 78],
  [74, 102],
  [186, 102],
  [130, 92],
  [130, 100],
];

/** Ship upgrades and stickers, drawn inside <Ship> (260x160 box). */
export function ShipParts({ parts, stickers = [], line = INK }: { parts: string[]; stickers?: { colour: string }[]; line?: string }) {
  const has = (p: string) => parts.includes(p);
  return (
    <G>
      {has('booster') && (
        <G>
          <Path d="M104 138 Q130 176 156 138 Z" fill={colors.orange} stroke={line} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M116 140 Q130 162 144 140 Z" fill={colors.star} />
        </G>
      )}
      {has('fins') && (
        <G>
          <Path d="M26 104 L2 140 L42 126 Z" fill={colors.coral} stroke={line} strokeWidth={4} strokeLinejoin="round" />
          <Path d="M234 104 L258 140 L218 126 Z" fill={colors.coral} stroke={line} strokeWidth={4} strokeLinejoin="round" />
        </G>
      )}
      {has('flag') && (
        <G>
          <Path d="M130 42 L130 4" stroke={line} strokeWidth={4} strokeLinecap="round" />
          <Path d="M130 4 L158 12 L130 20 Z" fill={colors.coral} stroke={line} strokeWidth={3} strokeLinejoin="round" />
        </G>
      )}
      {has('dish') && (
        <G>
          <Path d="M84 70 L76 52" stroke={line} strokeWidth={4} strokeLinecap="round" />
          <Path d="M58 46 Q72 70 96 50 Z" fill={colors.white} stroke={line} strokeWidth={4} strokeLinejoin="round" />
          <Circle cx={76} cy={50} r={3} fill={colors.coral} />
        </G>
      )}
      {has('lights') &&
        [
          [66, 88, colors.coral],
          [92, 68, colors.star],
          [168, 68, colors.leaf],
          [194, 88, colors.coral],
        ].map(([x, y, c], i) => <Circle key={i} cx={x as number} cy={y as number} r={6} fill={c as string} stroke={line} strokeWidth={2.5} />)}
      {stickers.slice(0, STICKER_SPOTS.length).map((st, i) => (
        <G key={i}>
          <Circle cx={STICKER_SPOTS[i][0]} cy={STICKER_SPOTS[i][1]} r={7} fill={colors.white} stroke={line} strokeWidth={2} />
          <Star cx={STICKER_SPOTS[i][0]} cy={STICKER_SPOTS[i][1] + 0.5} r={5} fill={st.colour} line={st.colour} />
        </G>
      ))}
    </G>
  );
}
