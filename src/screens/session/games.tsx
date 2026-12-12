// The new mini-games: Meteor catch, Bubble pop, Build-a-word and Earth or alien.
// Each is one "round" for the coach: it gets a target from the coach and reports one answer back.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { native, PlanetArt } from '../../components/art';
import { MeteorArt, Ufo } from '../../components/extras';
import { tapFeedback } from '../../components/ui';
import { uk } from '../../content/packs/uk';
import type { Round } from '../../coach/coach';
import { effect, play, preload } from '../../audio/player';
import { colors, fonts } from '../../theme';
import { ListenButton, Tile, type TileState } from './parts';
import type { RoundApi } from './rounds';

// Native fires onPressIn the moment a finger lands; the web version waits 50 ms unless told not to.
const INSTANT = (Platform.OS === 'web' ? { delayPressIn: 0 } : {}) as object;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const soundOf = (id: string) => uk.sounds.find((s) => s.id === id)!;
const wordOf = (id: string) => uk.words.find((w) => w.id === id)!;

/**
 * How a "catch the sound" game starts and keeps going:
 * the target sound plays twice, a 3-2-1-Go countdown runs, then play starts ("live").
 * While playing, the sound is repeated every few seconds so nobody forgets it.
 */
function useSoundStart(audio: string, api: RoundApi) {
  const [live, setLive] = useState(false);
  const [count, setCount] = useState<string | null>(null);
  const lastSound = useRef(0);
  const over = useRef(false);
  const pop = useRef(new Animated.Value(0)).current;

  const show = (label: string, sfx: 'count' | 'go') => {
    setCount(label);
    effect(sfx);
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver: native }).start();
  };

  /** Runs the start-up. Resolves when play begins (or straight away if the round has gone). */
  const begin = async () => {
    await wait(300); // let the last clip let go of the speaker
    if (!api.alive()) return;
    await play(audio);
    if (!api.alive()) return;
    await wait(450);
    await play(audio);
    for (const n of ['3', '2', '1']) {
      if (!api.alive()) return;
      show(n, 'count');
      await wait(700);
    }
    if (!api.alive()) return;
    show('Go!', 'go');
    lastSound.current = Date.now();
    setLive(true);
    await wait(550);
    setCount(null);
  };

  /** Call whenever the game plays the target sound itself (a correct tap), so the reminder waits. */
  const heard = () => {
    lastSound.current = Date.now();
  };

  useEffect(() => {
    if (!live) return;
    const iv = setInterval(() => {
      if (over.current || !api.alive()) return;
      if (Date.now() - lastSound.current > 5000) {
        lastSound.current = Date.now();
        play(audio);
      }
    }, 500);
    return () => clearInterval(iv);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  const overlay =
    count != null ? (
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          style={{
            width: 150,
            height: 150,
            borderRadius: 75,
            backgroundColor: count === 'Go!' ? colors.leaf : colors.star,
            borderWidth: 4,
            borderColor: colors.ink,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
          }}
        >
          <Text style={{ fontFamily: fonts.headingBold, fontSize: count === 'Go!' ? 54 : 76, color: colors.ink }}>{count}</Text>
        </Animated.View>
      </View>
    ) : null;

  return {
    live,
    begin,
    heard,
    overlay,
    stop: () => {
      over.current = true;
    },
  };
}

function useArea() {
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!area || Math.abs(area.w - width) > 2 || Math.abs(area.h - height) > 2) setArea({ w: width, h: height });
  };
  return { area, onLayout };
}

/** Little row of dots showing how many targets have been caught. */
function Catches({ total, got }: { total: number; got: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: colors.cream, backgroundColor: i < got ? colors.star : 'transparent' }}
        />
      ))}
    </View>
  );
}

// ------------------------------------------------------------------------------------------------
// Meteor catch: letters fall from the sky; tap the ones with the sound Zib says.
//
// Taps are caught by the play area itself, which works out which meteor is under the finger
// from where each one should be by now. Buttons that move (native-driver animations) don't
// reliably receive taps on Android, so the meteors themselves don't take touches at all.

const METEOR = 76;
const START_Y = -130;
const TOUCH_SLOP = 22;

