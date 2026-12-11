// A planet: the child picks which game to play. Today's mission is highlighted for bonus stars.
import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useApp } from '../app/AppContext';
import { LockBadge, PlanetArt, StarIcon, Starfield, Zib } from '../components/art';
import { FlameIcon, GameIcon } from '../components/extras';
import { BackArrow, IconButton, Screen, SpeechBubble, tapFeedback } from '../components/ui';
import { uk } from '../content/packs/uk';
import { GAMES, gameAvailable, getRecord, type GameId } from '../coach/coach';
import { MISSION_BONUS, dayKey } from '../coach/rewards';
import { play, stopAudio, zibKey } from '../audio/player';
import { colors, fonts } from '../theme';

export const GAME_INFO: Record<GameId, { name: string; blurb: string; colour: string }> = {
  quiz: { name: 'Listen and tap', blurb: 'Hear it, find it', colour: colors.sky },
  meteor: { name: 'Meteor catch', blurb: 'Catch falling sounds', colour: colors.orange },
  bubbles: { name: 'Bubble pop', blurb: 'Pop the sound', colour: colors.lilac },
  build: { name: 'Build-a-word', blurb: 'Spell it out', colour: colors.coral },
  sort: { name: 'Earth or alien?', blurb: 'Real or made-up', colour: colors.leaf },
  rocket: { name: 'Word rocket', blurb: 'Blend and blast off', colour: colors.star },
};

export default function PlanetScreen({ planetId }: { planetId: number }) {
  const { back, go, records, stars, meta, todaysMission } = useApp();
  const { width } = useWindowDimensions();
  const planet = uk.planets.find((p) => p.id === planetId)!;
  const mission = todaysMission();
  const missionDone = meta.missionDoneOn === dayKey();
  const available = useMemo(() => Object.fromEntries(GAMES.map((g) => [g, gameAvailable(g, uk, planetId, records)])), [planetId, records]);
  const metHere = planet.sounds.filter((s) => getRecord(records, 'sound', s).lastSeen > 0);

  useEffect(() => {
    play(zibKey('pick_game'));
    return () => stopAudio();
  }, []);

  const card = width >= 560 ? (width - 72) / 3 : (width - 56) / 2;
  return (
    <Screen bg={colors.spaceDeep}>
      <Starfield width={width} height={1200} seed={planetId + 7} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton label="Back" onPress={back}>
          <BackArrow />
        </IconButton>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pill>
            <FlameIcon size={22} lit={meta.streak.count > 0} />
            <Text style={pillText}>{meta.streak.count}</Text>
          </Pill>
          <Pill>
            <StarIcon size={22} />
            <Text style={pillText}>{stars}</Text>
          </Pill>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PlanetArt size={88} colour={planet.colour} line={colors.cream} />
          <View style={{ flexShrink: 1 }}>
            <Text style={{ fontFamily: fonts.headingBold, fontSize: 26, color: colors.cream }}>{planet.name}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
              {planet.sounds.map((s) => {
                const open = metHere.includes(s);
                return (
                  <View key={s} style={{ minWidth: 26, height: 26, paddingHorizontal: 3, borderRadius: 7, borderWidth: 2, borderColor: colors.ink, backgroundColor: open ? colors.cream : colors.inkSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: fonts.readBold, fontSize: 15, color: open ? colors.ink : colors.lockGrey, marginTop: -2 }}>{open ? s : '?'}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* Today's mission */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={missionDone ? 'Mission done' : `Today's mission: ${GAME_INFO[mission].name}`}
          onPress={() => {
            if (missionDone || !available[mission]) return;
            tapFeedback();
            go({ name: 'session', planetId, game: mission });
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, borderWidth: 3, borderColor: colors.star, backgroundColor: missionDone ? 'rgba(144,219,104,0.2)' : 'rgba(252,208,10,0.14)' }}
        >
          <GameIcon game={mission} size={52} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.star }}>{missionDone ? 'Mission done!' : "Today's mission"}</Text>
            <Text style={{ fontFamily: fonts.headingBold, fontSize: 20, color: colors.cream }}>{GAME_INFO[mission].name}</Text>
          </View>
          {missionDone ? (
            <Text style={{ fontFamily: fonts.headingBold, fontSize: 28, color: colors.leaf }}>✓</Text>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Text style={{ fontFamily: fonts.headingBold, fontSize: 20, color: colors.star }}>+{MISSION_BONUS}</Text>
              <StarIcon size={24} />
            </View>
          )}
        </Pressable>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <Zib size={74} mood="happy" line={colors.cream} />
          <SpeechBubble text={uk.zibLines.pick_game} style={{ marginBottom: 18, flexShrink: 1 }} />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {GAMES.map((g) => {
            const open = available[g];
            const info = GAME_INFO[g];
            return (
              <Pressable
                key={g}
                accessibilityRole="button"
                accessibilityLabel={open ? info.name : `${info.name}, unlocks soon`}
                disabled={!open}
                onPress={() => {
                  tapFeedback();
                  go({ name: 'session', planetId, game: g });
                }}
                style={({ pressed }) => ({ width: card, transform: [{ scale: pressed ? 0.96 : 1 }] })}
              >
                <View style={{ position: 'absolute', left: 5, top: 5, right: -5, bottom: -5, borderRadius: 22, backgroundColor: colors.ink }} />
                <View
                  style={{
                    borderRadius: 22,
                    borderWidth: 3,
                    borderColor: colors.ink,
                    backgroundColor: open ? info.colour : colors.lockGrey,
                    padding: 12,
                    alignItems: 'center',
                    minHeight: 160,
                    opacity: open ? 1 : 0.75,
                  }}
                >
                  {g === mission && !missionDone && open ? (
                    <View style={{ position: 'absolute', right: 8, top: 8 }}>
                      <StarIcon size={26} />
                    </View>
                  ) : null}
                  <View style={{ backgroundColor: colors.cream, borderRadius: 999, padding: 6, borderWidth: 3, borderColor: colors.ink }}>
                    <GameIcon game={g} size={60} />
                  </View>
                  <Text style={{ fontFamily: fonts.headingBold, fontSize: 18, color: colors.ink, marginTop: 8, textAlign: 'center' }}>{info.name}</Text>
                  {open ? (
                    <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink, opacity: 0.75, textAlign: 'center' }}>{info.blurb}</Text>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <LockBadge size={18} />
                      <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.ink }}>After more sounds</Text>
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      {children}
    </View>
  );
}
const pillText = { fontFamily: fonts.headingBold, fontSize: 18, color: colors.ink } as const;
