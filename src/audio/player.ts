// Plays one voice clip at a time. Starting a new clip stops the one before, so taps never pile up.
//
// Reliability rules (these fix the "mouth moving, no sound" freezes):
// - ONE long-lived player for Zib's voice and ONE for sound effects. Each clip is swapped into
//   the same player (replace) instead of creating and destroying a player per clip. Every new
//   Android player builds its own decoder and media session; churning through hundreds of them
//   is what eventually left the phone unable to start any more (silence that a reset couldn't fix).
// - play() always resolves quickly: a clip that isn't ready within ~1.5 s, or hasn't started
//   ~1 s after play(), is skipped, so a game never waits on silent audio.
// - If clips keep failing, the two players are thrown away and rebuilt once (the watchdog).
// - 'mixWithOthers': no Android "audio focus" requests, which the system could refuse or delay.
// - Everything unusual is written to a short log, shown in the grown-ups area under "Show details".
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { audioManifest } from '../content/audioManifest';

const AUDIO_MODE = {
  playsInSilentMode: true,
  shouldPlayInBackground: false,
  interruptionMode: 'mixWithOthers',
  shouldRouteThroughEarpiece: false, // always the loudspeaker, even straight after the microphone
} as const;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---- log -------------------------------------------------------------------------------------

const log: { at: number; msg: string }[] = [];
/** Add a line to the sound log (also used by the listening code). */
export function noteAudio(msg: string) {
  log.push({ at: Date.now(), msg });
  if (log.length > 16) log.shift();
}
export function audioLog() {
  return log.slice();
}

// ---- setup -----------------------------------------------------------------------------------

let voice: AudioPlayer | null = null;
let fx: AudioPlayer | null = null;
let token = 0;
let effectsOn = true;
let failStreak = 0;
let builtVoice = 0; // how many voice players this app session has made (should stay at 1 or 2)

export async function initAudio() {
  try {
    await setAudioModeAsync(AUDIO_MODE);
  } catch {
    // web and older devices may not support every option
  }
}

/** Take the speaker back after speech recognition has had the microphone. */
export async function reclaimAudio() {
  await wait(300); // let the recogniser finish letting go
  await initAudio();
}

function release(p: AudioPlayer | null) {
  if (!p) return;
  try {
    p.pause();
    p.remove();
  } catch {
    // already released
  }
}

/** Throw both players away; they're rebuilt on next use. */
async function rebuild(reason: string) {
  release(voice);
  release(fx);
  voice = null;
  fx = null;
  failStreak = 0;
  noteAudio(`audio rebuilt: ${reason}`);
  await initAudio();
}

/** Stop everything and rebuild (for a grown-up's "fix sound" button, or tests). */
export async function resetAudio(reason: string) {
  stopAudio();
  await rebuild(reason);
}

export function setEffectsEnabled(on: boolean) {
  effectsOn = on;
}

export function hasClip(key: string) {
  return key in audioManifest;
}

/** Kept for callers from the many-player days: with one reused player there's nothing to warm up. */
export function preload(_keys: string[]) {}

export function stopAudio() {
  token++;
  try {
    voice?.pause();
  } catch {
    // ignore
  }
}

// ---- voice -----------------------------------------------------------------------------------

type Attempt = { result: 'played' | 'failed' | 'interrupted'; why?: string };

