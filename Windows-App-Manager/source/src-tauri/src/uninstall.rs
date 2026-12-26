//! Runs an app's own uninstaller and finds out whether the app is gone.

use std::collections::HashSet;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread::sleep;
use std::time::{Duration, Instant};

use serde::Serialize;
use windows::Management::Deployment::PackageManager;
use windows::Win32::Foundation::{CloseHandle, ERROR_CANCELLED, ERROR_FILE_NOT_FOUND, ERROR_PATH_NOT_FOUND, HANDLE, HWND, WAIT_TIMEOUT};
use windows::Win32::System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx};
use windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS};
use windows::Win32::System::Threading::{GetProcessId, WaitForSingleObject};
use windows::Win32::UI::Shell::{SEE_MASK_FLAG_NO_UI, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW, ShellExecuteExW};
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
use windows::core::{HRESULT, HSTRING, PCWSTR};

use crate::apps;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Outcome {
    Removed,
    /// The user said no to Windows' administrator question.
    Refused,
    Still,
}

const TICK: Duration = Duration::from_millis(250);
/// How long a program that is off the list gets to close its last window. Some open a web page
/// that would otherwise keep the next one waiting.
const LAST_WINDOW: Duration = Duration::from_secs(10);
/// Some take themselves off the list just after their last process ends.
const SETTLE: Duration = Duration::from_secs(2);

/// `owner` is the window that Windows' administrator question belongs to.
pub fn uninstall(id: &str, owner: isize, stop: &AtomicBool) -> Result<Outcome, String> {
    if !apps::installed(id) {
        return Ok(Outcome::Removed);
    }
    if let Some(name) = apps::store_name(id) {
        remove_package(name).map_err(|e| format!("Windows couldn't remove it: {}", e.message()))?;
    } else {
        let (file, args) = apps::uninstaller_of(id).ok_or("It has no uninstaller.")?;
        let before = processes().into_iter().map(|(pid, _)| pid).collect();
        match start(&file, &args, owner) {
            Ok(process) => wait(id, process, before, stop),
            Err(e) if e.code() == HRESULT::from_win32(ERROR_CANCELLED.0) => return Ok(Outcome::Refused),
            Err(e) if [ERROR_FILE_NOT_FOUND, ERROR_PATH_NOT_FOUND].iter().any(|c| e.code() == HRESULT::from_win32(c.0)) => {
                return Err(format!("Its uninstaller is missing: {file}"));
            }
            Err(e) => return Err(format!("Its uninstaller didn't start: {}", e.message())),
        }
    }
    let end = Instant::now() + SETTLE;
    while apps::installed(id) {
        if Instant::now() > end || stop.load(Ordering::Relaxed) {
            return Ok(Outcome::Still);
        }
        sleep(TICK);
    }
    Ok(Outcome::Removed)
}

/// Opens a folder in File Explorer.
pub fn open(folder: &Path) -> Result<(), String> {
    let process = start(&folder.to_string_lossy(), "", 0).map_err(|e| e.message())?;
    unsafe {
        let _ = CloseHandle(process);
    }
    Ok(())
}

fn remove_package(full_name: &str) -> windows::core::Result<()> {
    PackageManager::new()?.RemovePackageAsync(&HSTRING::from(full_name))?.join()?;
    Ok(())
}

/// Starts it the way File Explorer does, so Windows asks for administrator rights if it needs them.
/// The process is empty if something that was already running took over.
fn start(file: &str, args: &str, owner: isize) -> windows::core::Result<HANDLE> {
    let (file, args) = (HSTRING::from(file), HSTRING::from(args));
    let mut info = SHELLEXECUTEINFOW {
        cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
        fMask: SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC | SEE_MASK_FLAG_NO_UI,
        hwnd: HWND(owner as *mut _),
        lpFile: PCWSTR(file.as_ptr()),
        lpParameters: PCWSTR(args.as_ptr()),
        nShow: SW_SHOWNORMAL.0,
        ..Default::default()
    };
    unsafe {
        // Left on for the thread, which is one of a pool.
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        ShellExecuteExW(&mut info)?;
    }
    Ok(info.hProcess)
}

