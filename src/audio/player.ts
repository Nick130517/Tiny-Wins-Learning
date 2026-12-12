// Plays one voice clip at a time. Starting a new clip stops the one before, so taps never pile up.
//
// Reliability rules (these fix the "mouth moving, no sound, nothing tappable" freeze):
// - Players are kept and reused (a small cache), so clips are already loaded when needed.
// - A clip that hasn't loaded within ~1.5 s, or hasn't started ~1 s after play(), is skipped:
//   play() always resolves quickly, so a game never waits on silent audio.
// - After the microphone has been used, call reclaimAudio() so playback gets the speaker back.
// - Few players at once: every loaded player holds one of the phone's limited audio decoders.
//   With too many alive, new ones fail to load at random (silence, then a delay). Keep it small.
// - 'mixWithOthers' means no Android "audio focus" requests: with focus on, the system could
//   refuse or delay playback, or pause every player when something else made a sound.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { audioManifest } from '../content/audioManifest';

const MAX_CACHED = 6;
const cache = new Map<string, AudioPlayer>(); // insertion order = least recently used first
let current: { key: string; player: AudioPlayer } | null = null;
let token = 0;
let effectsOn = true;

const AUDIO_MODE = {
  playsInSilentMode: true,
  shouldPlayInBackground: false,
  interruptionMode: 'mixWithOthers',
  shouldRouteThroughEarpiece: false, // always the loudspeaker, even straight after the microphone
} as const;

// A short in-memory log of audio trouble, shown under "Show details" in the grown-ups area.
const log: { at: number; msg: string }[] = [];
function note(msg: string) {
  log.push({ at: Date.now(), msg });
  if (log.length > 12) log.shift();
}
export function audioLog() {
  return log.slice();
}

let failStreak = 0;

export async function initAudio() {
  try {
    await setAudioModeAsync(AUDIO_MODE);
  } catch {
    // web and older devices may not support every option
  }
}

/**
 * Throw away every loaded player and set the audio mode again. Players are rebuilt on next use.
 * Used after the microphone, and automatically when clips stop playing.
 */
export async function resetAudio(reason: string) {
  stopAudio();
  await rebuild(reason);
}

async function rebuild(reason: string) {
  for (const p of cache.values()) release(p);
  cache.clear();
  for (const p of sfx.values()) release(p);
  sfx.clear();
  current = null;
  failStreak = 0;
  note(`audio reset: ${reason}`);
  await initAudio();
}

/** Take the speaker back after speech recognition has had the microphone. */
export async function reclaimAudio() {
  await wait(300); // let the recogniser finish letting go
  await resetAudio('after listening');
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
    p = createAudioPlayer(src, { updateInterval: 100 });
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
  for (const k of keys.slice(0, 3)) getPlayer(k);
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

type Attempt = 'played' | 'failed' | 'interrupted';

/** One go at playing a clip on a given player. */
async function attempt(key: string, p: AudioPlayer, my: number): Promise<Attempt> {
  current = { key, player: p };

  // 1. Make sure it's loaded (give up after 1.5 s).
  const loadStart = Date.now();
  while (!p.isLoaded && Date.now() - loadStart < 1500) {
    await wait(40);
    if (token !== my) return 'interrupted';
  }
  if (!p.isLoaded) return 'failed';

  // 2. Start from the beginning.
  try {
    await p.seekTo(0);
  } catch {
    // ignore
  }
  if (token !== my) return 'interrupted';
  try {
    p.play();
  } catch {
    return 'failed';
  }

  // 3. Wait for the end, with a hard limit from the clip's own length.
  const durationMs = (p.duration > 0 ? p.duration * 1000 : 4000) + 400;
  const started = Date.now();
  let sawPlaying = false;
  return new Promise<Attempt>((resolve) => {
    let done = false;
    const finish = (result: Attempt) => {
      if (done) return;
      done = true;
      sub.remove();
      clearInterval(iv);
      resolve(result);
    };
    const sub = p.addListener('playbackStatusUpdate', (st) => {
      if (st.playing) sawPlaying = true;
      if (st.didJustFinish) finish('played');
    });
    const iv = setInterval(() => {
      if (token !== my) return finish('interrupted');
      if (p.playing) sawPlaying = true;
      const elapsed = Date.now() - started;
      // Never started (a stale player, audio focus lost, device quirk): don't make the child wait.
      if (!sawPlaying && elapsed > 900 && (p.currentTime ?? 0) === 0) return finish('failed');
      if (elapsed > durationMs) finish('played');
    }, 100);
  });
}

/**
 * Play a clip by manifest key ('words/sat', 'zib/welcome'). Always resolves, even if the clip fails.
 * If a clip doesn't start, its player is thrown away and the clip is tried once more on a fresh one.
 */
export async function play(key: string): Promise<boolean> {
  stopAudio();
  const my = token;
  const p = getPlayer(key);
  if (!p) {
    if (__DEV__) console.warn(`[audio] missing clip: ${key}`);
    await wait(250);
    return false;
  }
  let result = await attempt(key, p, my);
  if (result === 'failed' && token === my) {
    cache.delete(key);
    release(p);
    const fresh = getPlayer(key);
    if (fresh) result = await attempt(key, fresh, my);
  }
  if (result === 'failed' && token === my) {
    failStreak += 1;
    note(`clip didn't play: ${key}`);
    if (failStreak >= 2) {
      // Sound has stopped working: start the whole audio system afresh and try this clip once more.
      await rebuild('clips stopped playing'); // keeps this play's turn, unlike resetAudio
      if (token === my) {
        const again = getPlayer(key);
        if (again) result = await attempt(key, again, my);
        if (result === 'failed') note(`still silent after reset: ${key}`);
      }
    }
  } else if (result === 'played') {
    failStreak = 0;
  }
  if (token === my) current = null;
  return result === 'played';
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
export type Effect = 'correct' | 'gentle' | 'star' | 'whoosh' | 'tap' | 'munch' | 'sparkle' | 'count' | 'go';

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