type DropState = 'falling' | 'hit' | 'bonk' | 'landed';

function Meteor({
  letter,
  x,
  fallTo,
  duration,
  state,
  onLanded,
}: {
  letter: string;
  x: number;
  fallTo: number;
  duration: number;
  state: DropState;
  onLanded: () => void;
}) {
  const y = useRef(new Animated.Value(START_Y)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    anim.current = Animated.timing(y, { toValue: fallTo, duration, easing: Easing.linear, useNativeDriver: native });
    anim.current.start(({ finished }) => finished && onLanded());
    return () => anim.current?.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state === 'hit' || state === 'bonk') {
      anim.current?.stop();
      if (state === 'bonk') {
        Animated.sequence([
          ...[10, -10, 7, -7, 0].map((v) => Animated.timing(wobble, { toValue: v, duration: 50, useNativeDriver: native })),
          Animated.timing(pop, { toValue: 1, duration: 260, useNativeDriver: native }),
        ]).start();
      } else Animated.timing(pop, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    }
  }, [state, pop, wobble]);

  if (state === 'landed') return null;
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [1, state === 'hit' ? 1.7 : 0.6] });
  const opacity = pop.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLabel={`Meteor ${letter}`}
      style={{ position: 'absolute', left: x, top: 0, opacity, transform: [{ translateY: y }, { translateX: wobble }, { scale }] }}
    >
      <MeteorArt letter={letter} size={METEOR} colour={state === 'hit' ? colors.star : colors.orange} />
    </Animated.View>
  );
}

