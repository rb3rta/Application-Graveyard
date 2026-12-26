# Windows Game Launcher

Windows Game Launcher (WGL) is a unified desktop game library and launcher styled after Windows 11 Settings. It brings games from supported stores and user-added executables into one interface.

## Highlights

- Combines libraries from Epic Games, GOG, Steam, itch.io, Amazon, and manually added games.
- Provides search, cover art, descriptions, and support for multiple store accounts.
- Downloads games with pause, resume, queues, speed limits, updates, and verification/repair.
- Launches user-added games from their executable files.
- Includes an optional NVIDIA frame limiter.
- Provides a game optimizer for selected settings-file changes, with the ability to restore changes.
- Identifies common redistributables and links to their official vendors.
- Includes themes, settings, and an in-game performance panel.

## Boundaries

WGL does not bypass copy protection. Some games still require their original launcher, including certain EA, Ubisoft, Battle.net, and Rockstar titles. The game optimizer is intended for supported single-player games without anti-cheat compatibility concerns.

## Building from the archived source

Install Rust, Node.js, and the Tauri prerequisites on Windows.

```powershell
npm install
npx tauri build --no-bundle
```

The project includes Rust and Vitest tests. The release script creates an installer, portable archive, source archive, and checksums.

## Archive layout

The original repository is preserved under [`source/`](source/).

- [Original repository](https://github.com/rb3rta/Windows-Game-Launcher)
- [Release manifest](RELEASES.md)
- Original license: GPL-3.0-or-later

## Notes

WGL is unofficial and is not affiliated with or endorsed by Epic Games, GOG, Valve, itch.io, Amazon, AMD, NVIDIA, Microsoft, or other referenced services.
