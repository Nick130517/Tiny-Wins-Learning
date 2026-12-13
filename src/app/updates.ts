// Over-the-air updates (EAS Update).
// The app checks for an update when it opens. If one arrives within a few seconds of opening,
// before a child has started playing, the app reloads straight into it; otherwise it is used
// the next time the app opens. Grown-ups can also check by hand from the grown-ups area.
import { Platform } from 'react-native';
import * as Updates from 'expo-updates';
import { audioLog } from '../audio/player';

const LAUNCHED_AT = Date.now();
const RELOAD_WINDOW_MS = 8000;

export const updatesEnabled = () => Platform.OS !== 'web' && Updates.isEnabled && !__DEV__;

/** A short line saying which version of the app's code is running. */
export function runningLabel(): string {
  if (!updatesEnabled()) return 'Updates are off in this version (preview or development build).';
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return 'Running the version that came with this install.';
  const when = Updates.createdAt;
  const date = when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `Running the update from ${date} at ${time}.`;
}

/** Called once when the app opens. Never throws. */
export async function applyOnLaunch() {
  if (!updatesEnabled()) return;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    const fetched = await Updates.fetchUpdateAsync();
    if (fetched.isNew && Date.now() - LAUNCHED_AT < RELOAD_WINDOW_MS) await Updates.reloadAsync();
  } catch {
    // offline or the update server is unreachable: try again next time
  }
}

export type CheckResult = 'off' | 'none' | 'reloading' | 'failed';

/** "Check for updates" in the grown-ups area: fetches and restarts into a new update if there is one. */
export async function checkNow(): Promise<CheckResult> {
  if (!updatesEnabled()) return 'off';
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return 'none';
    await Updates.fetchUpdateAsync();
    setTimeout(() => {
      Updates.reloadAsync().catch(() => {});
    }, 300);
    return 'reloading';
  } catch {
    return 'failed';
  }
}

/** Technical details for the grown-ups area, to help track down update problems. */
export async function updateDetails(): Promise<string[]> {
  const lines = [
    `Updates switched on: ${updatesEnabled() ? 'yes' : 'no'}`,
    `Channel: ${Updates.channel ?? 'none'}`,
    `Runtime: ${(Updates.runtimeVersion ?? 'unknown').slice(0, 12)}`,
    `Running: ${Updates.isEmbeddedLaunch ? 'built-in code' : `update ${(Updates.updateId ?? '').slice(0, 8)}`}`,
  ];
  if (Updates.isEmergencyLaunch) lines.push(`Fell back to built-in code: ${Updates.emergencyLaunchReason ?? 'unknown reason'}`);
  const sound = audioLog().slice(-10);
  const hhmm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  lines.push(sound.length ? 'Sound since the app opened:' : 'Sound: no problems since the app opened.');
  for (const e of sound) lines.push(`  ${hhmm(e.at)} ${e.msg}`);
  if (!updatesEnabled()) return lines;
  try {
    const log = await Updates.readLogEntriesAsync(48 * 60 * 60 * 1000);
    const problems = log.filter((e) => e.level === 'warn' || e.level === 'error' || e.level === 'fatal').slice(-6);
    for (const e of problems) {
      const t = new Date(e.timestamp).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      lines.push(`${t} ${e.level}: ${e.message.slice(0, 160)}`);
    }
    if (!problems.length) lines.push('No update problems logged in the last 2 days.');
  } catch {
    lines.push("Couldn't read the update log.");
  }
  return lines;
}
