//! What is installed: programs from the registry's uninstall lists, and Microsoft Store apps.

use std::path::{Path, PathBuf};

use serde::Serialize;
use windows::ApplicationModel::{Package, PackageSignatureKind};
use windows::Management::Deployment::PackageManager;
use windows::Win32::Foundation::{FILETIME, SYSTEMTIME};
use windows::Win32::System::Environment::ExpandEnvironmentStringsW;
use windows::Win32::System::Time::FileTimeToSystemTime;
use windows::core::HSTRING;
use windows_registry::{CURRENT_USER, Key, LOCAL_MACHINE};

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct App {
    /// `<list>\<registry key>` for a program, `store\<package full name>` for a Store app.
    pub id: String,
    pub name: String,
    pub publisher: Option<String>,
    pub version: Option<String>,
    /// In bytes.
    pub size: Option<u64>,
    /// `YYYY-MM-DD`
    pub installed: Option<String>,
    pub store: bool,
    pub folder: Option<PathBuf>,
    /// Its maker can say it mustn't be uninstalled. Windows' own Settings respects that too.
    pub removable: bool,
}

#[derive(Serialize)]
pub struct AppList {
    pub apps: Vec<App>,
    /// Why the Store apps are missing, if they are.
    pub store_error: Option<String>,
}

