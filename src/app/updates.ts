// Over-the-air updates (EAS Update).
// The app checks for an update when it opens. If one arrives within a few seconds of opening,
// before a child has started playing, the app reloads straight into it; otherwise it is used
// the next time the app opens. Grown-ups can also check by hand from the grown-ups area.
import * as Updates from 'expo-updates';

const LAUNCHED_AT = Date.now();
const RELOAD_WINDOW_MS = 8000;

export const updatesEnabled = () => Updates.isEnabled && !__DEV__;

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