/// Waits until the uninstaller and everything it started have ended: many copy themselves
/// somewhere else, start that and close.
fn wait(id: &str, process: HANDLE, before: HashSet<u32>, stop: &AtomicBool) {
    if process.is_invalid() {
        return;
    }
    let root = unsafe { GetProcessId(process) };
    let mut family = HashSet::from([root]);
    let mut gone: Option<Instant> = None;
    while !stop.load(Ordering::Relaxed) {
        let running = unsafe { WaitForSingleObject(process, 0) } == WAIT_TIMEOUT;
        // After that, so what it started just before it ended is seen.
        let children = follow(&mut family, root, &before, &processes());
        if !running && !children {
            break;
        }
        if apps::installed(id) {
            gone = None;
        } else if gone.get_or_insert_with(Instant::now).elapsed() > LAST_WINDOW {
            break;
        }
        sleep(TICK);
    }
    // Only now, so that no other process can get its number meanwhile.
    unsafe {
        let _ = CloseHandle(process);
    }
}

/// Adds what the family started since last time, and says whether any but `root` still runs.
/// `before` ran already: it can't belong, even if it names a parent with the same number.
fn follow(family: &mut HashSet<u32>, root: u32, before: &HashSet<u32>, now: &[(u32, u32)]) -> bool {
    while let Some((pid, _)) = now.iter().find(|(pid, parent)| !family.contains(pid) && !before.contains(pid) && family.contains(parent)) {
        family.insert(*pid);
    }
    family.retain(|p| *p == root || now.iter().any(|(pid, _)| pid == p));
    family.len() > 1
}

/// Every process with the one that started it.
fn processes() -> Vec<(u32, u32)> {
    let mut all = Vec::new();
    unsafe {
        let Ok(snapshot) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return all };
        let mut e = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
        let mut more = Process32FirstW(snapshot, &mut e);
        while more.is_ok() {
            all.push((e.th32ProcessID, e.th32ParentProcessID));
            more = Process32NextW(snapshot, &mut e);
        }
        let _ = CloseHandle(snapshot);
    }
    all
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows_registry::CURRENT_USER;

    #[test]
    fn follows_an_uninstaller_that_hands_over() {
        let (before, mut family) = (HashSet::from([5]), HashSet::from([10]));
        // 5 is old and only names a parent with the same number.
        assert!(!follow(&mut family, 10, &before, &[(10, 1), (5, 10)]));
        assert!(follow(&mut family, 10, &before, &[(12, 11), (11, 10), (5, 10)]));
        // 11 ended after starting 13.
        assert!(follow(&mut family, 10, &before, &[(13, 11), (5, 10)]));
        assert!(!follow(&mut family, 10, &before, &[(5, 10), (11, 1)]));
    }

    /// A made-up program on the user's list. Its "uninstaller" is a command that only touches it.
    struct Fake(String);
    impl Fake {
        fn new(name: &str, command: &str) -> Fake {
            let key = format!("WAM-test-{}-{name}", std::process::id());
            let path = format!(r"Software\Microsoft\Windows\CurrentVersion\Uninstall\{key}");
            let k = CURRENT_USER.create(&path).unwrap();
            k.set_string("DisplayName", "WAM test").unwrap();
            k.set_string("UninstallString", command.replace("KEY", &format!(r"HKCU\{path}"))).unwrap();
            Fake(key)
        }
        fn uninstall(&self) -> Result<Outcome, String> {
            uninstall(&format!(r"user\{}", self.0), 0, &AtomicBool::new(false))
        }
    }
    impl Drop for Fake {
        fn drop(&mut self) {
            let _ = CURRENT_USER.remove_tree(format!(r"Software\Microsoft\Windows\CurrentVersion\Uninstall\{}", self.0));
        }
    }

    #[test]
    fn says_when_it_is_gone() {
        assert_eq!(Fake::new("gone", "reg.exe delete KEY /f").uninstall(), Ok(Outcome::Removed));
    }

    #[test]
    fn says_when_it_is_still_there() {
        assert_eq!(Fake::new("still", "cmd.exe /c exit").uninstall(), Ok(Outcome::Still));
    }

    #[test]
    fn waits_for_one_that_hands_over() {
        // The first process ends at once; the one it started removes the program 4 seconds later,
        // which is longer than SETTLE.
        let f = Fake::new("hands-over", r#"cmd.exe /c start "" /min cmd /c "ping -n 5 127.0.0.1 >nul & reg delete KEY /f""#);
        assert_eq!(f.uninstall(), Ok(Outcome::Removed));
    }

    #[test]
    fn says_when_the_uninstaller_is_missing() {
        let e = Fake::new("missing", r"C:\not there\uninstall.exe").uninstall().unwrap_err();
        assert!(e.contains(r"C:\not there\uninstall.exe"), "{e}");
    }
}
