// "Read it aloud": Zib listens for one known word, using the phone's own speech recogniser.
// - Recognition is forced on-device (requiresOnDeviceRecognition), so speech never leaves the phone.
// - Nothing is recorded or saved; we only look for the target word in the text and throw the rest away.
// - It never marks a child down: the caller only ever adds an extra celebration when the word is heard.
// The native module is loaded lazily, so the app still runs in Expo Go and on the web (without listening).
import { Platform } from 'react-native';
import { heardWord } from './wordMatch';

type SpeechLib = typeof import('expo-speech-recognition');
type Sub = { remove: () => void };

let lib: SpeechLib | null | undefined;
const LANG = 'en-GB';
const ON_DEVICE_SERVICE = 'com.google.android.as';

function load(): SpeechLib | null {
  if (lib !== undefined) return lib;
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return (lib = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = require('expo-speech-recognition') as SpeechLib;
  } catch {
    lib = null; // Expo Go or a build without the module
  }
  return lib;
}

/** Can this phone listen at all? (false in Expo Go, on the web, or with no speech service) */
export function listeningSupported(): boolean {
  const m = load();
  if (!m) return false;
  try {
    return m.ExpoSpeechRecognitionModule.isRecognitionAvailable();
  } catch {
    return false;
  }
}

export async function micGranted(): Promise<boolean> {
  const m = load();
  if (!m) return false;
  try {
    return (await m.ExpoSpeechRecognitionModule.getMicrophonePermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export interface MicRequest {
  granted: boolean;
  canAskAgain: boolean;
}

/** Shows Android's microphone prompt. Only call this from a grown-up screen. */
export async function requestMic(): Promise<MicRequest> {
  const m = load();
  if (!m) return { granted: false, canAskAgain: false };
  try {
    const r = await m.ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync();
    return { granted: r.granted, canAskAgain: r.canAskAgain };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

export type ModelState = 'ready' | 'missing' | 'unknown';

/** Is the offline English speech pack installed? ('unknown' on Android 12 and older, where it can't be checked) */
export async function offlineModelState(): Promise<ModelState> {
  const m = load();
  if (!m) return 'unknown';
  if (Platform.OS === 'ios') return m.ExpoSpeechRecognitionModule.supportsOnDeviceRecognition() ? 'ready' : 'missing';
  try {
    const res = await m.ExpoSpeechRecognitionModule.getSupportedLocales({ androidRecognitionServicePackage: ON_DEVICE_SERVICE });
    const norm = (s: string) => s.toLowerCase().replace('_', '-');
    const installed = res.installedLocales.map(norm);
    if (installed.includes(norm(LANG))) return 'ready';
    return installed.some((l) => l.startsWith('en')) ? 'ready' : 'missing';
  } catch {
    return 'unknown';
  }
}

/** Asks Android to download the offline English pack (it shows its own dialog or downloads on Wi-Fi). */
export async function downloadOfflineModel(): Promise<'started' | 'failed'> {
  const m = load();
  if (!m || Platform.OS !== 'android') return 'failed';
  try {
    await m.ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: LANG });
    return 'started';
  } catch {
    return 'failed';
  }
}

export type HearResult = 'heard' | 'other' | 'silence' | 'unavailable';

export interface Listening {
  result: Promise<HearResult>;
  /** Stop early (e.g. the screen closed). */
  cancel: () => void;
}

/**
 * Listen for one word for up to `maxMs`. Calls onVolume (0..1) so the screen can show the alien's ears move,
 * and onSpeech when the child starts talking.
 */
export function listenForWord(
  word: string,
  opts: { maxMs?: number; onVolume?: (v: number) => void; onSpeech?: () => void } = {},
): Listening {
  const m = load();
  if (!m) return { result: Promise.resolve('unavailable'), cancel: () => {} };
  const mod = m.ExpoSpeechRecognitionModule;
  const subs: Sub[] = [];
  let settled = false;
  let spoke = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let resolveFn: (r: HearResult) => void = () => {};

  const finish = (r: HearResult, abort = true) => {
    if (settled) return;
    settled = true;
    if (timer) clearTimeout(timer);
    subs.forEach((s) => s.remove());
    if (abort) {
      try {
        mod.abort();
      } catch {
        // already stopped
      }
    }
    resolveFn(r);
  };

  const result = new Promise<HearResult>((resolve) => {
    resolveFn = resolve;
    try {
      subs.push(
        mod.addListener('result', (e) => {
          const transcripts = e.results.map((x) => x.transcript);
          if (heardWord(word, transcripts)) finish('heard');
          else if (e.isFinal) finish('other');
        }),
        mod.addListener('speechstart', () => {
          spoke = true;
          opts.onSpeech?.();
        }),
        mod.addListener('volumechange', (e) => {
          if (e.value > 0) spoke = true;
          opts.onVolume?.(Math.max(0, Math.min(1, e.value / 10)));
        }),
        mod.addListener('nomatch', () => finish(spoke ? 'other' : 'silence')),
        mod.addListener('error', (e) => {
          const code = String(e.error);
          if (code === 'no-speech' || code === 'speech-timeout') finish('silence', false);
          else if (code === 'aborted') finish(spoke ? 'other' : 'silence', false);
          else if (code === 'not-allowed' || code === 'language-not-supported' || code === 'service-not-allowed' || code === 'audio-capture')
            finish('unavailable', false);
          else finish(spoke ? 'other' : 'silence', false);
        }),
        mod.addListener('end', () => finish(spoke ? 'other' : 'silence', false)),
      );
      mod.start({
        lang: LANG,
        interimResults: true,
        maxAlternatives: 5,
        continuous: false,
        requiresOnDeviceRecognition: true, // speech never leaves the phone
        addsPunctuation: false,
        contextualStrings: [word],
        volumeChangeEventOptions: { enabled: true, intervalMillis: 120 },
        androidIntentOptions: {
          EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 900,
          EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 700,
          EXTRA_MASK_OFFENSIVE_WORDS: true,
        },
      });
      timer = setTimeout(() => {
        try {
          mod.stop(); // asks for a final result; 'end' or 'result' will settle it
        } catch {
          finish(spoke ? 'other' : 'silence');
        }
        setTimeout(() => finish(spoke ? 'other' : 'silence'), 1500);
      }, opts.maxMs ?? 5000);
    } catch {
      finish('unavailable', false);
    }
  });

  return { result, cancel: () => finish('silence') };
}
