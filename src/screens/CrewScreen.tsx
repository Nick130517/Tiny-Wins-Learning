// The alien crew: every alien to rescue, grouped by planet. Tap a rescued alien to visit it:
// feed it a treat or dress it up, paid for with stars earned in the games.
import React, { useMemo, useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { LockBadge, native, StarIcon } from '../components/art';
import { DressedAlien, FoodIcon, OutfitIcon } from '../components/extras';
import { BackArrow, Body, Button, H1, H2, IconButton, Screen, tapFeedback } from '../components/ui';
import { uk } from '../content/packs/uk';
import { rescuedAliens } from '../coach/coach';
import { FOODS, OUTFITS, dayKey } from '../coach/rewards';
import { effect, play, zibKey } from '../audio/player';
import { colors, fonts } from '../theme';

export default function CrewScreen() {
  const { back, records, meta, stars } = useApp();
  const rescued = useMemo(() => new Set(rescuedAliens(uk, records)), [records]);
  const [visiting, setVisiting] = useState<string | null>(null);
  const planets = uk.planets.filter((p) => p.available);

  return (
    <Screen bg={colors.space}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton label="Back" onPress={back}>
          <BackArrow />
        </IconButton>
        <StarPill stars={stars} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}>
        <H1 colour={colors.cream}>Your alien crew</H1>
        <Body colour={colors.cream}>Master a sound to rescue its alien. Tap a rescued alien to feed it or dress it up.</Body>
        {planets.map((p) => (
          <View key={p.id} style={{ gap: 10 }}>
            <H2 colour={colors.cream}>{p.name}</H2>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
              {uk.sounds
                .filter((s) => s.alien && p.sounds.includes(s.id))
                .map((s) => {
                  const a = uk.aliens.find((x) => x.id === s.alien)!;
                  const got = rescued.has(a.id);
                  const fed = meta.fedOn[a.id] === dayKey();
                  return (
                    <Pressable
                      key={a.id}
                      accessibilityRole="button"
                      accessibilityLabel={got ? `Visit ${a.name}` : `Mystery alien, master the ${s.grapheme} sound`}
                      onPress={() => {
                        tapFeedback();
                        if (got) {
                          play(`alien/${a.id}`);
                          setVisiting(a.id);
                        } else play(s.audio);
                      }}
                      style={{ width: 104, alignItems: 'center', backgroundColor: got ? colors.cream : 'rgba(252,245,224,0.12)', borderRadius: 22, borderWidth: 3, borderColor: got ? colors.ink : colors.inkSoft, paddingVertical: 10 }}
                    >
                      <DressedAlien spec={a} size={74} locked={!got} outfit={meta.outfits[a.id]} line={got ? colors.ink : colors.cream} />
                      <Text style={{ fontFamily: fonts.headingBold, fontSize: 17, color: got ? colors.ink : colors.lockGrey }}>{got ? a.name : '???'}</Text>
                      {got ? (
                        <Text style={{ fontFamily: fonts.body, fontSize: 12, color: fed ? colors.leaf : colors.inkSoft }}>{fed ? 'Fed today' : 'Hungry'}</Text>
                      ) : (
                        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.lockGrey }}>
                          Master <Text style={{ fontFamily: fonts.readBold, fontSize: 16 }}>{s.grapheme}</Text>
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
            </View>
          </View>
        ))}
      </ScrollView>
      {visiting ? <AlienRoom id={visiting} onClose={() => setVisiting(null)} /> : null}
    </Screen>
  );
}

export function StarPill({ stars }: { stars: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
      <StarIcon size={24} />
      <Text style={{ fontFamily: fonts.headingBold, fontSize: 19, color: colors.ink }}>{stars}</Text>
    </View>
  );
}

/** Visiting one alien: feed it and dress it up. */
function AlienRoom({ id, onClose }: { id: string; onClose: () => void }) {
  const { meta, stars, spend, updateMeta, settings } = useApp();
  const spec = uk.aliens.find((a) => a.id === id)!;
  const outfit = meta.outfits[id] ?? null;
  const fed = meta.fedOn[id] === dayKey();
  const [note, setNote] = useState<string | null>(null);
  const [hearts, setHearts] = useState(0);
  const hop = useRef(new Animated.Value(0)).current;
  const heartAnim = useRef(new Animated.Value(0)).current;

  const happy = () => {
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 180, useNativeDriver: native }),
      Animated.spring(hop, { toValue: 0, friction: 3, useNativeDriver: native }),
      Animated.timing(hop, { toValue: 0.6, duration: 140, useNativeDriver: native }),
      Animated.spring(hop, { toValue: 0, friction: 3, useNativeDriver: native }),
    ]).start();
  };

  const feed = async (foodId: string, cost: number) => {
    tapFeedback();
    if (fed) {
      setNote(`${spec.name} is full! Come back tomorrow.`);
      return;
    }
    const ok = await spend(cost, (m) => ({ ...m, fedOn: { ...m.fedOn, [id]: dayKey() } }));
    if (!ok) return setNote('Not enough stars yet. Play a game to earn more!');
    setNote(null);
    effect('munch');
    happy();
    setHearts((h) => h + 1);
    heartAnim.setValue(0);
    Animated.timing(heartAnim, { toValue: 1, duration: 1200, useNativeDriver: native }).start();
    void foodId;
    setTimeout(() => play(zibKey('yum')), 500);
  };

  const wear = async (outfitId: string, cost: number, family: boolean) => {
    tapFeedback();
    if (family && !settings.familyPlan) return setNote('That outfit comes with the family plan.');
    if (meta.owned.includes(outfitId)) {
      await updateMeta((m) => ({ ...m, outfits: { ...m.outfits, [id]: outfit === outfitId ? null : outfitId } }));
      effect('sparkle');
      happy();
      return;
    }
    const ok = await spend(cost, (m) => ({ ...m, owned: [...m.owned, outfitId], outfits: { ...m.outfits, [id]: outfitId } }));
    if (!ok) return setNote('Not enough stars yet. Play a game to earn more!');
    setNote(null);
    effect('sparkle');
    happy();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(19,28,68,0.6)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.cream, borderTopLeftRadius: 30, borderTopRightRadius: 30, borderWidth: 3, borderColor: colors.ink, padding: 20, gap: 14, maxHeight: '92%' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <StarPill stars={stars} />
            <Button label="Done" size="sm" colour={colors.white} onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={{ gap: 14, alignItems: 'center' }}>
            <View style={{ alignItems: 'center', height: 170, justifyContent: 'flex-end' }}>
              <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }) }] }}>
                <DressedAlien spec={spec} size={150} outfit={outfit} />
              </Animated.View>
              {hearts ? (
                <Animated.Text
                  key={hearts}
                  style={{
                    position: 'absolute',
                    top: 10,
                    fontSize: 34,
                    color: colors.coral,
                    opacity: heartAnim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                    transform: [{ translateY: heartAnim.interpolate({ inputRange: [0, 1], outputRange: [20, -30] }) }],
                  }}
                >
                  ♥ ♥
                </Animated.Text>
              ) : null}
            </View>
            <H1>{spec.name}</H1>
            {note ? <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.coral, textAlign: 'center' }}>{note}</Text> : null}

            <H2 style={{ alignSelf: 'flex-start' }}>{fed ? `${spec.name} is full and happy` : `Feed ${spec.name}`}</H2>
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              {FOODS.map((f) => (
                <ShopItem key={f.id} label={f.name} cost={f.cost} onPress={() => feed(f.id, f.cost)} dim={fed}>
                  <FoodIcon food={f.id} size={50} />
                </ShopItem>
              ))}
            </View>

            <H2 style={{ alignSelf: 'flex-start' }}>Dress up</H2>
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              {OUTFITS.map((o) => {
                const owned = meta.owned.includes(o.id);
                const locked = o.family && !settings.familyPlan;
                return (
                  <ShopItem
                    key={o.id}
                    label={o.name}
                    cost={owned ? null : o.cost}
                    selected={outfit === o.id}
                    locked={locked}
                    onPress={() => wear(o.id, o.cost, o.family)}
                  >
                    <OutfitIcon outfit={o.id} size={50} />
                  </ShopItem>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function ShopItem({
  children,
  label,
  cost,
  onPress,
  selected,
  locked,
  dim,
}: {
  children: React.ReactNode;
  label: string;
  cost: number | null;
  onPress: () => void;
  selected?: boolean;
  locked?: boolean;
  dim?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}${cost != null ? `, ${cost} stars` : ''}${locked ? ', family plan' : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 98,
        alignItems: 'center',
        padding: 8,
        borderRadius: 18,
        borderWidth: 3,
        borderColor: selected ? colors.leaf : colors.ink,
        backgroundColor: selected ? 'rgba(144,219,104,0.25)' : colors.white,
        opacity: dim ? 0.5 : 1,
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}
    >
      {children}
      <Text style={{ fontFamily: fonts.heading, fontSize: 13, color: colors.ink, textAlign: 'center' }} numberOfLines={1}>
        {label}
      </Text>
      {locked ? (
        <LockBadge size={20} />
      ) : cost != null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <StarIcon size={16} />
          <Text style={{ fontFamily: fonts.headingBold, fontSize: 14, color: colors.ink }}>{cost}</Text>
        </View>
      ) : (
        <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.inkSoft }}>{selected ? 'Wearing' : 'Yours'}</Text>
      )}
    </Pressable>
  );
}
