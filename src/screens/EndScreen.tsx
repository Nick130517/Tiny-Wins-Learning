import React, { useEffect } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { StarIcon, Zib } from '../components/art';
import { DressedAlien, FlameIcon, StickerArt } from '../components/extras';
import { MyShip, useShipProgress } from '../components/MyShip';
import { Body, Button, Card, H1, H2, Screen } from '../components/ui';
import { uk } from '../content/packs/uk';
import { STICKERS } from '../coach/rewards';
import { effect, play, stopAudio, zibKey } from '../audio/player';
import { colors, fonts } from '../theme';
import { GAME_INFO } from './PlanetScreen';
import type { SessionSummary } from './session/types';

export default function EndScreen({ summary }: { summary: SessionSummary }) {
  const { replace, back, go, meta } = useApp();
  const ship = useShipProgress();
  const rescued = summary.rescued.map((id) => uk.aliens.find((a) => a.id === id)!).filter(Boolean);
  const stickers = STICKERS.filter((s) => summary.newStickers.includes(s.id));
  const newPlanet = summary.newPlanet ? uk.planets.find((p) => p.id === summary.newPlanet) : null;
  const total = summary.stars + summary.missionBonus;

  useEffect(() => {
    (async () => {
      effect('whoosh');
      if (newPlanet) await play(zibKey('new_planet'));
      if (rescued.length) {
        await play(zibKey('praise_rescued'));
        for (const a of rescued) await play(`alien/${a.id}`);
      }
      if (summary.missionBonus) await play(zibKey('mission_done'));
      else await play(zibKey(summary.newSounds.length ? 'end_new_sound' : 'game_done'));
    })();
    return () => stopAudio();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen bg={colors.spaceDeep}>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 16, alignItems: 'center' }}>
        <Zib size={130} mood="cheer" line={colors.cream} dance={1} />
        <H1 colour={colors.cream} style={{ textAlign: 'center' }}>
          {summary.finished ? 'Mission complete!' : 'Great playing!'}
        </H1>

        <Card colour={colors.cream} style={{ alignSelf: 'stretch', marginRight: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
            {Array.from({ length: Math.min(Math.max(total, 1), 15) }).map((_, i) => (
              <StarIcon key={i} size={30} filled={total > 0} />
            ))}
          </View>
          <H2 style={{ textAlign: 'center', marginTop: 8 }}>
            {total} {total === 1 ? 'star' : 'stars'}
          </H2>
          {summary.missionBonus ? (
            <Body style={{ textAlign: 'center' }}>Including +{summary.missionBonus} for today's mission!</Body>
          ) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <FlameIcon size={24} lit={summary.streak > 0} />
            <Text style={{ fontFamily: fonts.heading, fontSize: 17, color: colors.ink }}>
              {summary.streak} day streak{meta.streak.best && meta.streak.best > summary.streak ? ` · best ${meta.streak.best}` : ''}
            </Text>
          </View>
          {summary.wordsRead.length ? (
            <Body style={{ textAlign: 'center', marginTop: 6 }}>
              You read: <Text style={{ fontFamily: fonts.readBold }}>{summary.wordsRead.join(', ')}</Text>
            </Body>
          ) : null}
          {summary.readAloud.length ? (
            <Body style={{ textAlign: 'center', marginTop: 6 }}>
              You read out loud: <Text style={{ fontFamily: fonts.readBold }}>{summary.readAloud.join(', ')}</Text>
            </Body>
          ) : null}
          {summary.newSounds.length ? (
            <Body style={{ textAlign: 'center', marginTop: 6 }}>
              New sound{summary.newSounds.length > 1 ? 's' : ''} found: <Text style={{ fontFamily: fonts.readBold, fontSize: 22 }}>{summary.newSounds.join('  ')}</Text>
            </Body>
          ) : null}
        </Card>

        {newPlanet ? (
          <Card colour={newPlanet.colour} style={{ alignSelf: 'stretch', marginRight: 6 }}>
            <H2 style={{ textAlign: 'center' }}>New planet unlocked: {newPlanet.name}!</H2>
            <Body style={{ textAlign: 'center' }}>{uk.zibLines.new_planet}</Body>
          </Card>
        ) : null}

        {rescued.length ? (
          <Card colour={colors.lilac} style={{ alignSelf: 'stretch', marginRight: 6 }}>
            <H2 style={{ textAlign: 'center' }}>You rescued {rescued.map((a) => a.name).join(' and ')}!</H2>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 8 }}>
              {rescued.map((a) => (
                <DressedAlien key={a.id} spec={a} size={100} outfit={meta.outfits[a.id]} />
              ))}
            </View>
          </Card>
        ) : null}

        {stickers.length ? (
          <Card colour={colors.white} style={{ alignSelf: 'stretch', marginRight: 6 }}>
            <H2 style={{ textAlign: 'center' }}>New sticker{stickers.length > 1 ? 's' : ''} for your ship!</H2>
            <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 12, marginTop: 8 }}>
              {stickers.map((s) => (
                <View key={s.id} style={{ alignItems: 'center', width: 96 }}>
                  <StickerArt shape={s.shape} colour={s.colour} size={60} />
                  <Text style={{ fontFamily: fonts.heading, fontSize: 14, color: colors.ink, textAlign: 'center' }}>{s.name}</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        <View style={{ alignItems: 'center' }}>
          <MyShip size={220} />
          <Text style={{ fontFamily: fonts.body, color: colors.cream, fontSize: 15 }}>
            Ship repairs: {ship.done} of {ship.total} sounds
          </Text>
        </View>

        <View style={{ gap: 12, alignSelf: 'stretch', marginTop: 4 }}>
          <Button label={`Play ${GAME_INFO[summary.game].name} again`} size="lg" onPress={() => replace({ name: 'session', planetId: summary.planetId, game: summary.game })} />
          <Button label="Pick another game" colour={colors.white} onPress={back} />
          <Button
            label="Spend my stars"
            colour={colors.lilac}
            onPress={() => {
              back();
              go({ name: 'crew' });
            }}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
