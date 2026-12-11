import type { MasteryRecord, Records } from '../coach/coach';
import type { ProfileMeta } from '../coach/rewards';

export interface Profile {
  id: number;
  name: string;
  colour: string;
  createdAt: number;
}

export interface SessionLog {
  profileId: number;
  gameId: string; // 'zib-sound-ship'
  planetId: number;
  startedAt: number;
  endedAt: number;
  rounds: number;
  correct: number;
  stars: number;
}

export interface Settings {
  sessionLength: number; // scored rounds per session
  sayItMoments: boolean; // "Say it to your alien!" pauses
  soundEffects: boolean;
  familyPlan: boolean; // paid plan; a testing switch until Google Play billing is added
  readAloud: boolean; // Zib listens (on the phone only) when the child reads a blended word aloud
  readAloudSetupDone: boolean; // the grown-up has seen the one-time microphone explanation
  skipPlanetOrder: boolean; // testing: open Planet 2 without finishing Planet 1
  profileId: number | null; // last child who played
}

export const DEFAULT_SETTINGS: Settings = {
  sessionLength: 8,
  sayItMoments: true,
  soundEffects: true,
  familyPlan: false,
  readAloud: true,
  readAloudSetupDone: false,
  skipPlanetOrder: false,
  profileId: null,
};

export interface Store {
  init(): Promise<void>;
  listProfiles(): Promise<Profile[]>;
  createProfile(name: string, colour: string): Promise<Profile>;
  renameProfile(id: number, name: string): Promise<void>;
  deleteProfile(id: number): Promise<void>;
  loadRecords(profileId: number): Promise<Records>;
  saveRecords(profileId: number, records: MasteryRecord[]): Promise<void>;
  resetProgress(profileId: number): Promise<void>;
  addSession(log: SessionLog): Promise<void>;
  listSessions(profileId: number): Promise<SessionLog[]>;
  loadMeta(profileId: number): Promise<ProfileMeta>;
  saveMeta(profileId: number, meta: ProfileMeta): Promise<void>;
  loadSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
}
