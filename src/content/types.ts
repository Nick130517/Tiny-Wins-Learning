// A language pack holds everything that changes between countries: sounds, words,
// Zib's lines and the audio keys for each. Game logic never hard-codes any of it.

export type SoundId = string; // e.g. 's'

export interface Sound {
  id: SoundId;
  grapheme: string; // what the child sees, e.g. 's' or 'sh'
  audio: string; // key in the audio manifest, e.g. 'sounds/s'
  hint: string; // parent-facing tip: how to say it
  alien?: string; // id of the alien rescued when this sound is mastered (spelling patterns like 'ck' have none)
}

export interface Word {
  id: string; // e.g. 'sat'
  text: string;
  sounds: SoundId[]; // in order, used for sound buttons and for unlocking
  audio: string; // 'words/sat'
  planet: number; // the planet that introduces it
}

export interface AlienWord {
  id: string; // e.g. 'mip'
  text: string;
  sounds: SoundId[];
  audio: string; // 'alien/mip'
  planet: number;
}

export interface TrickyWord {
  id: string;
  text: string;
  audio: string;
  planet: number;
}

export interface Alien {
  id: string; // the alien's name, which is also an alien word
  name: string;
  colour: string;
  eyes: 1 | 2 | 3;
  antennae: 0 | 1 | 2;
  shape: 'blob' | 'bean' | 'drop';
  planet: number;
}

export interface Planet {
  id: number;
  name: string;
  stage: string;
  sounds: SoundId[];
  start: number; // how many of its sounds are open from the first visit
  colour: string;
  free: boolean;
  available: boolean; // content built yet?
}

export type ZibLineKey =
  | 'welcome'
  | 'listen'
  | 'tap_sound'
  | 'read_word'
  | 'sound_out'
  | 'blend'
  | 'say_it'
  | 'real_word'
  | 'praise_reading'
  | 'praise_well_done'
  | 'praise_did_it'
  | 'praise_rescued'
  | 'praise_listening'
  | 'praise_knew'
  | 'help_nearly'
  | 'help_try_again'
  | 'help_easier'
  | 'dance_break'
  | 'end_mission'
  | 'end_new_sound'
  | 'heard_you'
  | 'great_try'
  | 'your_turn'
  | 'meteor_intro'
  | 'bubble_intro'
  | 'build_intro'
  | 'sort_intro'
  | 'rocket_intro'
  | 'quiz_intro'
  | 'pick_game'
  | 'mission_done'
  | 'build_done'
  | 'new_planet'
  | 'yum'
  | 'game_done'
  | 'dance_come_on'
  | 'dance_jump'
  | 'dance_spin'
  | 'dance_wiggle'
  | 'dance_stomp'
  | 'dance_arms'
  | 'dance_freeze'
  | 'dance_again'
  | 'dance_done'
  | 'tap_each'
  | 'say_fast'
  | 'watch_me'
  | 'now_you'
  | 'hold_say'
  | 'hold_tip';

export interface LanguagePack {
  id: string;
  name: string;
  planets: Planet[];
  sounds: Sound[];
  words: Word[];
  alienWords: AlienWord[];
  trickyWords: TrickyWord[];
  aliens: Alien[];
  zibLines: Record<ZibLineKey, string>;
  /** Lines still waiting for a recording borrow a similar line's clip until theirs exists. */
  zibLineFallback: Partial<Record<ZibLineKey, ZibLineKey>>;
  parentTips: Record<SoundId, string>;
}
