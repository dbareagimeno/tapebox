# Tapebox

A mobile-first, Spotify-inspired web frontend for [Navidrome](https://www.navidrome.org/) and OpenSubsonic servers, designed for continuous background playback on iOS Safari, Android Chrome, and desktop browsers.

## Features

- **Mobile-first UI** with bottom navigation, floating mini-player, full-screen Now Playing sheet, and a desktop layout with volume and keyboard shortcuts.
- **Reliable background playback** via a single persistent native `<audio>` element (no Web Audio API wrapper, no Service Worker intercepting Range requests).
- **Lock-screen & Bluetooth controls** using the `MediaSession` API.
- **Playlists**: create, rename, describe, share and reorder by dragging; add songs, whole albums or the queue, with a warning about duplicates.
- **Queue** that can be reordered, saved as a playlist, and continued on another device.
- **Library & search**: albums sorted and filtered by year, genre or date, artists with an A–Z index, favorite songs, albums and artists, and recent searches.
- **Discovery**: random mixes and albums, a radio from any song or artist, popular songs and similar artists. The last three are better with Last.fm set up in Navidrome.
- **Lyrics**, following the song when they have times.
- **Sleep timer**: after a while or at the end of the song.
- **Data saver**: MP3 at 160 kbps instead of the original file, always or only on mobile data where the browser can tell. Needs `ffmpeg` on the server.
- **Dual authentication**: supports optional reverse-proxy SSO (`GET /sso/session`) with automatic fallback to standard Navidrome password login (`POST /auth/login`).
- **PWA-ready** manifest and icons for Home Screen installation.

## Development

```bash
npm ci
VITE_NAVIDROME_URL=http://localhost:4533 npm run dev
```

You can also place `VITE_NAVIDROME_URL` in a `.env.local` file (gitignored).

```bash
npm run check      # format, types, lint, layers, unused code, tests, build and size
npm run test:e2e   # Chromium and WebKit against a real Navidrome
```

See [AGENTS.md](AGENTS.md) for the architecture and the rules behind it.

## Production build

```bash
npm run build
```

This outputs static files to `dist/` meant to be served from the **same origin** as your Navidrome server (forwarding `/rest/`, `/api/`, `/auth/`, `/app/`, and `/share/` to Navidrome).

### Optional SSO proxy contract

If your reverse proxy handles authentication externally (e.g. OIDC / forward-auth / Access), expose `GET /sso/session` returning JSON with:

```json
{
  "username": "alice",
  "name": "Alice",
  "subsonicSalt": "...",
  "subsonicToken": "...",
  "isAdmin": false
}
```

When `GET /sso/session` returns 404 or non-JSON, Tapebox falls back to the classic `POST /auth/login` form. On a network error or a 5xx it offers to retry instead, so SSO users are never asked for a password they do not have.

## License

MIT — see [LICENSE](LICENSE).
