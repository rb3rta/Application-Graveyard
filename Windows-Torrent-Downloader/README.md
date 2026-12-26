# Windows Torrent Downloader

Windows Torrent Downloader (WTD) is a Windows desktop torrent client with download management, archive extraction, and optional installation helpers.

## Highlights

- Adds torrents from magnet links or `.torrent` files.
- Lets users choose download folders and files.
- Supports pause, resume, speed limits, and notifications.
- Can unpack ZIP, 7Z, and RAR archives, including split archives.
- Can open installers for completed downloads and create shortcuts when requested.
- Displays recent torrent speed information.
- Warns when a download may not fit on the selected drive.
- Resumes work after the application is reopened.
- Includes light, dark, and colored themes.

## Safety and legal notes

Only download content you have the legal right to access, and only install files from sources you trust. Other peers can see your IP address, and the application may upload data to other peers while a torrent is active. A torrent client does not make copyrighted or unauthorized downloads legal.

## Building from the archived source

Install Rust and Node.js on Windows.

```powershell
npm install
npm run quick
```

The full Tauri build creates a release installer. The project includes Rust and JavaScript tests.

## Archive layout

The original repository is preserved under [`source/`](source/).

- [Original repository](https://github.com/rb3rta/Windows-Torrent-Downloader)
- [Release manifest](RELEASES.md)
- Original license: GPL-3.0-or-later

## Release status

The source repository has a v1.0.0 release with a Windows installer.
