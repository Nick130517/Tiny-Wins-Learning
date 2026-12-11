// On-device storage with expo-sqlite. Nothing about a child ever leaves the phone.
import * as SQLite from 'expo-sqlite';
import type { MasteryRecord, Records } from '../coach/coach';
import { DEFAULT_SETTINGS, type Profile, type SessionLog, type Settings, type Store } from './types';
import { normaliseMeta } from '../coach/rewards';

let db: SQLite.SQLiteDatabase | null = null;

async function getDb() {
  if (!db) db = await SQLite.openDatabaseAsync('tinywins.db');
  return db;
}

const SCHEMA_VERSION = 1;

export const store: Store = {
  async init() {
    const d = await getDb();
    await d.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        colour TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS mastery (
        profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        item_key TEXT NOT NULL,
        kind TEXT NOT NULL,
        item_id TEXT NOT NULL,
        score REAL NOT NULL,
        seen INTEGER NOT NULL,
        correct INTEGER NOT NULL,
        streak INTEGER NOT NULL,
        last_seen INTEGER NOT NULL,
        best REAL NOT NULL DEFAULT 0,
        PRIMARY KEY (profile_id, item_key)
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        game_id TEXT NOT NULL,
        planet_id INTEGER NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER NOT NULL,
        rounds INTEGER NOT NULL,
        correct INTEGER NOT NULL,
        stars INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS profile_meta (
        profile_id INTEGER PRIMARY KEY NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        json TEXT NOT NULL
      );
    `);
    await d.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', 'schema', String(SCHEMA_VERSION));
  },

  async listProfiles() {
    const d = await getDb();
    const rows = await d.getAllAsync<{ id: number; name: string; colour: string; created_at: number }>(
      'SELECT id, name, colour, created_at FROM profiles ORDER BY created_at',
    );
    return rows.map((r) => ({ id: r.id, name: r.name, colour: r.colour, createdAt: r.created_at }));
  },

  async createProfile(name, colour) {
    const d = await getDb();
    const createdAt = Date.now();
    const res = await d.runAsync('INSERT INTO profiles (name, colour, created_at) VALUES (?, ?, ?)', name, colour, createdAt);
    return { id: Number(res.lastInsertRowId), name, colour, createdAt } satisfies Profile;
  },

  async renameProfile(id, name) {
    const d = await getDb();
    await d.runAsync('UPDATE profiles SET name = ? WHERE id = ?', name, id);
  },

  async deleteProfile(id) {
    const d = await getDb();
    await d.runAsync('DELETE FROM mastery WHERE profile_id = ?', id);
    await d.runAsync('DELETE FROM sessions WHERE profile_id = ?', id);
    await d.runAsync('DELETE FROM profile_meta WHERE profile_id = ?', id);
    await d.runAsync('DELETE FROM profiles WHERE id = ?', id);
  },

  async loadRecords(profileId) {
    const d = await getDb();
    const rows = await d.getAllAsync<{
      item_key: string; kind: MasteryRecord['kind']; item_id: string; score: number; seen: number; correct: number; streak: number; last_seen: number; best: number;
    }>('SELECT item_key, kind, item_id, score, seen, correct, streak, last_seen, best FROM mastery WHERE profile_id = ?', profileId);
    const out: Records = {};
    for (const r of rows) {
      out[r.item_key] = { key: r.item_key, kind: r.kind, id: r.item_id, score: r.score, seen: r.seen, correct: r.correct, streak: r.streak, lastSeen: r.last_seen, best: r.best };
    }
    return out;
  },

  async saveRecords(profileId, records) {
    if (!records.length) return;
    const d = await getDb();
    await d.withTransactionAsync(async () => {
      for (const r of records) {
        await d.runAsync(
          `INSERT OR REPLACE INTO mastery (profile_id, item_key, kind, item_id, score, seen, correct, streak, last_seen, best)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          profileId, r.key, r.kind, r.id, r.score, r.seen, r.correct, r.streak, r.lastSeen, r.best ?? r.score,
        );
      }
    });
  },

  async resetProgress(profileId) {
    const d = await getDb();
    await d.runAsync('DELETE FROM mastery WHERE profile_id = ?', profileId);
    await d.runAsync('DELETE FROM sessions WHERE profile_id = ?', profileId);
    await d.runAsync('DELETE FROM profile_meta WHERE profile_id = ?', profileId);
  },

  async loadMeta(profileId) {
    const d = await getDb();
    const row = await d.getFirstAsync<{ json: string }>('SELECT json FROM profile_meta WHERE profile_id = ?', profileId);
    try {
      return normaliseMeta(row ? JSON.parse(row.json) : null);
    } catch {
      return normaliseMeta(null);
    }
  },

  async saveMeta(profileId, meta) {
    const d = await getDb();
    await d.runAsync('INSERT OR REPLACE INTO profile_meta (profile_id, json) VALUES (?, ?)', profileId, JSON.stringify(meta));
  },

  async addSession(log: SessionLog) {
    const d = await getDb();
    await d.runAsync(
      `INSERT INTO sessions (profile_id, game_id, planet_id, started_at, ended_at, rounds, correct, stars)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      log.profileId, log.gameId, log.planetId, log.startedAt, log.endedAt, log.rounds, log.correct, log.stars,
    );
  },

  async listSessions(profileId) {
    const d = await getDb();
    const rows = await d.getAllAsync<{
      profile_id: number; game_id: string; planet_id: number; started_at: number; ended_at: number; rounds: number; correct: number; stars: number;
    }>('SELECT * FROM sessions WHERE profile_id = ? ORDER BY started_at DESC LIMIT 200', profileId);
    return rows.map((r) => ({
      profileId: r.profile_id, gameId: r.game_id, planetId: r.planet_id, startedAt: r.started_at, endedAt: r.ended_at,
      rounds: r.rounds, correct: r.correct, stars: r.stars,
    }));
  },

  async loadSettings() {
    const d = await getDb();
    const rows = await d.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
    const s: Settings = { ...DEFAULT_SETTINGS };
    for (const { key, value } of rows) {
      if (key in s) (s as unknown as Record<string, unknown>)[key] = JSON.parse(value);
    }
    return s;
  },

  async saveSettings(s) {
    const d = await getDb();
    await d.withTransactionAsync(async () => {
      for (const [k, v] of Object.entries(s)) {
        await d.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', k, JSON.stringify(v));
      }
    });
  },
};
