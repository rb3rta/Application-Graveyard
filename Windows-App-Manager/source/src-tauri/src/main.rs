// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod apps;
mod icons;
mod look;
mod uninstall;

use std::sync::OnceLock;
use std::sync::atomic::{AtomicBool, Ordering};

use tauri::Manager;
use tauri::http::Response;

static SOLID: OnceLock<bool> = OnceLock::new();
/// Set when the user no longer wants to wait for the uninstaller that is open.
static STOP: AtomicBool = AtomicBool::new(false);

/// Runs slow Windows calls off the window's thread.
async fn background<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work).await.map_err(|e| e.to_string())
}

#[tauri::command]
fn accent_color() -> Option<String> {
    look::system_accent()
}

/// Whether the page has to paint its own background, because Windows has no Mica.
#[tauri::command]
fn solid_background() -> bool {
    *SOLID.get().unwrap_or(&true)
}

#[tauri::command]
async fn list_apps() -> Result<apps::AppList, String> {
    background(apps::list).await
}

#[tauri::command]
async fn uninstall_app(window: tauri::WebviewWindow, id: String) -> Result<uninstall::Outcome, String> {
    let owner = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    STOP.store(false, Ordering::Relaxed);
    background(move || uninstall::uninstall(&id, owner, &STOP)).await?
}

#[tauri::command]
fn stop_waiting() {
    STOP.store(true, Ordering::Relaxed);
}

#[tauri::command]
async fn open_folder(id: String) -> Result<(), String> {
    background(move || {
        let folder = apps::folder_of(&id).ok_or("Its folder isn't there any more.")?;
        uninstall::open(&folder)
    })
    .await?
}

fn main() {
    tauri::Builder::default()
        // First, per the plugin docs. A second copy could run two uninstallers at the same time.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        // The apps' icons: wamicon://localhost/<app id>
        .register_asynchronous_uri_scheme_protocol("wamicon", |_ctx, req, reply| {
            let id = urlencoding::decode(req.uri().path().trim_start_matches('/')).map(|s| s.into_owned()).unwrap_or_default();
            tauri::async_runtime::spawn_blocking(move || {
                reply.respond(match icons::png_of(&id) {
                    Some(png) => Response::builder().header("Content-Type", "image/png").header("Cache-Control", "max-age=3600").body(png).unwrap(),
                    None => Response::builder().status(404).body(Vec::new()).unwrap(),
                })
            });
        })
        .setup(|app| {
            let window = app.get_webview_window("main").expect("main window");
            let _ = SOLID.set(window_vibrancy::apply_mica(&window, None).is_err());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![accent_color, solid_background, list_apps, uninstall_app, stop_waiting, open_folder])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
