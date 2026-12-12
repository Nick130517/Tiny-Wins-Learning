import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BackHandler } from 'react-native';
import { store } from '../data/store';
import { DEFAULT_SETTINGS, type Profile, type Settings } from '../data/types';
import {
  GAMES,
  gameAvailable,
  getRecord,
  planetComplete,
  rescuedAliens,
  type GameId,
  type MasteryRecord,
  type Records,
} from '../coach/coach';
import {
  MISSION_BONUS,
  dayKey,
  earnedStickers,
  emptyMeta,
  missionFor,
  starBalance,
  updateStreak,
  type ProfileMeta,
} from '../coach/rewards';
import { uk } from '../content/packs/uk';
import { setEffectsEnabled } from '../audio/player';
import type { SessionSummary } from '../screens/session/types';

export type Route =
  | { name: 'welcome' }
  | { name: 'hub' }
  | { name: 'map' }
  | { name: 'planet'; planetId: number }
  | { name: 'session'; planetId: number; game: GameId }
  | { name: 'end'; summary: SessionSummary }
  | { name: 'crew' }
  | { name: 'ship' }
  | { name: 'gate'; next: Route }
  | { name: 'parent' };

export const FREE_PROFILE_LIMIT = 1;
export const FAMILY_PROFILE_LIMIT = 4;

export interface GameResult {
  planetId: number;
  game: GameId;
  startedAt: number;
  endedAt: number;
  rounds: number;
  correct: number;
  stars: number;
  finished: boolean;
  records?: Records; // the freshest records from the game (state may lag by one answer)
  danced?: boolean; // a dance break happened in this game
}

export interface RewardOutcome {
  missionBonus: number;
  streak: number;
  newStickers: string[];
  newPlanet: number | null;
}

interface AppState {
  ready: boolean;
  profiles: Profile[];
  profile: Profile | null;
  settings: Settings;
  records: Records;
  meta: ProfileMeta;
  stars: number; // spendable balance
  route: Route;
  go: (r: Route) => void;
  replace: (r: Route) => void;
  back: () => void;
  home: () => void;
  selectProfile: (id: number) => Promise<void>;
  addProfile: (name: string, colour: string) => Promise<Profile>;
  renameProfile: (id: number, name: string) => Promise<void>;
  removeProfile: (id: number) => Promise<void>;
  saveRecords: (changed: MasteryRecord[], all: Records) => Promise<void>;
  resetProgress: (id: number) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  updateMeta: (fn: (m: ProfileMeta) => ProfileMeta) => Promise<void>;
  /** Spend stars; returns false if there aren't enough. */
  spend: (cost: number, fn: (m: ProfileMeta) => ProfileMeta) => Promise<boolean>;
  finishGame: (r: GameResult) => Promise<RewardOutcome>;
  planetOpen: (planetId: number) => boolean;
  todaysMission: () => GameId;
  profileLimit: number;
}