export function MeteorRound({ round, api }: { round: Extract<Round, { type: 'meteor' }>; api: RoundApi }) {
  const { area, onLayout } = useArea();
  const target = soundOf(round.target);
  const hits = round.drops.filter((d) => d === round.target).length;
  const [spawned, setSpawned] = useState(0);
  const [states, setStates] = useState<DropState[]>(() => round.drops.map(() => 'falling'));
  const [caught, setCaught] = useState(0);
  const wrong = useRef(0);
  const firstHitMs = useRef<number | null>(null);
  const started = useRef(Date.now());
  const finished = useRef(false);
  const lanes = useMemo(() => {
    const out: number[] = [];
    let last = -1;
    for (let i = 0; i < round.drops.length; i++) {
      let lane = Math.floor(Math.random() * 4);
      if (lane === last) lane = (lane + 1 + Math.floor(Math.random() * 3)) % 4;
      out.push(lane);
      last = lane;
    }
    return out;
  }, [round.drops]);
  const fallMs = api.easy ? 6200 : 5200;
  const spawnAt = useRef<number[]>([]);
  const start = useSoundStart(target.audio, api);
  const areaRef = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const measureArea = () =>
    areaRef.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number, pageY: number) => {
      if (pageX != null && pageY != null) origin.current = { x: pageX, y: pageY };
    });

  useEffect(() => {
    preload([target.audio, ...round.drops.map((d) => soundOf(d).audio)]);
    let cancelled = false;
    (async () => {
      await start.begin();
      started.current = Date.now();
      for (let i = 0; i < round.drops.length; i++) {
        if (cancelled || !api.alive() || finished.current) return;
        spawnAt.current[i] = Date.now();
        setSpawned(i + 1);
        await wait(1150);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const end = async (allCaught: boolean, caughtNow: number) => {
    if (finished.current) return;
    finished.current = true;
    start.stop();
    if (allCaught) setStates((s) => s.map((x) => (x === 'falling' ? 'bonk' : x)));
    // One slip is fine: a child who catches (nearly) all of them has got it.
    const ok = wrong.current <= 1 && caughtNow >= Math.max(1, hits - 1);
    await api.answer(ok, firstHitMs.current ?? 6000);
    if (api.alive()) api.done();
  };

  // Ends when every meteor has been caught, bonked or has landed.
  useEffect(() => {
    if (finished.current) return;
    if (states.every((s) => s !== 'falling')) end(caught >= hits, caught);
  }, [states]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (i: number) => {
    if (states[i] !== 'falling' || finished.current) return;
    tapFeedback();
    if (round.drops[i] === round.target) {
      effect('star');
      play(target.audio); // hear the sound you caught
      start.heard();
      if (firstHitMs.current == null) firstHitMs.current = Date.now() - started.current;
      const got = caught + 1;
      setCaught(got);
      setStates((s) => s.map((x, j) => (j === i ? 'hit' : x)));
      if (got >= hits) end(true, got);
    } else {
      wrong.current += 1;
      effect('gentle');
      setStates((s) => s.map((x, j) => (j === i ? 'bonk' : x)));
      play(target.audio); // listen again for the right sound
    }
  };

  const laneX = (i: number, w: number) => (w / 4) * lanes[i] + (w / 4 - METEOR) / 2;

  /** Which falling meteor is under this point (play-area coordinates)? Nearest wins. */
  const meteorAt = (px: number, py: number): number | null => {
    if (!area) return null;
    const now = Date.now();
    let best: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < spawnAt.current.length; i++) {
      if (states[i] !== 'falling' || spawnAt.current[i] == null) continue;
      const t = Math.min(1, (now - spawnAt.current[i]) / fallMs);
      const top = START_Y + (area.h - 40 - START_Y) * t;
      const left = laneX(i, area.w);
      const inside =
        px >= left - TOUCH_SLOP && px <= left + METEOR + TOUCH_SLOP && py >= top - TOUCH_SLOP && py <= top + METEOR * 1.25 + TOUCH_SLOP;
      if (!inside) continue;
      const d = Math.hypot(px - (left + METEOR / 2), py - (top + METEOR * 0.6));
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  };

  const onTouch = (e: { nativeEvent: { pageX: number; pageY: number } }) => {
    const i = meteorAt(e.nativeEvent.pageX - origin.current.x, e.nativeEvent.pageY - origin.current.y);
    if (i != null) tap(i);
  };

  return (
    <View style={{ flex: 1, alignSelf: 'stretch', minHeight: 380 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 }}>
        <ListenButton onPress={() => play(target.audio)} />
        <Catches total={hits} got={caught} />
      </View>
      <View
        ref={areaRef}
        onLayout={(e) => {
          onLayout(e);
          measureArea();
        }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          measureArea(); // cheap, and keeps the origin right if the layout shifted
          onTouch(e);
        }}
        style={{ flex: 1, marginTop: 6, overflow: 'hidden' }}
      >
        {area &&
          round.drops.slice(0, spawned).map((d, i) => (
            <Meteor
              key={i}
              letter={soundOf(d).grapheme}
              x={laneX(i, area.w)}
              fallTo={area.h - 40}
              duration={fallMs}
              state={states[i]}
              onLanded={() => setStates((s) => s.map((x, j) => (j === i && x === 'falling' ? 'landed' : x)))}
            />
          ))}
        {/* the ground */}
        <View pointerEvents="none" style={{ position: 'absolute', left: -20, right: -20, bottom: -30, height: 60, borderRadius: 999, backgroundColor: colors.inkSoft, opacity: 0.6 }} />
        {start.overlay}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------------------------------------
// Bubble pop: pop every bubble with the sound Zib says.

function Bubble({ letter, size, state, onTap, delay }: { letter: string; size: number; state: 'idle' | 'popped' | 'wrong'; onTap: () => void; delay: number }) {
  const float = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1600 + delay, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(float, { toValue: 0, duration: 1600 + delay, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float, delay]);
  useEffect(() => {
    if (state === 'popped') Animated.timing(pop, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    if (state === 'wrong')
      Animated.sequence([8, -8, 6, -6, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: native }))).start();
  }, [state, pop, shake]);
  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const scale = pop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.3, 0] });
  const opacity = pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View style={{ width: size, height: size, opacity, transform: [{ translateY }, { translateX: shake }, { scale }] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Bubble ${letter}`} onPressIn={onTap} {...INSTANT} style={{ flex: 1 }}>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
          <Circle cx={50} cy={50} r={46} fill="rgba(205,235,255,0.35)" stroke={colors.cream} strokeWidth={4} />
          <Path d="M24 38 Q30 24 44 22" stroke={colors.white} strokeWidth={7} fill="none" strokeLinecap="round" />
          <Circle cx={72} cy={72} r={5} fill={colors.white} opacity={0.7} />
        </Svg>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.readBold, fontSize: size * 0.42, color: colors.cream, marginTop: -size * 0.05 }}>{letter}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function BubblesRound({ round, api }: { round: Extract<Round, { type: 'bubbles' }>; api: RoundApi }) {
  const target = soundOf(round.target);
  const hits = round.bubbles.filter((b) => b === round.target).length;
  const [states, setStates] = useState<('idle' | 'popped' | 'wrong')[]>(() => round.bubbles.map(() => 'idle'));
  const popped = states.filter((s, i) => s === 'popped' && round.bubbles[i] === round.target).length;
  const wrong = useRef(0);
  const started = useRef(Date.now());
  const firstMs = useRef<number | null>(null);
  const finished = useRef(false);
  const size = round.bubbles.length > 6 ? 92 : 104;

  const statesRef = useRef(states);
  statesRef.current = states;
  const start = useSoundStart(target.audio, api);

  useEffect(() => {
    preload([target.audio]);
    start.begin().then(() => {
      started.current = Date.now();
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = async (i: number) => {
    const states = statesRef.current;
    // Bubbles only wake up at "Go!"
    if (!start.live || finished.current || states[i] === 'popped') return;
    tapFeedback();
    if (round.bubbles[i] === round.target) {
      effect('sparkle');
      play(target.audio); // hear the sound you popped
      start.heard();
      if (firstMs.current == null) firstMs.current = Date.now() - started.current;
      const next = states.map((s, j) => (j === i ? 'popped' : s)) as typeof states;
      statesRef.current = next;
      setStates(next);
      const got = next.filter((s, j) => s === 'popped' && round.bubbles[j] === round.target).length;
      if (got >= hits) {
        finished.current = true;
        start.stop();
        await wait(350);
        await api.answer(wrong.current <= 1, firstMs.current ?? 5000);
        if (api.alive()) api.done();
      }
    } else {
      wrong.current += 1;
      effect('gentle');
      setStates((s) => s.map((x, j) => (j === i ? 'wrong' : x)));
      setTimeout(() => setStates((s) => s.map((x, j) => (j === i && x === 'wrong' ? 'idle' : x))), 450);
      play(target.audio);
      start.heard();
    }
  };

  return (
    <View style={{ alignItems: 'center', gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <ListenButton onPress={() => play(target.audio)} />
        <Catches total={hits} got={popped} />
      </View>
      <View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, maxWidth: size * 3 + 30, opacity: start.live ? 1 : 0.45 }}>
          {round.bubbles.map((b, i) => (
            <View key={i} style={{ marginTop: (i % 3) * 8 }}>
              <Bubble letter={soundOf(b).grapheme} size={size} state={states[i]} onTap={() => tap(i)} delay={(i * 230) % 900} />
            </View>
          ))}
        </View>
        {start.overlay}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------------------------------------
// Build-a-word: hear a word, tap the letters in order to fill the ship's windows.

export function BuildRound({ round, api }: { round: Extract<Round, { type: 'build' }>; api: RoundApi }) {
  const word = wordOf(round.word);
  const [filled, setFilled] = useState(0);
  const [used, setUsed] = useState<boolean[]>(() => round.tiles.map(() => false));
  const [tileState, setTileState] = useState<Record<number, TileState>>({});
  const [glow, setGlow] = useState(false);
  const mistakes = useRef(0);
  const started = useRef(Date.now());
  const finished = useRef(false);

  useEffect(() => {
    preload([word.audio, ...word.sounds.map((s) => soundOf(s).audio)]);
    play(word.audio).then(() => {
      started.current = Date.now();
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = async (i: number) => {
    if (finished.current || used[i]) return;
    const need = word.sounds[filled];
    if (round.tiles[i] === need) {
      setUsed((u) => u.map((x, j) => (j === i ? true : x)));
      const n = filled + 1;
      setFilled(n);
      effect('tap');
      play(soundOf(need).audio);
      if (n === word.sounds.length) {
        finished.current = true;
        await wait(500);
        setGlow(true);
        effect('sparkle');
        await play(word.audio);
        await api.answer(mistakes.current <= 1, Date.now() - started.current);
        if (api.alive()) api.done();
      }
    } else {
      mistakes.current += 1;
      effect('gentle');
      setTileState({ [i]: 'wrong' });
      setTimeout(() => setTileState({}), 500);
      play(soundOf(need).audio); // which sound comes next?
    }
  };

  return (
    <View style={{ alignItems: 'center', gap: 22 }}>
      <ListenButton big onPress={() => play(word.audio)} />
      {/* the ship's windows */}
      <View style={{ flexDirection: 'row', gap: 10, backgroundColor: colors.lilac, borderWidth: 3, borderColor: colors.cream, borderRadius: 30, padding: 12 }}>
        {word.sounds.map((s, i) => (
          <View
            key={i}
            style={{
              minWidth: 62,
              height: 74,
              paddingHorizontal: 6,
              borderRadius: 18,
              borderWidth: 3,
              borderStyle: i < filled ? 'solid' : 'dashed',
              borderColor: colors.ink,
              backgroundColor: glow ? colors.star : i < filled ? colors.white : '#CDEBFF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontFamily: fonts.read, fontSize: 44, color: colors.ink }}>{i < filled ? soundOf(s).grapheme : ''}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, maxWidth: 340 }}>
        {round.tiles.map((t, i) =>
          used[i] ? (
            <View key={i} style={{ width: 64, height: 76 }} />
          ) : (
            <Tile key={i} text={soundOf(t).grapheme} size="small" state={tileState[i] ?? 'idle'} onPress={() => tap(i)} />
          ),
        )}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------------------------------------
// Earth or alien? Read the word, then tap the right bin.

export function SortRound({ round, api }: { round: Extract<Round, { type: 'sort' }>; api: RoundApi }) {
  const text = round.real ? wordOf(round.item).text : uk.alienWords.find((a) => a.id === round.item)!.text;
  const audio = round.real ? wordOf(round.item).audio : uk.alienWords.find((a) => a.id === round.item)!.audio;
  const [picked, setPicked] = useState<'earth' | 'alien' | null>(null);
  const fly = useRef(new Animated.Value(0)).current;
  const started = useRef(Date.now());
  const correctBin = round.real ? 'earth' : 'alien';

  useEffect(() => {
    preload([audio]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async (bin: 'earth' | 'alien') => {
    if (picked) return;
    tapFeedback();
    setPicked(bin);
    const ok = bin === correctBin;
    Animated.timing(fly, { toValue: 1, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: native }).start();
    effect(ok ? 'whoosh' : 'gentle');
    await api.answer(ok, Date.now() - started.current);
    if (!api.alive()) return;
    await play(audio); // hear how it's read either way
    await wait(300);
    api.done();
  };

  const dx = picked === 'earth' ? -90 : 90;
  return (
    <View style={{ alignItems: 'center', gap: 28 }}>
      <Animated.View
        style={{
          transform: [
            { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
            { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, 170] }) },
            { scale: fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }) },
          ],
        }}
      >
        <Tile text={text} size="word" state={picked ? (picked === correctBin ? 'right' : 'reveal') : 'idle'} style={{ minWidth: 200 }} />
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 20 }}>
        {(['earth', 'alien'] as const).map((bin) => {
          const highlight = picked && bin === correctBin;
          return (
            <Pressable
              key={bin}
              accessibilityRole="button"
              accessibilityLabel={bin === 'earth' ? 'Earth word' : 'Alien word'}
              onPress={() => choose(bin)}
              disabled={!!picked}
              style={({ pressed }) => ({
                width: 150,
                height: 170,
                borderRadius: 26,
                borderWidth: 4,
                borderColor: highlight ? colors.star : colors.cream,
                backgroundColor: bin === 'earth' ? 'rgba(144,219,104,0.18)' : 'rgba(178,126,231,0.22)',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}
            >
              {bin === 'earth' ? <PlanetArt size={96} colour={colors.leaf} line={colors.cream} /> : <Ufo size={110} />}
              <Text style={{ fontFamily: fonts.headingBold, fontSize: 19, color: colors.cream }}>{bin === 'earth' ? 'Earth word' : 'Alien word'}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
