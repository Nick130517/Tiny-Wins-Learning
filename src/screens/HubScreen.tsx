import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { LockBadge, StarIcon, Zib } from '../components/art';
import { FlameIcon } from '../components/extras';
import { Body, Button, Card, H1, H2, Screen } from '../components/ui';
import { colors, fonts } from '../theme';

/** The Tiny Wins Learning hub: one card per game. Zib's Sound Ship is the first. */
export default function HubScreen() {
  const { profile, go, back, stars, meta } = useApp();

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontFamily: fonts.body, fontSize: 16, color: colors.inkSoft }}>Hello,</Text>
            <H1 style={{ marginTop: -4 }}>{profile?.name ?? 'friend'}</H1>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderWidth: 3, borderColor: colors.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
            <FlameIcon size={24} lit={meta.streak.count > 0} />
            <Text style={{ fontFamily: fonts.headingBold, fontSize: 20, color: colors.ink }}>{meta.streak.count}</Text>
            <StarIcon size={26} />
            <Text style={{ fontFamily: fonts.headingBold, fontSize: 20, color: colors.ink }}>{stars}</Text>
          </View>
        </View>

        <Card colour={colors.space} style={{ marginRight: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Zib size={120} mood="happy" line={colors.cream} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.star }}>Reading and phonics</Text>
              <H2 colour={colors.cream} style={{ fontSize: 26, lineHeight: 30 }}>Zib's Sound Ship</H2>
              <Body colour={colors.cream} style={{ fontSize: 15, marginTop: 4 }}>
                Six games, two planets and a crew of aliens to rescue.
              </Body>
            </View>
          </View>
          <Button label="Play" size="lg" onPress={() => go({ name: 'map' })} style={{ marginTop: 14 }} />
        </Card>

        <Card colour={colors.creamDeep} style={{ marginRight: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <LockBadge size={34} />
            <View style={{ flex: 1 }}>
              <H2>More games on the way</H2>
              <Body style={{ fontSize: 15 }}>New games will appear here as they're ready.</Body>
            </View>
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'center', marginTop: 4, flexWrap: 'wrap' }}>
          <Button label="Switch child" size="sm" colour={colors.white} onPress={back} />
          <Button label="Grown-ups" size="sm" colour={colors.creamDeep} onPress={() => go({ name: 'gate', next: { name: 'parent' } })} />
        </View>
      </ScrollView>
    </Screen>
  );
}