/** Put a clip in the voice player and play it to the end (or until something else starts). */
async function attempt(key: string, src: number | string, my: number): Promise<Attempt> {
  try {
    if (!voice) {
      voice = createAudioPlayer(src, { updateInterval: 100 });
      builtVoice += 1;
      if (builtVoice > 1) noteAudio(`voice player made (#${builtVoice})`);
    } else {
      voice.replace(src);
    }
  } catch (e) {
    return { result: 'failed', why: `couldn't load (${String(e).slice(0, 60)})` };
  }
  const p = voice;

  // 1. Ready? The swap happens on Android's main thread, so give it a moment before looking.
  await wait(60);
  const loadStart = Date.now();
  while (!p.isLoaded && Date.now() - loadStart < 1500) {
    await wait(40);
    if (token !== my) return { result: 'interrupted' };
  }
  if (token !== my) return { result: 'interrupted' };
  if (!p.isLoaded) return { result: 'failed', why: 'not ready after 1.5 s' };

  // 2. Play from the start (a fresh clip starts at 0; a repeat of the same clip needs the seek).
  try {
    if ((p.currentTime ?? 0) > 0.05) await p.seekTo(0);
  } catch {
    // ignore
  }
  if (token !== my) return { result: 'interrupted' };
  try {
    p.play();
  } catch {
    return { result: 'failed', why: 'play() refused' };
  }

  // 3. Wait for the end, with a hard limit from the clip's own length.
  const durationMs = (p.duration > 0 ? p.duration * 1000 : 4000) + 400;
  const started = Date.now();
  let sawPlaying = false;
  return new Promise<Attempt>((resolve) => {
    let done = false;
    const finish = (a: Attempt) => {
      if (done) return;
      done = true;
      sub.remove();
      clearInterval(iv);
      resolve(a);
    };
    const sub = p.addListener('playbackStatusUpdate', (st) => {
      if (st.playing) sawPlaying = true;
      if (sawPlaying && st.didJustFinish) finish({ result: 'played' });
    });
    const iv = setInterval(() => {
      if (token !== my) return finish({ result: 'interrupted' });
      if (p.playing) sawPlaying = true;
      const elapsed = Date.now() - started;
      if (!sawPlaying && elapsed > 900 && (p.currentTime ?? 0) === 0) return finish({ result: 'failed', why: "loaded but didn't start" });
      if (elapsed > durationMs) finish({ result: sawPlaying ? 'played' : 'failed', why: 'never reported playing' });
    }, 100);
  });
}

/**
 * Play a clip by manifest key ('words/sat', 'zib/welcome'). Always resolves, even if the clip fails.
 * A failed clip is tried once more; two failures in a row rebuild the players and try again.
 */
export async function play(key: string): Promise<boolean> {
  stopAudio();
  const my = token;
  const src = audioManifest[key];
  if (src === undefined) {
    if (__DEV__) console.warn(`[audio] missing clip: ${key}`);
    await wait(250);
    return false;
  }
  let a = await attempt(key, src, my);
  if (a.result === 'failed' && token === my) {
    noteAudio(`${key}: ${a.why}, trying again`);
    a = await attempt(key, src, my);
  }
  if (a.result === 'failed' && token === my) {
    failStreak += 1;
    noteAudio(`${key}: ${a.why}`);
    if (failStreak >= 2) {
      await rebuild('clips stopped playing');
      if (token === my) {
        a = await attempt(key, src, my);
        noteAudio(a.result === 'played' ? `${key}: played after rebuild` : `${key}: still silent after rebuild (${a.why})`);
      }
    }
  }
  if (a.result === 'played') failStreak = 0;
  return a.result === 'played';
}

/** Play several clips with a short gap; stops early if something else starts playing. */
export async function playSequence(keys: string[], gapMs = 250, onEach?: (index: number) => void) {
  for (let i = 0; i < keys.length; i++) {
    const before = token;
    onEach?.(i);
    await play(keys[i]);
    if (token !== before + 1) return; // interrupted by another play
    if (gapMs) await wait(gapMs);
  }
}

// ---- sound effects ---------------------------------------------------------------------------

// Effects have their own single player, so they never interrupt Zib (a new effect replaces the last).
export type Effect = 'correct' | 'gentle' | 'star' | 'whoosh' | 'tap' | 'munch' | 'sparkle' | 'count' | 'go';

export function effect(name: Effect) {
  if (!effectsOn) return;
  const src = audioManifest[`sfx/${name}`];
  if (src === undefined) return;
  try {
    if (!fx) {
      fx = createAudioPlayer(src);
      fx.volume = 0.6;
    } else {
      fx.replace(src);
    }
    fx.play(); // queued after the swap on Android's main thread; starts as soon as it's ready
  } catch (e) {
    noteAudio(`effect ${name} failed: ${String(e).slice(0, 60)}`);
  }
}

export const zibKey = (line: string) => `zib/${line}`;
