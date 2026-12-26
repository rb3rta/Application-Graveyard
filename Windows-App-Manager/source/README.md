# WAM (Windows Application Manager)

See everything installed on your PC in one list, and uninstall what you don't need. Styled like Windows 11 Settings.

![The list of apps in WAM, with sample data](.github/apps-page.png)

## What it does

- **One list** of your programs and Microsoft Store apps, with their maker, version, size and install date.
- **Find things fast:** search by name or maker, show only programs or only Store apps, and sort by name, size or date.
- **Uninstall one or several.** Tick the apps and WAM opens their own uninstallers one after another, then checks whether each app is really gone.
- **Details:** click an app to see more about it and open its folder.
- **Themes:** light, dark, or one of seven with their own colours.
- **Animations** and smooth scrolling, each with its own switch in Settings.

## Good to know

- Needs 64-bit Windows 10 or 11, and Microsoft Edge WebView2, which Windows 11 already has.
- WAM asks before it uninstalls anything. It never deletes files or registry entries itself: a program's own uninstaller does the work, and Windows removes Store apps. Files that an uninstaller leaves behind stay.
- Windows asks for administrator permission when an uninstaller needs it.
- Parts of Windows aren't listed. Apps whose maker doesn't allow uninstalling are listed, but can't be uninstalled.
- Some programs don't tell Windows their size, date or icon, so WAM can't show it.
- WAM isn't signed, so Windows may warn you the first time you open it.

## Download

Get `WAM-<version>-portable.zip` from [Releases](https://github.com/claudet-create/Windows-App-Manager/releases), take `wam.exe` out and open it. There is nothing to install. To remove WAM, delete `wam.exe` and the folder `%LOCALAPPDATA%\com.wam.manager`, which holds your settings.

## Your data

WAM doesn't go online and sends nothing anywhere.

## Building

Needs [Rust](https://rustup.rs) and [Node.js](https://nodejs.org) on Windows.

```powershell
npm install
npx tauri build --no-bundle
```

The result is `src-tauri/target/release/wam.exe`. `npm run quick` builds faster, for trying a change, into `src-tauri/target/quick`.

Tests: `cargo test` in `src-tauri`, and `npm test`. They only uninstall made-up entries that they add themselves.

To make a version for sharing (a zip, its source and checksums in `release/`): raise the version in `package.json` and `src-tauri/Cargo.toml`, commit, and run `node scripts/release.mjs`.

## Licence and credits

GPL-3.0-or-later, see [LICENSE](LICENSE). The look comes from [WGL](https://github.com/claudet-create/Windows-Game-Launcher). Built with [Tauri](https://tauri.app).

WAM is unofficial. It is not affiliated with or endorsed by Microsoft.