const LISTS: [(&str, &Key, &str); 3] = [
    ("m64", LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
    ("m32", LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
    ("user", CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Uninstall"),
];

/// Windows doesn't let anyone remove these, though it doesn't mark them as parts of Windows.
const FIXED: [&str; 2] = ["Microsoft.SecHealthUI", "Microsoft.DesktopAppInstaller"];

pub fn list() -> AppList {
    let mut apps = Vec::new();
    for (list, root, path) in LISTS {
        let Ok(key) = root.open(path) else { continue };
        let Ok(names) = key.keys() else { continue };
        apps.extend(names.filter_map(|name| read_program(format!(r"{list}\{name}"), &key.open(&name).ok()?)));
    }
    let store_error = match store_apps() {
        Ok(store) => {
            apps.extend(store);
            None
        }
        Err(e) => Some(e.message()),
    };
    AppList { apps, store_error }
}

/// Whether the app is still there.
pub fn installed(id: &str) -> bool {
    match store_name(id) {
        Some(name) => package(name).is_some(),
        None => program_key(id).is_some_and(|k| text(&k, "DisplayName").is_some()),
    }
}

/// The full name of a Store app's package. `None` for programs.
pub fn store_name(id: &str) -> Option<&str> {
    id.strip_prefix(r"store\")
}

pub fn package(full_name: &str) -> Option<Package> {
    PackageManager::new().ok()?.FindPackageByUserSecurityIdPackageFullName(&HSTRING::new(), &HSTRING::from(full_name)).ok()
}

pub fn folder_of(id: &str) -> Option<PathBuf> {
    match store_name(id) {
        Some(name) => package_folder(&package(name)?),
        None => program_folder(&program_key(id)?),
    }
}

/// The file and the number of the icon in it that a program gives for its own.
pub fn icon_of(id: &str) -> Option<(PathBuf, i32)> {
    Some(split_icon(&expand(&text(&program_key(id)?, "DisplayIcon")?)))
}

/// The uninstaller a program registered: the file to run and what to pass to it.
pub fn uninstaller_of(id: &str) -> Option<(String, String)> {
    uninstaller(&program_key(id)?, id.split_once('\\')?.1)
}

fn program_key(id: &str) -> Option<Key> {
    let (list, name) = id.split_once('\\')?;
    // An empty name would open the whole list, and a longer path something inside another app's key.
    if name.is_empty() || name.contains('\\') {
        return None;
    }
    let (_, root, path) = LISTS.iter().find(|(l, ..)| *l == list)?;
    root.open(format!(r"{path}\{name}")).ok()
}

fn read_program(id: String, k: &Key) -> Option<App> {
    let name = text(k, "DisplayName")?;
    // The same ones Windows hides: parts of other programs, and updates.
    let update = text(k, "ReleaseType").is_some_and(|t| t.contains("Update") || t == "Hotfix");
    if k.get_u32("SystemComponent") == Ok(1) || text(k, "ParentKeyName").is_some() || update {
        return None;
    }
    uninstaller(k, id.split_once('\\')?.1)?;
    Some(App {
        name,
        publisher: text(k, "Publisher"),
        version: text(k, "DisplayVersion"),
        size: k.get_u32("EstimatedSize").ok().filter(|kb| *kb > 0).map(|kb| u64::from(kb) * 1024),
        installed: text(k, "InstallDate").and_then(|d| date(&d)),
        store: false,
        folder: program_folder(k),
        removable: k.get_u32("NoRemove") != Ok(1),
        id,
    })
}

fn text(k: &Key, name: &str) -> Option<String> {
    let s = k.get_string(name).ok()?;
    let s = s.trim_matches(|c: char| c.is_whitespace() || c == '\0');
    (!s.is_empty()).then(|| s.to_string())
}

/// Fills in `%ProgramFiles%` and the like.
fn expand(s: &str) -> String {
    let from = HSTRING::from(s);
    let mut to = vec![0u16; unsafe { ExpandEnvironmentStringsW(&from, None) } as usize];
    let n = unsafe { ExpandEnvironmentStringsW(&from, Some(&mut to)) } as usize;
    if n == 0 || n > to.len() { s.to_string() } else { String::from_utf16_lossy(&to[..n - 1]) }
}

/// `20261219` or `2026-12-19` as `2026-12-19`; anything else some installer made up is left out.
fn date(s: &str) -> Option<String> {
    let d: String = s.chars().filter(|c| *c != '-').collect();
    if d.len() != 8 || !d.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let (y, m, day) = (&d[..4], &d[4..6], &d[6..]);
    (("01"..="12").contains(&m) && ("01"..="31").contains(&day)).then(|| format!("{y}-{m}-{day}"))
}

fn split_icon(s: &str) -> (PathBuf, i32) {
    let (path, index) = match s.rsplit_once(',') {
        Some((path, i)) if i.trim().parse::<i32>().is_ok() => (path, i.trim().parse().unwrap()),
        _ => (s, 0),
    };
    (PathBuf::from(path.trim().trim_matches('"')), index)
}

fn program_folder(k: &Key) -> Option<PathBuf> {
    // A whole drive isn't an app's folder.
    let usable = |p: &Path| p.is_absolute() && p.parent().is_some() && p.is_dir();
    let given = text(k, "InstallLocation").map(|s| PathBuf::from(expand(&s).trim_matches('"')));
    if let Some(p) = given.filter(|p| usable(p)) {
        return Some(p);
    }
    // Without one, where its icon is. Installers also keep icons in folders that aren't the app's.
    let icon = split_icon(&expand(&text(k, "DisplayIcon")?)).0;
    let p = icon.parent()?.to_path_buf();
    let elsewhere = p.starts_with(expand("%SystemRoot%")) || p.starts_with(expand(r"%ProgramData%\Package Cache"));
    (!elsewhere && usable(&p)).then_some(p)
}

fn uninstaller(k: &Key, key_name: &str) -> Option<(String, String)> {
    // Many Windows Installer programs register "change" (/I), which can repair instead of removing.
    if k.get_u32("WindowsInstaller") == Ok(1) && key_name.starts_with('{') && key_name.ends_with('}') {
        return Some((expand(r"%SystemRoot%\System32\msiexec.exe"), format!("/X{key_name}")));
    }
    Some(split_command(&expand(&text(k, "UninstallString")?), |p| Path::new(p).is_file()))
}

/// Splits a command into the program and the rest. Paths with spaces often come without quotes.
fn split_command(s: &str, exists: impl Fn(&str) -> bool) -> (String, String) {
    let s = s.trim();
    let pair = |file: &str, rest: &str| (file.to_string(), rest.trim().to_string());
    if let Some((file, rest)) = s.strip_prefix('"').and_then(|r| r.split_once('"')) {
        return pair(file, rest);
    }
    let lower = s.to_ascii_lowercase();
    let ends: Vec<usize> = lower.match_indices(".exe").map(|(i, _)| i + 4).filter(|i| matches!(s.as_bytes().get(*i), None | Some(b' '))).collect();
    let end = ends.iter().find(|i| exists(&s[..**i])).or(ends.first()).copied();
    let end = end.or_else(|| s.find(' ')).unwrap_or(s.len());
    pair(&s[..end], &s[end..])
}

fn store_apps() -> windows::core::Result<Vec<App>> {
    let packages = PackageManager::new()?.FindPackagesByUserSecurityId(&HSTRING::new())?;
    Ok(packages.into_iter().filter_map(|p| read_package(&p).ok().flatten()).collect())
}

fn read_package(p: &Package) -> windows::core::Result<Option<App>> {
    let id = p.Id()?;
    let name = id.Name()?.to_string();
    if p.IsFramework()? || p.IsResourcePackage()? || p.SignatureKind()? == PackageSignatureKind::System || FIXED.contains(&name.as_str()) {
        return Ok(None);
    }
    let given = |s: windows::core::Result<HSTRING>| s.ok().map(|s| s.to_string()).filter(|s| !s.trim().is_empty());
    let v = id.Version()?;
    let folder = package_folder(p);
    Ok(Some(App {
        id: format!(r"store\{}", id.FullName()?),
        name: given(p.DisplayName()).unwrap_or(name),
        publisher: given(p.PublisherDisplayName()),
        version: Some(format!("{}.{}.{}.{}", v.Major, v.Minor, v.Build, v.Revision)),
        size: folder.as_deref().map(folder_size).filter(|n| *n > 0),
        installed: p.InstalledDate().ok().and_then(|d| day(d.UniversalTime)),
        store: true,
        folder,
        removable: true,
    }))
}

fn package_folder(p: &Package) -> Option<PathBuf> {
    Some(PathBuf::from(p.InstalledPath().ok()?.to_string())).filter(|p| p.is_dir())
}

fn day(file_time: i64) -> Option<String> {
    let ft = FILETIME { dwLowDateTime: file_time as u32, dwHighDateTime: (file_time >> 32) as u32 };
    let mut t = SYSTEMTIME::default();
    unsafe { FileTimeToSystemTime(&ft, &mut t) }.ok()?;
    Some(format!("{:04}-{:02}-{:02}", t.wYear, t.wMonth, t.wDay))
}

/// Links aren't followed, so nothing counts twice.
fn folder_size(dir: &Path) -> u64 {
    let Ok(entries) = std::fs::read_dir(dir) else { return 0 };
    entries
        .flatten()
        .map(|e| match e.metadata() {
            Ok(m) if m.is_dir() => folder_size(&e.path()),
            Ok(m) if m.is_file() => m.len(),
            _ => 0,
        })
        .sum()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn split(s: &str, there: &[&str]) -> (String, String) {
        split_command(s, |p| there.contains(&p))
    }

    fn pair(a: &str, b: &str) -> (String, String) {
        (a.into(), b.into())
    }

    #[test]
    fn splits_uninstall_commands() {
        assert_eq!(split(r#""C:\A b\u.exe" /x "C:\c d""#, &[]), pair(r"C:\A b\u.exe", r#"/x "C:\c d""#));
        assert_eq!(split(r"C:\A b\u.exe", &[]), pair(r"C:\A b\u.exe", ""));
        assert_eq!(split(r"C:\A b\Update.exe --uninstall", &[]), pair(r"C:\A b\Update.exe", "--uninstall"));
        assert_eq!(split("MsiExec.exe /I{12}", &[]), pair("MsiExec.exe", "/I{12}"));
        assert_eq!(split("winget uninstall --product-code X", &[]), pair("winget", "uninstall --product-code X"));
        // The file that is really there wins.
        assert_eq!(split(r"C:\a.exe b\u.exe /S", &[r"C:\a.exe b\u.exe"]), pair(r"C:\a.exe b\u.exe", "/S"));
        assert_eq!(split(r#""C:\Windows\RunDll32.EXE" "C:\n v.dll",Un X"#, &[]), pair(r"C:\Windows\RunDll32.EXE", r#""C:\n v.dll",Un X"#));
    }

    #[test]
    fn reads_dates_and_drops_impossible_ones() {
        assert_eq!(date("20261219").as_deref(), Some("2026-12-19"));
        assert_eq!(date("2026-12-21").as_deref(), Some("2026-12-21"));
        assert_eq!(date("20262619"), None);
        assert_eq!(date("12/19/2026"), None);
        assert_eq!(day(132_223_104_000_000_000).as_deref(), Some("2020-01-01"));
    }

    #[test]
    fn splits_icon_paths() {
        assert_eq!(split_icon(r#""C:\a, b\x.exe",-12"#), (PathBuf::from(r"C:\a, b\x.exe"), -12));
        assert_eq!(split_icon(r"C:\a, b\x.ico"), (PathBuf::from(r"C:\a, b\x.ico"), 0));
    }

    #[test]
    fn ids_cannot_reach_other_keys() {
        for id in [r"user\", "user", r"user\a\b", r"nope\a", ""] {
            assert!(program_key(id).is_none(), "{id}");
        }
    }

    /// A made-up entry, away from the real list.
    struct Entry(Key, String);
    impl Entry {
        fn new(name: &str) -> Entry {
            let path = format!(r"Software\WAM-test-{}-{name}", std::process::id());
            let k = CURRENT_USER.create(&path).unwrap();
            k.set_string("DisplayName", " An app \0").unwrap();
            k.set_string("UninstallString", r"%SystemRoot%\notepad.exe /x").unwrap();
            Entry(k, path)
        }
        fn read(&self) -> Option<App> {
            read_program(r"user\{12-34}".into(), &self.0)
        }
    }
    impl Drop for Entry {
        fn drop(&mut self) {
            let _ = CURRENT_USER.remove_tree(&self.1);
        }
    }

    #[test]
    fn reads_a_program() {
        let e = Entry::new("reads");
        e.0.set_u32("EstimatedSize", 2).unwrap();
        e.0.set_string("InstallLocation", r#""%SystemRoot%\System32""#).unwrap();
        let app = e.read().unwrap();
        assert_eq!((app.name.as_str(), app.size, app.removable), ("An app", Some(2048), true));
        assert_eq!(app.folder, Some(PathBuf::from(expand(r"%SystemRoot%\System32"))));
        assert_eq!(uninstaller(&e.0, "x"), Some((expand(r"%SystemRoot%\notepad.exe"), "/x".into())));

        e.0.set_u32("NoRemove", 1).unwrap();
        assert!(!e.read().unwrap().removable);
    }

    #[test]
    fn windows_installer_programs_are_removed_not_changed() {
        let e = Entry::new("msi");
        e.0.set_string("UninstallString", "MsiExec.exe /I{12-34}").unwrap();
        e.0.set_u32("WindowsInstaller", 1).unwrap();
        assert_eq!(uninstaller(&e.0, "{12-34}").unwrap().1, "/X{12-34}");
    }

    #[test]
    fn hides_what_windows_hides() {
        let e = Entry::new("hides");
        assert!(e.read().is_some());
        e.0.set_u32("SystemComponent", 1).unwrap();
        assert!(e.read().is_none());
        e.0.set_u32("SystemComponent", 0).unwrap();
        e.0.set_string("ReleaseType", "Security Update").unwrap();
        assert!(e.read().is_none());
        e.0.remove_value("ReleaseType").unwrap();
        e.0.remove_value("UninstallString").unwrap();
        assert!(e.read().is_none());
    }

    #[test]
    fn a_drive_is_not_an_apps_folder() {
        let e = Entry::new("drive");
        e.0.set_string("InstallLocation", r"C:\").unwrap();
        assert_eq!(e.read().unwrap().folder, None);
    }

    /// Reads the real lists of this PC; changes nothing.
    #[test]
    fn lists_this_pc() {
        let start = std::time::Instant::now();
        let all = list();
        println!("{} programs, {} Store apps in {:?}", all.apps.iter().filter(|a| !a.store).count(), all.apps.iter().filter(|a| a.store).count(), start.elapsed());
        assert_eq!(all.store_error, None);
        assert!(!all.apps.is_empty());
        // Other tests put made-up apps on the list, and take them off again.
        for a in all.apps.iter().filter(|a| !a.id.contains("WAM-test")) {
            assert!(installed(&a.id), "{}", a.id);
        }
        let mut ids: Vec<_> = all.apps.iter().map(|a| &a.id).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), all.apps.len());
    }
}
