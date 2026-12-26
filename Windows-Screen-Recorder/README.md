# Windows Screen Recorder

Windows Screen Recorder (WSS) is a desktop recording and streaming application for Windows. It supports screen, window, webcam, microphone, audio-only, and instant-replay workflows.

## Highlights

- Records a full screen, a region, or a window.
- Supports live preview, pause/resume, and high frame rates.
- Uses hardware encoding when available on NVIDIA, AMD, or Intel GPUs.
- Streams to Twitch, YouTube, Facebook, Kick, or another RTMP service.
- Records the microphone and system audio with separate tracks.
- Provides webcam and image overlays.
- Includes noise reduction, audio-only recording, and multiple output formats.
- Saves the last 15 seconds to 10 minutes through instant replay.
- Supports configurable in-game shortcuts for recording, replay, mute, and hiding the stream.
- Recovers most of the last second of a recording after a crash or power failure.

## Requirements

The original project targets 64-bit Windows 10 or Windows 11 and requires FFmpeg 8 or later. Stream keys are stored in Windows Credential Manager.

## Building from the archived source

Install Rust, Node.js, FFmpeg, and Node.js dependencies.

```powershell
npm install
npx tauri build
```

The project includes JavaScript and Rust tests. Refer to the source README and build scripts for the latest development details.

## Archive layout

The original repository is preserved under [`source/`](source/).

- [Original repository](https://github.com/rb3rta/Windows-Screen-Recorder)
- [Release manifest](RELEASES.md)
- Original license: GPL-3.0-or-later

## Release status

No GitHub releases were published in the source repository at the time of archiving.
