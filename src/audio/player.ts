// Plays one voice clip at a time. Starting a new clip stops the one before, so taps never pile up.
//
// Reliability rules (these fix the "mouth moving, no sound, nothing tappable" freeze):
// - Players are kept and reused (a small cache), so clips are already loaded when needed.
// - A clip that hasn't loaded within ~1.5 s, or hasn't started ~1 s after play(), is skipped:
//   play() always resolves quickly, so a game never waits on silent audio.
// - After the microphone has been used, call reclaimAudio() so playback gets the speaker back.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { audioManifest } from '../content/audioManifest';

const MAX_CACHED = 28;
const cache = new Map<string, AudioPlayer>(); // insertion order = least recently used first
let current: { key: string; player: AudioPlayer } | null = null;
let token = 0;
let effectsOn = true;

const AUDIO_MODE = { playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'duckOthers' } as const;

export async function initAudio() {
  try {
    await setAudioModeAsync(AUDIO_MODE);
  } catch {
    // web and older devices may not support every option
  }
}

/** Take the speaker back after speech recognition has had the microphone. */
export async function reclaimAudio() {
  await initAudio();
}

export function setEffectsEnabled(on: boolean) {
  effectsOn = on;
}

export function hasClip(key: string) {
  return key in audioManifest;
}

function release(p: AudioPlayer) {
  try {
    p.pause();
    p.remove();
  } catch {
    // already released
  }
}

function getPlayer(key: string): AudioPlayer | null {
  const src = audioManifest[key];
  if (src === undefined) return null;
  let p = cache.get(key);
  if (p) {
    cache.delete(key); // move to most-recent
    cache.set(key, p);
    return p;
  }
  try {
    p = createAudioPlayer(src);
  } catch {
    return null;
  }
  cache.set(key, p);
  // Evict the oldest players we aren't using.
  for (const [k, old] of cache) {
    if (cache.size <= MAX_CACHED) break;
    if (current?.key === k) continue;
    cache.delete(k);
    release(old);
  }
  return p;
}

/** Warm up clips a round is about to use, so they play instantly. */
export function preload(keys: string[]) {
  for (const k of keys.slice(0, 12)) getPlayer(k);
}

export function stopAudio() {
  token++;
  if (current) {
    try {
      current.player.pause();
    } catch {
      // ignore
    }
  }
  current = null;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Play a clip by manifest key ('words/sat', 'zib/welcome'). Always resolves, even if the clip fails. */
export async function play(key: string): Promise<void> {
  stopAudio();
  const my = token;
  const p = getPlayer(key);
  if (!p) {
    if (__DEV__) console.warn(`[audio] missing clip: ${key}`);
    await wait(250);
    return;
  }
  current = { key, player: p };

  // 1. Make sure it's loaded (give up after 1.5 s).
  const loadStart = Date.now();
  while (!p.isLoaded && Date.now() - loadStart < 1500) {
    await wait(40);
    if (token !== my) return;
  }
  if (!p.isLoaded) return;

  // 2. Start from the beginning.
  try {
    await p.seekTo(0);
  } catch {
    // ignore
  }
  if (token !== my) return;
  try {
    p.play();
  } catch {
    return;
  }

  // 3. Wait for the end, with a hard limit from the clip's own length.
  const durationMs = (p.duration > 0 ? p.duration * 1000 : 4000) + 400;
  const started = Date.now();
  let sawPlaying = false;
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      sub.remove();
      clearInterval(iv);
      resolve();
    };
    const sub = p.addListener('playbackStatusUpdate', (s) => {
      if (s.playing) sawPlaying = true;
      if (s.didJustFinish) finish();
    });
    const iv = setInterval(() => {
      if (token !== my) return finish();
      if (p.playing) sawPlaying = true;
      const elapsed = Date.now() - started;
      // Never started (audio focus lost, device quirk): don't make the child wait.
      if (!sawPlaying && elapsed > 1000 && (p.currentTime ?? 0) === 0) return finish();
      if (elapsed > durationMs) finish();
    }, 100);
  });
  if (token === my) current = null;
}

/** Play several clips with a short gap, e.g. the sounds of a word one by one. */
export async function playSequence(keys: string[], gapMs = 250, onEach?: (index: number) => void) {
  preload(keys);
  for (let i = 0; i < keys.length; i++) {
    const before = token;
    onEach?.(i);
    await play(keys[i]);
    if (token !== before + 1) return; // interrupted by another play
    if (gapMs) await wait(gapMs);
  }
}

// Sound effects have their own small set of players, so they never interrupt Zib.
const sfx = new Map<string, AudioPlayer>();
export type Effect = 'correct' | 'gentle' | 'star' | 'whoosh' | 'tap' | 'munch' | 'sparkle';

export function effect(name: Effect) {
  if (!effectsOn) return;
  const src = audioManifest[`sfx/${name}`];
  if (src === undefined) return;
  try {
    let p = sfx.get(name);
    if (!p) {
      p = createAudioPlayer(src);
      p.volume = 0.6;
      sfx.set(name, p);
    }
    const player = p;
    if (!player.isLoaded) {
      // first use: play as soon as it's ready (or skip if it takes too long)
      const t0 = Date.now();
      const iv = setInterval(() => {
        if (player.isLoaded) {
          clearInterval(iv);
          player.play();
        } else if (Date.now() - t0 > 800) clearInterval(iv);
      }, 40);
      return;
    }
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // ignore
  }
}

export const zibKey = (line: string) => `zib/${line}`;
