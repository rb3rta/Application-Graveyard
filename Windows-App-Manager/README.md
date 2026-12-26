# Windows App Manager

Windows App Manager (WAM) is a Windows utility for viewing and uninstalling installed desktop programs and Microsoft Store applications from one place.

## Highlights

- Lists installed programs and Store apps together.
- Displays publisher, version, size, and installation date when Windows provides the information.
- Searches by application name or publisher.
- Filters desktop programs and Store applications.
- Sorts by name, size, or date.
- Uninstalls one or more applications by opening their normal uninstallers.
- Shows application details and opens an application's installation folder.
- Includes light, dark, and colored themes.
- Keeps settings local and does not send application data online.

## Safety behavior

WAM asks before uninstalling. It does not directly delete files or registry entries; it relies on the application's own uninstaller or Windows' Store-app removal flow. Some applications may be missing details or may not permit uninstallation.

## Building from the archived source

Install Rust, Node.js, and the Tauri prerequisites on Windows.

```powershell
npm install
npx tauri build --no-bundle
```

The project includes Rust tests and JavaScript tests. The original release script can create a portable package, source archive, and checksums.

## Archive layout

The original repository is preserved under [`source/`](source/).

- [Original repository](https://github.com/rb3rta/Windows-App-Manager)
- [Release manifest](RELEASES.md)
- Original license: GPL-3.0-or-later

## Requirements

The original project targets 64-bit Windows 10 and Windows 11 and uses Microsoft Edge WebView2.
