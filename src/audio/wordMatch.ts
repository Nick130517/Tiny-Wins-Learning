// Did the speech recogniser hear the target word? Kept free of React Native so it can be unit-tested.
// Recognisers turn speech into everyday spellings, so a few look-alikes count as the word.

const ALIASES: Record<string, string[]> = {
  in: ['inn'],
  an: ['ann', 'anne'],
  am: ['m'],
  at: ['@'],
  mat: ['matt'],
  pat: ['patt'],
  pit: ['pitt'],
  dad: ['daddy'],
  tan: ['tann'],
  tip: ['tipp'],
  i: ['eye', 'aye'],
  to: ['two', 'too'],
  no: ['know'],
  the: ['thee'],
};

export function normalise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z@' ]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/'s$/, '').replace(/'/g, ''))
    .filter(Boolean);
}

/** True if any of the recogniser's guesses contains the target word (or a look-alike spelling). */
export function heardWord(target: string, transcripts: string[]): boolean {
  const t = target.toLowerCase();
  const ok = new Set([t, ...(ALIASES[t] ?? [])]);
  return transcripts.some((tr) => normalise(tr).some((w) => ok.has(w)));
}
