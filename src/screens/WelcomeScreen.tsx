import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useApp } from '../app/AppContext';
import { Alien } from '../components/art';
import { Body, Button, Card, H1, H2, Screen, tapFeedback } from '../components/ui';
import { uk } from '../content/packs/uk';
import { alienPalette, colors, fonts } from '../theme';
import { listeningSupported } from '../audio/listen';
import ReadAloudSetupScreen from './ReadAloudSetup';

/** First screen: "Who's playing?" (and the first-time setup when there are no children yet). */
export default function WelcomeScreen() {
  const { profiles, selectProfile, go, addProfile, profileLimit, settings, updateSettings } = useApp();
  const [adding, setAdding] = useState(profiles.length === 0);
  const [micStep, setMicStep] = useState(false);

  // One-time "reading out loud" step for grown-ups, straight after adding a child.
  if (micStep) {
    return (
      <ReadAloudSetupScreen
        onFinished={async (enabled) => {
          await updateSettings({ readAloud: enabled, readAloudSetupDone: true });
          setMicStep(false);
          go({ name: 'hub' });
        }}
      />
    );
  }

  if (adding) {
    return (
      <AddChild
        first={profiles.length === 0}
        onCancel={profiles.length ? () => setAdding(false) : undefined}
        onDone={async (name, colour) => {
          const p = await addProfile(name, colour);
          await selectProfile(p.id);
          setAdding(false);
          if (!settings.readAloudSetupDone && listeningSupported()) setMicStep(true);
          else go({ name: 'hub' });
        }}
      />
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 22, flexGrow: 1 }}>
        <Brand />
        <H1 style={{ textAlign: 'center', marginTop: 8 }}>Who's playing?</H1>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, justifyContent: 'center' }}>
          {profiles.map((p, i) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`Play as ${p.name}`}
              onPress={async () => {
                tapFeedback();
                await selectProfile(p.id);
                go({ name: 'hub' });
              }}
              style={({ pressed }) => ({ alignItems: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}
            >
              <View style={{ backgroundColor: p.colour, borderRadius: 999, borderWidth: 3, borderColor: colors.ink, padding: 6 }}>
                <Alien spec={{ ...uk.aliens[i % uk.aliens.length], colour: p.colour === colors.leaf ? colors.sky : colors.leaf }} size={96} />
              </View>
              <Text style={{ fontFamily: fonts.headingBold, fontSize: 22, color: colors.ink, marginTop: 8 }}>{p.name}</Text>
            </Pressable>
          ))}
        </View>
        {profiles.length < profileLimit ? (
          <Button label="+ Add a child" colour={colors.white} size="sm" onPress={() => setAdding(true)} style={{ alignSelf: 'center' }} />
        ) : null}
        <View style={{ flex: 1 }} />
        <Button
          label="Grown-ups"
          size="sm"
          colour={colors.creamDeep}
          onPress={() => go({ name: 'gate', next: { name: 'parent' } })}
          style={{ alignSelf: 'center' }}
        />
      </ScrollView>
    </Screen>
  );
}

function Brand() {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontFamily: fonts.headingBold, fontSize: 18, color: colors.coral, letterSpacing: 1 }}>TINY WINS</Text>
      <Text style={{ fontFamily: fonts.headingBold, fontSize: 18, color: colors.sky, letterSpacing: 1, marginTop: -4 }}>LEARNING</Text>
    </View>
  );
}

function AddChild({ first, onDone, onCancel }: { first: boolean; onDone: (name: string, colour: string) => void; onCancel?: () => void }) {
  const [name, setName] = useState('');
  const [colour, setColour] = useState(alienPalette[0]);
  const ok = name.trim().length > 0;
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }} keyboardShouldPersistTaps="handled">
        <Brand />
        <H1 style={{ textAlign: 'center' }}>{first ? 'Welcome!' : 'Add a child'}</H1>
        {first ? (
          <Body style={{ textAlign: 'center' }}>
            Learning games that celebrate every tiny win. A grown-up sets this up once, then hands over the phone.
          </Body>
        ) : null}
        <Card>
          <H2>Child's first name</H2>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="First name"
            placeholderTextColor={colors.inkSoft}
            maxLength={16}
            autoCapitalize="words"
            autoCorrect={false}
            style={{
              marginTop: 10,
              borderWidth: 3,
              borderColor: colors.ink,
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 12,
              fontFamily: fonts.body,
              fontSize: 22,
              color: colors.ink,
              backgroundColor: colors.cream,
            }}
          />
          <Body style={{ marginTop: 6, fontSize: 14, color: colors.inkSoft }}>Only used on this phone. A nickname is fine.</Body>
          <H2 style={{ marginTop: 16 }}>Pick a colour</H2>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
            {alienPalette.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Colour ${c}`}
                onPress={() => setColour(c)}
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 23,
                  backgroundColor: c,
                  borderWidth: colour === c ? 5 : 3,
                  borderColor: colors.ink,
                }}
              />
            ))}
          </View>
        </Card>
        <Button label="Let's go!" size="lg" disabled={!ok} onPress={() => ok && onDone(name, colour)} />
        {onCancel ? <Button label="Back" size="sm" colour={colors.white} onPress={onCancel} style={{ alignSelf: 'center' }} /> : null}
      </ScrollView>
    </Screen>
  );
}
