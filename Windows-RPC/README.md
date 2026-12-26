# Windows RPC

Windows RPC is a cross-platform Rich Presence application for Discord. It detects what is playing or being watched in supported desktop applications and browsers, then presents that activity through Discord.

## Highlights

- Shows music, video, and application activity in Discord.
- Supports Apple Music, Apple TV, browser streaming services, and user-added apps.
- Includes an RPC manager for choosing an activity name and whether it is Playing, Listening to, or Watching.
- Supports pause/resume controls and tray or menu-bar operation.
- Offers settings for startup behavior, status text, artwork, buttons, animations, and recognized services.
- Supports Windows, Linux, and macOS with platform-specific limitations.

## Technology

The application is a Tauri desktop app with a Vite/TypeScript frontend and a Rust backend. The project includes platform-specific detection and packaging workflows.

## Building from the archived source

Install Rust, Node.js, and the Tauri prerequisites for your operating system.

```powershell
npm install
npx tauri build
```

For a faster development build, use the project's development scripts. Rust tests are located in `src-tauri`.

## Archive layout

The original repository is preserved under [`source/`](source/). This archive copy includes the original project files, documentation, icons, tests, and build configuration.

- [Original repository](https://github.com/rb3rta/Windows-RPC)
- [Release manifest](RELEASES.md)
- Original license: GPL-3.0-or-later

## Notes

Windows RPC is unofficial and is not affiliated with or endorsed by Discord, Apple, Google, Microsoft, or any recognized service. Artwork and third-party assets remain subject to their own licenses and notices.
