// Background music for the dance break: one looping player, started and stopped on cue.
// Kept separate from Zib's voice player so starting a line never stops the beat.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { audioManifest } from '../content/audioManifest';

let player: AudioPlayer | null = null;

function get(): AudioPlayer | null {
  if (player) return player;
  const src = audioManifest['music/disco'];
  if (src === undefined) return null;
  try {
    player = createAudioPlayer(src);
    player.loop = true;
    player.volume = 0.55;
  } catch {
    player = null;
  }
  return player;
}

/** Start (or resume) the beat. Resolves once it has loaded, or after a short wait if it can't. */
export async function startMusic(fromStart = false) {
  const p = get();
  if (!p) return;
  const t0 = Date.now();
  while (!p.isLoaded && Date.now() - t0 < 1500) await new Promise((r) => setTimeout(r, 40));
  try {
    if (fromStart) await p.seekTo(0);
    p.play();
  } catch {
    // ignore
  }
}

/** Pause the beat (freeze!). */
export function pauseMusic() {
  try {
    player?.pause();
  } catch {
    // ignore
  }
}

/** Stop the beat and rewind it. The player is kept for the next dance (making players is costly). */
export function stopMusic() {
  if (!player) return;
  try {
    player.pause();
    player.seekTo(0).catch(() => {});
  } catch {
    // ignore
  }
}
