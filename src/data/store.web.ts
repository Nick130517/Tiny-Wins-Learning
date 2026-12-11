// Web version of the store (browser preview only): same interface, kept in localStorage.
// The Android app uses store.ts (SQLite). Metro picks this file automatically on web.
import type { MasteryRecord, Records } from '../coach/coach';
import { DEFAULT_SETTINGS, type Profile, type SessionLog, type Settings, type Store } from './types';
import { normaliseMeta, type ProfileMeta } from '../coach/rewards';

interface Db {
  nextId: number;
  profiles: Profile[];
  mastery: Record<number, Records>;
  sessions: SessionLog[];
  settings: Settings;
  meta?: Record<number, ProfileMeta>;
}

const KEY = 'tinywins.db';
let mem: Db | null = null;

function load(): Db {
  if (mem) return mem;
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) mem = JSON.parse(raw) as Db;
  } catch {
    // storage blocked: fall back to memory only
  }
  mem = mem ?? { nextId: 1, profiles: [], mastery: {}, sessions: [], settings: { ...DEFAULT_SETTINGS } };
  return mem;
}

function save() {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(mem));
  } catch {
    // ignore
  }
}

export const store: Store = {
  async init() {
    load();
  },
  async listProfiles() {
    return load().profiles.slice();
  },
  async createProfile(name, colour) {
    const db = load();
    const p: Profile = { id: db.nextId++, name, colour, createdAt: Date.now() };
    db.profiles.push(p);
    save();
    return p;
  },
  async renameProfile(id, name) {
    const p = load().profiles.find((x) => x.id === id);
    if (p) p.name = name;
    save();
  },
  async deleteProfile(id) {
    const db = load();
    db.profiles = db.profiles.filter((p) => p.id !== id);
    delete db.mastery[id];
    if (db.meta) delete db.meta[id];
    db.sessions = db.sessions.filter((s) => s.profileId !== id);
    save();
  },
  async loadRecords(profileId) {
    return { ...(load().mastery[profileId] ?? {}) };
  },
  async saveRecords(profileId, records: MasteryRecord[]) {
    const db = load();
    const m = (db.mastery[profileId] = db.mastery[profileId] ?? {});
    for (const r of records) m[r.key] = r;
    save();
  },
  async resetProgress(profileId) {
    const db = load();
    delete db.mastery[profileId];
    if (db.meta) delete db.meta[profileId];
    db.sessions = db.sessions.filter((s) => s.profileId !== profileId);
    save();
  },
  async loadMeta(profileId) {
    return normaliseMeta(load().meta?.[profileId] ?? null);
  },
  async saveMeta(profileId, meta) {
    const db = load();
    db.meta = db.meta ?? {};
    db.meta[profileId] = meta;
    save();
  },
  async addSession(log) {
    load().sessions.push(log);
    save();
  },
  async listSessions(profileId) {
    return load()
      .sessions.filter((s) => s.profileId === profileId)
      .sort((a, b) => b.startedAt - a.startedAt);
  },
  async loadSettings() {
    return { ...DEFAULT_SETTINGS, ...load().settings };
  },
  async saveSettings(s) {
    load().settings = { ...s };
    save();
  },
};
