// Dance break: a freeze dance with the whole alien crew.
// Music plays, Zib calls out moves and the crew does them (wildly). When Zib shouts "Freeze!"
// the music stops and everyone holds still, then "Dance!" and off they go again.
// It's there to get children up and moving: after a run of tricky answers, and every third game.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Alien, native } from '../../components/art';
import { DressedAlien } from '../../components/extras';
import type { Alien as AlienSpec, ZibLineKey } from '../../content/types';
import { uk } from '../../content/packs/uk';
import { pauseMusic, startMusic, stopMusic } from '../../audio/music';
import { colors, fonts } from '../../theme';
import { NextButton } from './parts';
import type { RoundApi } from './rounds';

type Move = 'jump' | 'spin' | 'wiggle' | 'stomp' | 'arms' | 'freeze';
const MOVES: Exclude<Move, 'freeze'>[] = ['jump', 'spin', 'wiggle', 'stomp', 'arms'];
const LABEL: Record<Move, string> = { jump: 'JUMP!', spin: 'SPIN!', wiggle: 'WIGGLE!', stomp: 'STOMP!', arms: 'WAVE YOUR ARMS!', freeze: 'FREEZE!' };
const LINE: Record<Move, ZibLineKey> = {
  jump: 'dance_jump',
  spin: 'dance_spin',
  wiggle: 'dance_wiggle',
  stomp: 'dance_stomp',
  arms: 'dance_arms',
  freeze: 'dance_freeze',
};
const PERIOD: Record<Exclude<Move, 'freeze'>, number> = { jump: 520, spin: 900, wiggle: 300, stomp: 440, arms: 620 };
const MOVE_MS = 4200;
const FREEZE_MS = 2400;
const LIGHTS = [colors.coral, colors.star, colors.sky, colors.leaf, colors.lilac, colors.orange];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const shuffle = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

export function DanceBreakRound({ api }: { api: RoundApi }) {
  const [move, setMove] = useState<Move>('wiggle');
  const [caption, setCaption] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const pop = useRef(new Animated.Value(0)).current;
  const order = useMemo(() => shuffle(MOVES), []);

  // The crew: aliens they've rescued (in their outfits), or a few visitors if none yet.
  const crew = useMemo(() => {
    const mine = api.crew.slice(0, 6);
    return mine.length ? mine : [uk.aliens[0], uk.aliens[3], uk.aliens[6]];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shout = (text: string) => {
    setCaption(text);
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 150, useNativeDriver: native }).start();
  };

  useEffect(() => {
    let zibLoop: ReturnType<typeof setInterval> | null = null;
    const zibDances = (on: boolean) => {
      if (zibLoop) clearInterval(zibLoop);
      zibLoop = null;
      if (on) {
        api.zibDance();
        zibLoop = setInterval(api.zibDance, 1700);
      }
    };

    (async () => {
      startMusic(true);
      zibDances(true);
      setMove('wiggle');
      shout("LET'S DANCE!");
      await api.say('dance_come_on');
      await wait(1200);
      for (let i = 0; i < order.length; i++) {
        if (!api.alive()) return;
        const m = order[i];
        setMove(m);
        shout(LABEL[m]);
        await api.say(LINE[m]);
        await wait(MOVE_MS);
        if (!api.alive()) return;
        if (i === 1 || i === 3) {
          // Freeze! The music stops and so does everyone.
          pauseMusic();
          zibDances(false);
          setMove('freeze');
          shout(LABEL.freeze);
          await api.say('dance_freeze');
          await wait(FREEZE_MS);
          if (!api.alive()) return;
          startMusic();
          zibDances(true);
          setMove('wiggle');
          shout('DANCE!');
          await api.say('dance_again');
          await wait(1200);
        }
      }
      if (!api.alive()) return;
      stopMusic();
      zibDances(false);
      setMove('jump');
      shout('WELL DONE!');
      await api.say('dance_done');
      if (api.alive()) setReady(true);
    })();

    return () => {
      if (zibLoop) clearInterval(zibLoop);
      stopMusic();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const frozen = move === 'freeze';
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <DiscoLights on={!frozen} />
      <View style={{ height: 76, justifyContent: 'center', marginBottom: 46 /* room for jumping */ }}>
        {caption ? (
          <Animated.Text
            style={{
              fontFamily: fonts.headingBold,
              fontSize: caption.length > 10 ? 34 : 46,
              color: frozen ? colors.sky : colors.star,
              textAlign: 'center',
              transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
            }}
          >
            {caption}
          </Animated.Text>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-end', gap: 8, maxWidth: 340 }}>
        {crew.map((a, i) => (
          <Dancer key={a.id} spec={a} move={move} delay={(i * 137) % 420} outfit={api.outfits[a.id] ?? null} size={crew.length > 4 ? 76 : 92} />
        ))}
      </View>
      {ready ? <NextButton label="Back to the mission" onPress={api.done} /> : <View style={{ height: 62 }} />}
    </View>
  );
}

/** One alien doing the current move, slightly out of step with the others so it looks wild. */
function Dancer({ spec, move, delay, outfit, size }: { spec: AlienSpec; move: Move; delay: number; outfit: string | null; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    t.stopAnimation();
    if (move === 'freeze') return; // hold the pose exactly where the music stopped
    t.setValue(0);
    const period = PERIOD[move];
    const loop = Animated.loop(
      move === 'spin'
        ? Animated.timing(t, { toValue: 1, duration: period, easing: Easing.linear, useNativeDriver: native })
        : Animated.sequence([
            Animated.timing(t, { toValue: 1, duration: period / 2, easing: Easing.out(Easing.quad), useNativeDriver: native }),
            Animated.timing(t, { toValue: 0, duration: period / 2, easing: Easing.in(Easing.quad), useNativeDriver: native }),
          ]),
    );
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [move]); // eslint-disable-line react-hooks/exhaustive-deps

  const transform =
    move === 'jump'
      ? [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -55] }) }, { scaleY: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.82, 1.05, 1] }) }]
      : move === 'spin'
        ? [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }]
        : move === 'wiggle'
          ? [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '20deg'] }) }, { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] }) }]
          : move === 'stomp'
            ? [
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] }) },
                { scaleX: t.interpolate({ inputRange: [0, 1], outputRange: [1.12, 0.95] }) },
              ]
            : move === 'arms'
              ? [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '14deg'] }) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }]
              : [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] }) }];

  return (
    <Animated.View style={{ transform }}>
      {outfit ? <DressedAlien spec={spec} size={size} outfit={outfit} line={colors.cream} /> : <Alien spec={spec} size={size} line={colors.cream} />}
    </Animated.View>
  );
}

/** Coloured spotlights that flash with the beat (and go dark on "Freeze!"). */
function DiscoLights({ on }: { on: boolean }) {
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) {
      beat.stopAnimation();
      beat.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: 250, useNativeDriver: native }),
        Animated.timing(beat, { toValue: 0, duration: 250, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -40, left: -40, right: -40, bottom: -40 }}>
      {LIGHTS.map((c, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: `${8 + ((i * 37) % 84)}%`,
            top: `${10 + ((i * 53) % 70)}%`,
            width: 90,
            height: 90,
            borderRadius: 45,
            backgroundColor: c,
            opacity: beat.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [0.25, 0.05] : [0.05, 0.25] }),
          }}
        />
      ))}
    </View>
  );
}
