# Working on Tapebox

For people and coding agents. Whatever can be checked by a machine is, so this
file only explains what the rules are for.

## Commands

| Command            | What it does                                                             |
| ------------------ | ------------------------------------------------------------------------ |
| `npm run check`    | Everything a change must pass except e2e. Also runs before each push.    |
| `npm run test:e2e` | Real browsers against a real Navidrome, downloaded and started for that. |
| `npm run format`   | Formats the code.                                                        |

The e2e tests need `ffmpeg` in the `PATH` and, the first time,
`npx playwright install chromium webkit`.

CI runs the same commands, and a release runs them again before publishing. Do
not lower a limit or disable a rule to get a change in: fix the change. If the
rule is wrong, change it in its own commit and say why.

## Layers

Each layer can only import those above it (`.dependency-cruiser.js`).

| Folder           | Contents                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- |
| `src/domain`     | Types and pure functions. No browser, no clock, no React.                                 |
| `src/platform`   | The only place that touches `localStorage`, `mediaSession`, `matchMedia` or `connection`. |
| `src/api`        | The only place with `fetch`. One function per thing the server can do.                    |
| `src/player`     | Playback and queue, without React. Gets the server through `PlayerServices`.              |
| `src/state`      | React contexts and hooks that connect all of the above.                                   |
| `src/components` | Pieces of interface.                                                                      |
| `src/views`      | Whole screens.                                                                            |
| `src/app`        | Entry point, providers and which sheet is open.                                           |

`architecture/architecture.test.ts` breaks every rule on purpose to prove that
it still catches something. A new rule needs its violation there.

## What must not break

Music has to go on with the phone locked. That is why:

- There is exactly one `<audio>`, which is never recreated.
- `play()` is called synchronously from the tap or from `ended`. An `await` in
  between and iOS blocks it. Load the songs before showing the button.
- State lives in `PlayerEngine`, not in React, which may not render in background.
- There is no Web Audio and no service worker.
- A sheet is opened with `openOverlay`, so the Android back button closes it.

Things about the server that are easy to forget:

- A song that is still being transcoded cannot be sought. `AudioTrack` handles it.
- `createPlaylist` with a `playlistId` and no songs does nothing, without an error.
- Lists of songs are sent by POST, as they do not fit in a URL.

## Releases

Set the version in `package.json`, merge to `main` and push the tag `vX.Y.Z`.

This repository is public: no personal names, hosts or addresses.
