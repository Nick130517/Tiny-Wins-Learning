import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp, type Route } from '../app/AppContext';
import { BackArrow, Body, H1, IconButton, Screen, tapFeedback } from '../components/ui';
import { colors, fonts } from '../theme';

/** Grown-ups only: a sum that young children can't easily guess, typed on a keypad. */
export default function ParentGateScreen({ next }: { next: Route }) {
  const { back, replace } = useApp();
  const [a, b] = useMemo(() => [6 + Math.floor(Math.random() * 4), 3 + Math.floor(Math.random() * 6)], []);
  const [entry, setEntry] = useState('');
  const [wrong, setWrong] = useState(false);

  const press = (k: string) => {
    tapFeedback();
    setWrong(false);
    if (k === 'del') return setEntry((e) => e.slice(0, -1));
    const v = (entry + k).slice(0, 3);
    setEntry(v);
    if (v.length >= String(a * b).length) {
      if (Number(v) === a * b) replace(next);
      else {
        setWrong(true);
        setTimeout(() => setEntry(''), 400);
      }
    }
  };

  return (
    <Screen>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton label="Back" onPress={back}>
          <BackArrow />
        </IconButton>
      </View>
      <View style={{ flex: 1, alignItems: 'center', padding: 24, gap: 14 }}>
        <H1>Grown-ups only</H1>
        <Body style={{ textAlign: 'center' }}>To continue, type the answer:</Body>
        <Text style={{ fontFamily: fonts.headingBold, fontSize: 40, color: colors.ink }}>
          {a} × {b} = <Text style={{ color: wrong ? colors.coral : colors.sky }}>{entry || '?'}</Text>
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 270, gap: 12, justifyContent: 'center', marginTop: 10 }}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0'].map((k) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={k === 'del' ? 'Delete' : k}
              onPress={() => press(k)}
              style={({ pressed }) => ({
                width: 76,
                height: 64,
                borderRadius: 16,
                borderWidth: 3,
                borderColor: colors.ink,
                backgroundColor: pressed ? colors.star : colors.white,
                alignItems: 'center',
                justifyContent: 'center',
              })}
            >
              <Text style={{ fontFamily: fonts.headingBold, fontSize: k === 'del' ? 18 : 28, color: colors.ink }}>{k === 'del' ? 'Delete' : k}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Screen>
  );
}
