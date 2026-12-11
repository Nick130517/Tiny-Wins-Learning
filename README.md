# Tiny Wins Learning (app)

Android-first learning games for ages 4 to 7. Game 1 is **Zib's Sound Ship** (phonics), Planet 1: s, a, t, p, i, n, m, d.

Built with Expo SDK 58 / React Native, TypeScript, expo-sqlite (progress stays on the phone), expo-audio. No servers, no accounts, no ads, no microphone.

## Run it on your phone (quickest)

1. Install **Node.js LTS** from nodejs.org (once).
2. Open a terminal in this folder and run:
   ```
   npm install
   npx expo start
   ```
3. On your Android phone, install **Expo Go** from the Play Store, then scan the QR code shown in the terminal. Phone and PC must be on the same Wi-Fi.

Tip: the project builds best outside OneDrive (OneDrive can lock `node_modules`). Copy the folder to `C:\Users\Admin\Documents\tiny-wins-learning` or push it to a GitHub repo first.

**Zib listens needs the installed app.** Expo Go and the web preview can't use the speech module, so there the say-it moment shows the "I said it!" button instead. Build the APK below to test listening.

## Make an installable APK (for testers)

```
npm install -g eas-cli
eas login          (free Expo account)
eas build -p android --profile preview
```
EAS builds it in the cloud and gives you a link to the `.apk`. Use `--profile production` for the Google Play `.aab`.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm test` | Runs the smart-coach simulation tests (a strong reader and a struggling reader over many sessions) and the read-aloud word-matching tests |
| `npm run typecheck` | Type-checks the whole project |
| `npm run audio` | Rebuilds the audio list after adding or replacing clips |
| `npx expo start --web` | Opens a browser preview (progress is kept in the browser instead of SQLite) |
| `npx expo-doctor` | Checks package versions (needs internet) |

## What's in the app

- **Who's playing?** First-run setup (child's first name + colour), then a profile picker. Free = 1 child; family plan = up to 4.
- **Hub**: one card per game. Zib's Sound Ship, plus "More games on the way" (no future subjects named).
- **Planet map**: Planet 1 playable; Planets 2 to 6 and Mission Day shown locked. Ship repair meter (one light per mastered sound) and the alien crew.
- **Game rounds** (all marked by tapping only, never on pronunciation):
  - *New sound*: meet a sound, tap the letter to hear it again.
  - *Sound hunt*: hear a sound, tap the letter.
  - *Word match*: hear a word, tap the written word (distractors differ by one letter: sat / sit / sad).
  - *Sound it out*: letters light up with their sounds, then the whole word, then "Say it to your alien!". With **Zib listens** on, the phone listens for that one word (on-device speech recognition, nothing recorded) and, when it hears it, the alien jumps and spins, confetti bursts and Zib says "Wow, I heard you!". If it doesn't catch the word, the alien still cheers ("Great try!"); silence gets one friendly nudge, then a tap button. It never affects scores.
  - *Real or alien?*: read two words, tap the real one. The alien word is then played too.
  - *Tricky words*: the, I, to, no, go, into.
  - *Dance break*: after 3 misses in a row.
- **Smart coach** (`src/coach/coach.ts`): confidence score per sound and word; quick right answers count more; weak and not-seen-lately items come up more (spaced repetition); a new sound unlocks only when the current ones are solid (with safety valves so no child is ever stuck); two misses in a row steps back to an easier round. Rewards never go backwards: a rescued alien stays rescued.
- **End of mission**: stars, words read, new sounds, aliens rescued, ship repairs.
- **Alien crew**: 8 aliens, each named after an alien word (Mip, Nid, Tid, Pim, Dit, Nim, Pid, Dat) and rescued by mastering a sound. Tap one to hear its name.
- **Reading out loud setup**: straight after adding the first child, a grown-up screen explains Zib listens and asks for the microphone, then offers Google's offline English speech pack if the phone needs it (so speech never leaves the phone).
- **Grown-ups area** (behind a times-table gate): Solid / Working on / Not started sounds, words read, sessions and minutes this week, a "try at home" tip, settings (questions per session, say-it moments, sound effects, Zib listens), add/rename/reset/remove children, privacy note, and a **testing-only** family plan switch.

## Placeholders to replace

| Thing | Where | Notes |
| --- | --- | --- |
| Voice clips | `assets/audio/` | Sounds are Nick's recordings converted to Isabella; words, alien words, tricky words and Zib's lines are Kokoro Isabella. Replace a clip by dropping in a file with the same name (mp3, m4a or wav), then run `npm run audio`. |
| Zib and alien artwork | `src/components/art.tsx` | Drawn in code from the brand palette. Swap the SVG inside `Zib`, `Alien`, `PlanetArt` and `Ship` for the kids' drawings; screens don't need changing. |
| Planet names | `src/content/packs/uk.ts` | Planet Sizzle, Bounce, Fizz, Glow, Twist, Echo are working names. |
| Family plan | `ParentScreen.tsx` "Unlock for testing" | Replace with Google Play billing (RevenueCat) before release, and remove the switch. |

Audio file names: `sounds/s`, `words/sat`, `alien/mip`, `tricky/the`, `zib/welcome` (see `src/content/packs/uk.ts` for the full list of Zib line keys), `sfx/correct`.

## Project layout

```
App.tsx                      fonts, splash, screen router
src/theme.ts                 brand colours and fonts
src/content/                 language pack (UK), audio manifest (generated)
src/coach/coach.ts           smart coach rules (no React Native, unit-tested)
src/data/store.ts            SQLite storage (store.web.ts for browser preview)
src/audio/player.ts          one-clip-at-a-time audio + sound effects
src/audio/listen.ts          Zib listens: on-device speech recognition for one word
src/audio/wordMatch.ts       did the recogniser hear the word? (unit-tested)
src/components/              artwork, buttons, cards, modal
src/screens/                 Welcome, Hub, Map, Crew, End, ParentGate, Parent
src/screens/session/         the game: session controller + round types
tests/coach.test.ts          coach simulation tests
scripts/gen-audio-manifest.mjs
```

## Next steps

1. Play-test Planet 1 with the kids on a real phone (Expo Go).
2. Final voice: decide the voice route and replace `assets/audio`.
3. Kids' artwork into `art.tsx`.
4. Planet 2 content (g, o, c, k, ck, e, u, r, h, b, f, ff, l, ll, ss) as a new section of the language pack.
5. Google Play billing for the family plan; then the 12-tester closed test.
6. Privacy policy and Play Console Data safety: say the app uses the microphone only for on-device speech recognition when a grown-up turns it on, and that nothing is recorded, stored or shared.
