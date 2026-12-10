<p align="center"><img src="assets/brand/shoresh-logo.png" alt="Shoresh logo" width="160" /></p>

# Shoresh

Learn Hebrew from the root. A mobile first PWA for English speakers (React 19, TypeScript, Vite): Alef-Bet, vowel signs, words, grammar, the Hebrew root system, listening with the device's Hebrew voice, spaced review and a speed round. Light theme, offline, installable on the iPhone home screen.

Live: https://atelieraura.github.io/shoresh/

## Deploy

1. Create the repository `atelieraura/shoresh` (public) and push this whole folder, including the hidden `.github` folder, to `main`.
2. Settings, Pages, Source: **GitHub Actions**.
3. The workflow `.github/workflows/deploy.yml` tests, builds and publishes on every push to `main`.

The repository name must be `shoresh`. If you rename it, change `base` in `vite.config.ts` and the redirect in `public/404.html`.

Push with git (not the web uploader) so that folders and hidden files arrive intact:

```
git clone https://github.com/atelieraura/shoresh.git && cd shoresh
cp -R /path/to/unzipped/shoresh/. .
git add -A && git status && git commit -m "Add Shoresh" && git push origin main
```

## Develop

```
npm install
npm run dev
npm run verify   # data checks on the course (Node 22.7+)
npm test
npm run build
npm run icons    # rebuild favicons, app icons, in-app mark and share card from assets/brand/shoresh-logo.svg (needs rsvg-convert or cairosvg)
```

## Architecture (domain code is class based)

- `src/content`: alphabet (22 letters and 5 finals) and the course in a compact text format. Add lessons in `course.ts`.
- `src/core`: `Hebrew` (niqqud stripping, comparison keys, bidi runs), seeded `Rng`.
- `src/engine`: `ReviewScheduler` (Leitner spaced repetition), `DifficultyDirector` (dynamic difficulty, target 82% success) and `EloRating`, `SessionPlanner` (warm, build, peak, cool arc with interleaved review), `ExerciseFactory` (choice, match, typing with a Hebrew keyboard, sentence build, grammar forms, listening, root finding), `PracticeSession`, `XpRules`, `StreakKeeper`, `BadgeBook`.
- `src/services`: `AppStore` (single source of truth, localStorage), `Router` (hash, real back stack, scroll restore), `HebrewSpeech` (device voice with iOS unlock), `Feedback` and `IosHaptics` (Taptic engine on iPhone), `InstallHelper`.
- `src/ui`: class components; `View` base class subscribes to the store.

## Design: Shoresh

Jerusalem limestone `#f3ede0`, ink `#1d2433`, tekhelet blue `#2b4c9b`, olive `#62793a`, clay and honey accents. Fraunces for display, DM Sans for text, Noto Serif Hebrew for Hebrew. Logo: a bare tree inside a rounded frame, its trunk flaring into the frame like roots, drawn symmetrically in tekhelet on limestone. The master is `assets/brand/shoresh-logo.svg`; edit it and run `npm run icons` to regenerate every icon.

## Content notes

Vowel points fade away at the highest difficulty so readers move toward unpointed Hebrew. Have a Hebrew teacher review `src/content/course.ts` before wide release. Listening needs a Hebrew voice on the device (iPhone and Android include one).
