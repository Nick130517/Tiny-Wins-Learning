// One-time grown-up step that explains "Zib listens" and asks for the microphone.
// Shown during first setup (a grown-up is holding the phone) and reused in the Grown-ups area.
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Zib } from '../components/art';
import { Body, Button, Card, H1, H2, Screen } from '../components/ui';
import { downloadOfflineModel, offlineModelState, requestMic } from '../audio/listen';
import { colors } from '../theme';

type Step = 'intro' | 'denied' | 'model' | 'downloading' | 'done';

/** Runs the permission and offline-speech-pack steps. Returns whether listening is ready to use. */
export function useReadAloudSetup(onFinished: (enabled: boolean) => void) {
  const [step, setStep] = useState<Step>('intro');
  const turnOn = async () => {
    const mic = await requestMic();
    if (!mic.granted) {
      setStep('denied');
      return;
    }
    const model = await offlineModelState();
    if (model === 'missing') setStep('model');
    else {
      setStep('done');
      onFinished(true);
    }
  };
  const download = async () => {
    setStep('downloading');
    await downloadOfflineModel();
    setStep('done');
    onFinished(true);
  };
  return { step, setStep, turnOn, download };
}

export function ReadAloudExplainer() {
  return (
    <>
      <Body>
        When your child sounds out a word, Zib asks them to say it to their alien. With listening on, Zib listens for that one word and throws an extra celebration when it hears it.
      </Body>
      <View style={{ gap: 6, marginTop: 10 }}>
        <Body style={{ fontSize: 15 }}>• Speech is checked on this phone only. Nothing is recorded, saved or sent anywhere.</Body>
        <Body style={{ fontSize: 15 }}>• It never marks your child down. If Zib doesn't catch the word, the alien still cheers.</Body>
        <Body style={{ fontSize: 15 }}>• You can turn it off any time in Grown-ups.</Body>
      </View>
    </>
  );
}

/** Full-screen version used once, straight after adding the first child. */
export default function ReadAloudSetupScreen({ onFinished }: { onFinished: (enabled: boolean) => void }) {
  const { step, turnOn, download } = useReadAloudSetup(onFinished);
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18, alignItems: 'stretch' }}>
        <View style={{ alignItems: 'center' }}>
          <Zib size={130} mood="happy" />
        </View>
        <H1 style={{ textAlign: 'center' }}>Reading out loud</H1>
        <Card style={{ marginRight: 6 }}>
          <H2>For grown-ups</H2>
          <View style={{ marginTop: 8 }}>
            {step === 'denied' ? (
              <Body>No problem. Zib will use a tap button instead. To turn listening on later, allow the microphone for Tiny Wins Learning in your phone's Settings, then switch it on in Grown-ups.</Body>
            ) : step === 'model' || step === 'downloading' ? (
              <Body>
                To listen without sending anything online, this phone needs Google's offline English speech pack. It's a one-off download from Google, best on Wi-Fi.
              </Body>
            ) : (
              <ReadAloudExplainer />
            )}
          </View>
        </Card>
        {step === 'intro' ? (
          <>
            <Button label="Turn on listening" size="lg" onPress={turnOn} />
            <Button label="Not now" colour={colors.white} onPress={() => onFinished(false)} />
          </>
        ) : step === 'model' ? (
          <>
            <Button label="Download speech pack" size="lg" onPress={download} />
            <Button label="Skip for now" colour={colors.white} onPress={() => onFinished(true)} />
          </>
        ) : step === 'downloading' ? (
          <Body style={{ textAlign: 'center' }}>Starting the download…</Body>
        ) : step === 'denied' ? (
          <Button label="Continue" size="lg" onPress={() => onFinished(false)} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
