// Zib's ship: spend stars on paint and parts, and see the sticker book.
import React, { useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useApp } from '../app/AppContext';
import { Starfield } from '../components/art';
import { StickerArt } from '../components/extras';
import { MyShip, useShipProgress } from '../components/MyShip';
import { BackArrow, Body, H1, H2, IconButton, Screen, tapFeedback } from '../components/ui';
import { SHIP_ITEMS, STICKERS } from '../coach/rewards';
import { effect } from '../audio/player';
import { colors, fonts } from '../theme';
import { ShopItem, StarPill } from './CrewScreen';
import Svg, { Circle, Path } from 'react-native-svg';

function PartIcon({ id, colour }: { id: string; colour?: string }) {
  return (
    <Svg width={50} height={50} viewBox="0 0 60 60">
      {colour ? (
        <>
          <Path d="M16 50 L22 18 L38 18 L44 50 Z" fill={colour} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
          <Path d="M22 18 L22 8 L38 8 L38 18" fill={colors.white} stroke={colors.ink} strokeWidth={3} />
        </>
      ) : id === 'flag' ? (
        <>
          <Path d="M18 54 L18 8" stroke={colors.ink} strokeWidth={4} strokeLinecap="round" />
          <Path d="M18 8 L48 16 L18 26 Z" fill={colors.coral} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
        </>
      ) : id === 'lights' ? (
        [colors.coral, colors.star, colors.leaf, colors.sky].map((c, i) => <Circle key={i} cx={12 + i * 12} cy={30 + (i % 2 ? -6 : 6)} r={6} fill={c} stroke={colors.ink} strokeWidth={2.5} />)
      ) : id === 'fins' ? (
        <Path d="M30 8 L52 50 L8 50 Z" fill={colors.coral} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
      ) : id === 'dish' ? (
        <>
          <Path d="M8 22 Q28 52 52 26 Z" fill={colors.white} stroke={colors.ink} strokeWidth={3} strokeLinejoin="round" />
          <Path d="M30 38 L30 54" stroke={colors.ink} strokeWidth={4} />
        </>
      ) : (
        <>
          <Path d="M14 10 Q30 64 46 10 Z" fill={colors.orange} stroke={colors.ink} strokeWidth={3} />
          <Path d="M22 12 Q30 44 38 12 Z" fill={colors.star} />
        </>
      )}
    </Svg>
  );
}

export default function ShipScreen() {
  const { back, meta, stars, spend, updateMeta } = useApp();
  const { width } = useWindowDimensions();
  const ship = useShipProgress();
  const [note, setNote] = useState<string | null>(null);

  const buy = async (id: string, cost: number, kind: 'paint' | 'part') => {
    tapFeedback();
    const owned = meta.owned.includes(id);
    if (owned) {
      if (kind === 'paint') {
        await updateMeta((m) => ({ ...m, ship: { ...m.ship, paint: m.ship.paint === id ? 'sky' : id } }));
        effect('sparkle');
      }
      return;
    }
    const ok = await spend(cost, (m) => ({ ...m, owned: [...m.owned, id], ship: kind === 'paint' ? { ...m.ship, paint: id } : m.ship }));
    if (!ok) return setNote('Not enough stars yet. Play a game to earn more!');
    setNote(null);
    effect('sparkle');
  };

  return (
    <Screen bg={colors.spaceDeep}>
      <Starfield width={width} height={1400} seed={11} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton label="Back" onPress={back}>
          <BackArrow />
        </IconButton>
        <StarPill stars={stars} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}>
        <H1 colour={colors.cream}>Zib's ship</H1>
        <View style={{ alignItems: 'center' }}>
          <MyShip size={Math.min(320, width - 60)} />
          <Text style={{ fontFamily: fonts.body, fontSize: 15, color: colors.cream }}>
            Repairs: {ship.done} of {ship.total} sounds mastered
          </Text>
        </View>
        {note ? <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.star, textAlign: 'center' }}>{note}</Text> : null}

        <H2 colour={colors.cream}>Paint</H2>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {SHIP_ITEMS.filter((i) => i.kind === 'paint').map((i) => {
            const owned = meta.owned.includes(i.id);
            return (
              <ShopItem key={i.id} label={i.name} cost={owned ? null : i.cost} selected={meta.ship.paint === i.id} onPress={() => buy(i.id, i.cost, 'paint')}>
                <PartIcon id={i.id} colour={i.colour} />
              </ShopItem>
            );
          })}
        </View>

        <H2 colour={colors.cream}>Parts</H2>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {SHIP_ITEMS.filter((i) => i.kind === 'part').map((i) => {
            const owned = meta.owned.includes(i.id);
            return (
              <ShopItem key={i.id} label={i.name} cost={owned ? null : i.cost} selected={owned} onPress={() => buy(i.id, i.cost, 'part')}>
                <PartIcon id={i.id} />
              </ShopItem>
            );
          })}
        </View>

        <H2 colour={colors.cream}>Sticker book</H2>
        <Body colour={colors.lockGrey} style={{ fontSize: 14 }}>
          Stickers are earned, not bought. Each one goes on your ship.
        </Body>
        <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          {STICKERS.map((s) => {
            const got = meta.stickers.includes(s.id);
            return (
              <View key={s.id} style={{ width: 96, alignItems: 'center', gap: 4 }}>
                <StickerArt shape={s.shape} colour={s.colour} size={62} locked={!got} />
                <Text style={{ fontFamily: fonts.heading, fontSize: 13, color: got ? colors.cream : colors.lockGrey, textAlign: 'center' }}>{got ? s.name : s.how}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}
