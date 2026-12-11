import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { LockBadge, native, PlanetArt, StarIcon, Starfield, Zib } from '../components/art';
import { DressedAlien, FlameIcon } from '../components/extras';
import { MyShip, useShipProgress } from '../components/MyShip';
import { BackArrow, Button, IconButton, Screen, SpeechBubble, tapFeedback } from '../components/ui';
import { uk } from '../content/packs/uk';
import { getRecord, rescuedAliens } from '../coach/coach';
import { play } from '../audio/player';
import { colors, fonts } from '../theme';

/** The space map: Planets 1 and 2 are free; the rest come with the family plan as they're built. */
export default function MapScreen() {
  const { back, go, records, settings, stars, meta, planetOpen } = useApp();
  const { width } = useWindowDimensions();
  const [message, setMessage] = useState<string | null>(null);
  const rescued = useMemo(() => rescuedAliens(uk, records), [records]);
  const ship = useShipProgress();

  const tapLocked = (p: (typeof uk.planets)[number]) => {
    tapFeedback();
    if (p.available && p.free) setMessage(`Meet every sound on ${uk.planets[p.id - 2].name} to fly to ${p.name}!`);
    else if (!p.available) setMessage(`${p.name} is still being built. Keep exploring!`);
    else setMessage(settings.familyPlan ? `${p.name} opens soon!` : `${p.name} is part of the family plan.`);
  };

  return (
    <Screen bg={colors.spaceDeep}>
      <Starfield width={width} height={1600} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton label="Back" onPress={back}>
          <BackArrow />
        </IconButton>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pill label={`${meta.streak.count} day streak`}>
            <FlameIcon size={22} lit={meta.streak.count > 0} />
            <Text style={pillText}>{meta.streak.count}</Text>
          </Pill>
          <Pill label={`${stars} stars`}>
            <StarIcon size={22} />
            <Text style={pillText}>{stars}</Text>
          </Pill>
          <Pill label="My alien crew" onPress={() => go({ name: 'crew' })} colour={colors.lilac}>
            <Text style={pillText}>Crew {rescued.length}</Text>
          </Pill>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40, alignItems: 'center' }}>
        {/* Zib's ship with the rescued crew around it. Tap the ship to decorate it. */}
        <Pressable accessibilityRole="button" accessibilityLabel="My ship" onPress={() => go({ name: 'ship' })} style={{ alignItems: 'center', marginTop: 8 }}>
          <MyShip size={Math.min(270, width * 0.66)} />
          <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.cream, marginTop: 2 }}>
            Ship repairs: {ship.done} of {ship.total} sounds · tap to decorate
          </Text>
        </Pressable>
        <CrewScene ids={rescued} />

        {/* Free planets */}
        {uk.planets
          .filter((p) => p.free)
          .map((p) => {
            const open = planetOpen(p.id);
            const met = p.sounds.filter((s) => getRecord(records, 'sound', s).lastSeen > 0).length;
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={open ? `Fly to ${p.name}` : `${p.name}, locked`}
                onPress={() => {
                  if (!open) return tapLocked(p);
                  tapFeedback();
                  go({ name: 'planet', planetId: p.id });
                }}
                style={({ pressed }) => ({ alignItems: 'center', marginTop: 18, transform: [{ scale: pressed ? 0.96 : 1 }] })}
              >
                <View>
                  <PlanetArt size={p.id === 1 ? 170 : 150} colour={p.colour} locked={!open} line={open ? colors.cream : colors.inkSoft} />
                  {!open ? (
                    <View style={{ position: 'absolute', right: 10, bottom: 12 }}>
                      <LockBadge size={34} />
                    </View>
                  ) : null}
                </View>
                <Text style={{ fontFamily: fonts.headingBold, fontSize: 24, color: open ? colors.cream : colors.lockGrey }}>{p.name}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.lockGrey }}>
                  {open ? `${met} of ${p.sounds.length} sounds found` : p.stage}
                </Text>
                {open ? <Button label="Play" onPress={() => go({ name: 'planet', planetId: p.id })} style={{ marginTop: 10, minWidth: 180 }} /> : null}
              </Pressable>
            );
          })}

        {/* Family-plan planets, zig-zagging down the map */}
        <View style={{ marginTop: 26, width: '100%', paddingHorizontal: 24, gap: 10 }}>
          {uk.planets
            .filter((p) => !p.free)
            .map((p, i) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}, locked`}
                onPress={() => tapLocked(p)}
                style={{ flexDirection: i % 2 ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}
              >
                <View>
                  <PlanetArt size={90} colour={p.colour} locked ring={i % 2 === 0} line={colors.inkSoft} />
                  <View style={{ position: 'absolute', right: 4, bottom: 6 }}>
                    <LockBadge size={28} />
                  </View>
                </View>
                <View style={{ flexShrink: 1, alignItems: i % 2 ? 'flex-end' : 'flex-start' }}>
                  <Text style={{ fontFamily: fonts.headingBold, fontSize: 18, color: colors.cream }}>{p.name}</Text>
                  <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.lockGrey }}>{p.stage}</Text>
                </View>
              </Pressable>
            ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mission Day, locked"
            onPress={() => {
              tapFeedback();
              setMessage('Mission Day is a fun practice run for the phonics check. Coming with the family plan.');
            }}
            style={{ alignSelf: 'center', marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 3, borderColor: colors.lockGrey, borderStyle: 'dashed', borderRadius: 18, paddingHorizontal: 18, paddingVertical: 12 }}
          >
            <LockBadge size={26} />
            <Text style={{ fontFamily: fonts.headingBold, fontSize: 19, color: colors.lockGrey }}>Mission Day</Text>
          </Pressable>
        </View>
      </ScrollView>

      {message ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close message"
          onPress={() => setMessage(null)}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 12, backgroundColor: 'rgba(19,28,68,0.94)' }}
        >
          <Zib size={90} mood="thinking" line={colors.cream} />
          <SpeechBubble text={message} style={{ marginBottom: 20, flexShrink: 1 }} />
        </Pressable>
      ) : null}
    </Screen>
  );
}

/** Rescued aliens hang out under the ship, bobbing about; tap one to hear its name. */
export function CrewScene({ ids, max = 7 }: { ids: string[]; max?: number }) {
  const { meta } = useApp();
  const show = ids.slice(-max);
  if (!show.length) {
    return <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.lockGrey, marginTop: 6 }}>Rescue aliens by mastering sounds</Text>;
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4, marginTop: 4, paddingHorizontal: 10 }}>
      {show.map((id, i) => (
        <CrewMember key={id} id={id} index={i} outfit={meta.outfits[id]} />
      ))}
    </View>
  );
}

function CrewMember({ id, index, outfit }: { id: string; index: number; outfit?: string | null }) {
  const spec = uk.aliens.find((a) => a.id === id)!;
  const bob = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 900 + index * 130, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: 900 + index * 130, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, index]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spec.name}
      onPress={() => {
        tapFeedback();
        play(`alien/${id}`);
        hop.setValue(0);
        Animated.sequence([
          Animated.timing(hop, { toValue: 1, duration: 180, useNativeDriver: native }),
          Animated.spring(hop, { toValue: 0, friction: 3, useNativeDriver: native }),
        ]).start();
      }}
    >
      <Animated.View
        style={{
          transform: [
            { translateY: Animated.add(bob.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }), hop.interpolate({ inputRange: [0, 1], outputRange: [0, -26] })) },
            { rotate: bob.interpolate({ inputRange: [0, 1], outputRange: [index % 2 ? '-4deg' : '4deg', index % 2 ? '4deg' : '-4deg'] }) },
          ],
        }}
      >
        <DressedAlien spec={spec} size={54} outfit={outfit} line={colors.cream} />
      </Animated.View>
    </Pressable>
  );
}

function Pill({ children, label, onPress, colour = colors.cream }: { children: React.ReactNode; label: string; onPress?: () => void; colour?: string }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={() => {
        tapFeedback();
        onPress?.();
      }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colour, borderWidth: 3, borderColor: colors.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}
    >
      {children}
    </Pressable>
  );
}
const pillText = { fontFamily: fonts.headingBold, fontSize: 17, color: colors.ink } as const;
