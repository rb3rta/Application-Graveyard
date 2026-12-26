WAM (Windows Application Manager)

Shows everything installed on your PC in one list and uninstalls what you don't need.

To start: take wam.exe out of the zip and open it. There is nothing to install.

- Needs 64-bit Windows 10 or 11 and Microsoft Edge WebView2, which Windows 11 already has
  (https://developer.microsoft.com/microsoft-edge/webview2/).
- Windows may say it doesn't know this program, because it isn't signed.
- WAM asks before it uninstalls anything, and opens the program's own uninstaller. It never deletes
  files itself. Uninstalling can't be undone.
- To remove WAM, delete wam.exe and the folder %LOCALAPPDATA%\com.wam.manager.

WAM is free software under the GNU General Public License, version 3 or later (LICENSE.txt), with no
warranty. Its source is in the zip named "source" next to this one. THIRD-PARTY.txt lists what else is
built in.

Not affiliated with Microsoft.
