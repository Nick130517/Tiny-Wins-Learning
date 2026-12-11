import type { SoundId } from '../../content/types';
import type { GameId } from '../../coach/coach';

export interface SessionSummary {
  planetId: number;
  game: GameId;
  startedAt: number;
  endedAt: number;
  rounds: number; // rounds played that count towards the game
  correct: number;
  stars: number; // earned in the game (mission bonus is separate)
  wordsRead: string[];
  newSounds: SoundId[];
  rescued: string[]; // alien ids rescued during this session
  readAloud: string[]; // words Zib heard the child read out loud
  finished: boolean; // false if stopped early
  missionBonus: number;
  streak: number;
  newStickers: string[];
  newPlanet: number | null;
}