const Ctx = createContext<AppState | null>(null);

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [records, setRecords] = useState<Records>({});
  const [meta, setMeta] = useState<ProfileMeta>(emptyMeta());
  const [earned, setEarned] = useState(0);
  const [stack, setStack] = useState<Route[]>([{ name: 'welcome' }]);

  const loadChild = useCallback(async (id: number) => {
    const [recs, m, sessions] = await Promise.all([store.loadRecords(id), store.loadMeta(id), store.listSessions(id)]);
    setRecords(recs);
    setMeta(m);
    setEarned(sessions.reduce((a, s) => a + s.stars, 0));
  }, []);

  useEffect(() => {
    (async () => {
      await store.init();
      const [ps, s] = await Promise.all([store.listProfiles(), store.loadSettings()]);
      setProfiles(ps);
      setSettings(s);
      setEffectsEnabled(s.soundEffects);
      const last = ps.find((p) => p.id === s.profileId) ?? (ps.length === 1 ? ps[0] : null);
      if (last) {
        setProfileId(last.id);
        await loadChild(last.id);
      }
      setReady(true);
    })().catch((e) => {
      console.error('startup failed', e);
      setReady(true);
    });
  }, [loadChild]);

  const route = stack[stack.length - 1];
  const go = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const replace = useCallback((r: Route) => setStack((s) => [...s.slice(0, -1), r]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const home = useCallback(() => setStack([{ name: 'welcome' }, { name: 'hub' }]), []);

  // Android back button walks back through screens (never out of the app by accident).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        back();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, back]);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      store.saveSettings(next).catch(() => {});
      setEffectsEnabled(next.soundEffects);
      return next;
    });
  }, []);

  const selectProfile = useCallback(
    async (id: number) => {
      setProfileId(id);
      await loadChild(id);
      await updateSettings({ profileId: id });
    },
    [updateSettings, loadChild],
  );

  const addProfile = useCallback(async (name: string, colour: string) => {
    const p = await store.createProfile(name.trim(), colour);
    setProfiles(await store.listProfiles());
    return p;
  }, []);

  const renameProfile = useCallback(async (id: number, name: string) => {
    await store.renameProfile(id, name.trim());
    setProfiles(await store.listProfiles());
  }, []);

  const removeProfile = useCallback(
    async (id: number) => {
      await store.deleteProfile(id);
      setProfiles(await store.listProfiles());
      if (profileId === id) {
        setProfileId(null);
        setRecords({});
        setMeta(emptyMeta());
        setEarned(0);
        // The child who was playing is gone: going back from here leads to "Who's playing?".
        setStack([{ name: 'welcome' }, { name: 'parent' }]);
      }
    },
    [profileId],
  );

  const saveRecords = useCallback(
    async (changed: MasteryRecord[], all: Records) => {
      setRecords(all);
      if (profileId != null) await store.saveRecords(profileId, changed);
    },
    [profileId],
  );

  const resetProgress = useCallback(
    async (id: number) => {
      await store.resetProgress(id);
      if (id === profileId) {
        setRecords({});
        setMeta(emptyMeta());
        setEarned(0);
      }
    },
    [profileId],
  );

  const updateMeta = useCallback(
    async (fn: (m: ProfileMeta) => ProfileMeta) => {
      let next: ProfileMeta | null = null;
      setMeta((prev) => (next = fn(prev)));
      if (profileId != null && next) await store.saveMeta(profileId, next);
    },
    [profileId],
  );

  const stars = starBalance(earned, meta);

  const spend = useCallback(
    async (cost: number, fn: (m: ProfileMeta) => ProfileMeta) => {
      if (starBalance(earned, meta) < cost) return false;
      const next = fn({ ...meta, spent: meta.spent + cost });
      setMeta(next);
      if (profileId != null) await store.saveMeta(profileId, next);
      return true;
    },
    [earned, meta, profileId],
  );

  const planetOpen = useCallback(
    (planetId: number) => {
      const p = uk.planets.find((x) => x.id === planetId);
      if (!p || !p.available) return false;
      if (!p.free && !settings.familyPlan) return false;
      if (planetId === 1 || settings.skipPlanetOrder) return true;
      return planetComplete(uk, planetId - 1, records);
    },
    [records, settings.familyPlan, settings.skipPlanetOrder],
  );

  const todaysMission = useCallback((): GameId => {
    const highest = [...uk.planets].reverse().find((p) => planetOpen(p.id))?.id ?? 1;
    const playable = GAMES.filter((g) => gameAvailable(g, uk, highest, records));
    return missionFor(dayKey(), playable, profileId ?? 0);
  }, [planetOpen, records, profileId]);

  const finishGame = useCallback(
    async (r: GameResult): Promise<RewardOutcome> => {
      const today = dayKey();
      const recs = r.records ?? records;
      let m: ProfileMeta = { ...meta, gamesSinceDance: r.danced ? 0 : meta.gamesSinceDance + 1 };
      let missionBonus = 0;
      if (r.finished) {
        m = updateStreak(m, today);
        if (r.game === todaysMission() && m.missionDoneOn !== today) {
          missionBonus = MISSION_BONUS;
          m = { ...m, missionsDone: m.missionsDone + 1, missionDoneOn: today };
        }
      }
      // Stickers
      const planetsDone = uk.planets.filter((p) => planetComplete(uk, p.id, recs)).length;
      const wordsRead = uk.words.filter((w) => getRecord(recs, 'word', w.id).correct > 0).length;
      const all = earnedStickers(m, { rescued: rescuedAliens(uk, recs).length, wordsRead, planetsDone });
      const newStickers = all.filter((s) => !m.stickers.includes(s));
      if (newStickers.length) m = { ...m, stickers: [...m.stickers, ...newStickers] };
      // A new planet's door opening
      let newPlanet: number | null = null;
      const nextPlanet = uk.planets.find((p) => p.id === r.planetId + 1);
      if (nextPlanet && nextPlanet.available && nextPlanet.free && planetComplete(uk, r.planetId, recs) && !m.planetsSeen.includes(nextPlanet.id)) {
        newPlanet = nextPlanet.id;
        m = { ...m, planetsSeen: [...m.planetsSeen, nextPlanet.id] };
      }
      const total = r.stars + missionBonus;
      if (profileId != null) {
        if (r.rounds > 0) {
          await store.addSession({
            profileId,
            gameId: `zib-sound-ship:${r.game}`,
            planetId: r.planetId,
            startedAt: r.startedAt,
            endedAt: r.endedAt,
            rounds: r.rounds,
            correct: r.correct,
            stars: total,
          });
          setEarned((e) => e + total);
        }
        await store.saveMeta(profileId, m);
      }
      setMeta(m);
      return { missionBonus, streak: m.streak.count, newStickers, newPlanet };
    },
    [meta, records, profileId, todaysMission],
  );

  const profile = profiles.find((p) => p.id === profileId) ?? null;
  const profileLimit = settings.familyPlan ? FAMILY_PROFILE_LIMIT : FREE_PROFILE_LIMIT;

  const value = useMemo<AppState>(
    () => ({
      ready, profiles, profile, settings, records, meta, stars, route, go, replace, back, home,
      selectProfile, addProfile, renameProfile, removeProfile, saveRecords, resetProgress, updateSettings,
      updateMeta, spend, finishGame, planetOpen, todaysMission, profileLimit,
    }),
    [ready, profiles, profile, settings, records, meta, stars, route, go, replace, back, home, selectProfile, addProfile, renameProfile, removeProfile, saveRecords, resetProgress, updateSettings, updateMeta, spend, finishGame, planetOpen, todaysMission, profileLimit],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export { store };
