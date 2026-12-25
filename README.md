# Tapebox

A mobile-first, Spotify-inspired web frontend for [Navidrome](https://www.navidrome.org/) and OpenSubsonic servers, designed for continuous background playback on iOS Safari, Android Chrome, and desktop browsers.

## Features

- **Mobile-first UI** with bottom navigation, floating mini-player, full-screen Now Playing sheet, queue management, and a desktop sidebar layout.
- **Reliable background playback** via a single persistent native `<audio>` element (no Web Audio API wrapper, no Service Worker intercepting Range requests).
- **Lock-screen & Bluetooth controls** using the `MediaSession` API.
- **Library & search**: home overview, debounced search, albums, artists, favorites, and playlists.
- **Dual authentication**: supports optional reverse-proxy SSO (`GET /sso/session`) with automatic fallback to standard Navidrome password login (`POST /auth/login`).
- **PWA-ready** manifest and icons for Home Screen installation.

## Development

```bash
npm install
VITE_NAVIDROME_URL=http://localhost:4533 npm run dev
```

You can also place `VITE_NAVIDROME_URL` in a `.env.local` file (gitignored).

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

When `GET /sso/session` is unavailable or returns non-JSON, Tapebox automatically falls back to the classic `POST /auth/login` form.

## License

MIT — see [LICENSE](LICENSE).
