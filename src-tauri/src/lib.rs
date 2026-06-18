// ============================================================================
// Trap Quest — Tauri main library
// ----------------------------------------------------------------------------
// Hosts the WebView2 window and exposes native commands to the JS frontend.
// Includes stubs for Steam integration (achievements + cloud sync) that get
// wired up automatically when `steam_api64.dll` is present next to the exe.
// ============================================================================

// Steamworks feature flag — disabled by default because the `steamworks` crate
// requires the Steam SDK at build time. Enable with `--features steam` once
// you've installed the SDK locally. The JS layer always probes for Steam
// availability at runtime and gracefully degrades to localStorage-only mode.
// To enable, uncomment the `steamworks` dependency in Cargo.toml and the
// `#[cfg(feature = "steam")]` blocks below.

#[cfg(feature = "steam")]
use steamworks::Client as SteamClient;

use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use tauri::{Manager, State};

// ---------------------------------------------------------------------------
// App state — holds the Steam client (if available) behind a Mutex so all
// commands can safely access it from Tauri's command thread.
// ---------------------------------------------------------------------------
pub struct AppState {
    #[cfg(feature = "steam")]
    pub steam: Option<Mutex<SteamClient>>,
    #[cfg(feature = "steam")]
    pub steam_cb: Option<Mutex<steamworks::CallbackHandle>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            #[cfg(feature = "steam")]
            steam: None,
            #[cfg(feature = "steam")]
            steam_cb: None,
        }
    }
}

// ---------------------------------------------------------------------------
// Commands exposed to the JS frontend via `invoke('command_name', ...)`
// ---------------------------------------------------------------------------

/// Returns true if Steam is initialised and available for this session.
/// The JS layer uses this to decide whether to use Steam Cloud or fall back
/// to localStorage for save data.
#[tauri::command]
fn steam_is_available(state: State<'_, AppState>) -> bool {
    #[cfg(feature = "steam")]
    {
        state.steam.is_some()
    }
    #[cfg(not(feature = "steam"))]
    {
        let _ = state;
        false
    }
}

/// Unlock a Steam achievement by its API ID (configured in Steamworks partner backend).
/// Silently no-ops if Steam is not available.
#[tauri::command]
fn steam_unlock_achievement(id: String, state: State<'_, AppState>) -> bool {
    #[cfg(feature = "steam")]
    {
        if let Some(steam_mutex) = &state.steam {
            if let Ok(client) = steam_mutex.lock() {
                let stats = client.user_stats();
                stats.set_achievement(&id).ok();
                stats.store_stats().ok();
                return true;
            }
        }
        false
    }
    #[cfg(not(feature = "steam"))]
    {
        let _ = (id, state);
        false
    }
}

/// Read a Steam Cloud file. Returns None if not present or Steam unavailable.
#[tauri::command]
fn steam_cloud_read(path: String, state: State<'_, AppState>) -> Option<String> {
    #[cfg(feature = "steam")]
    {
        if let Some(steam_mutex) = &state.steam {
            if let Ok(client) = steam_mutex.lock() {
                let remote_storage = client.remote_storage();
                if let Some(file) = remote_storage.file(&path) {
                    if let Ok(content) = file.read() {
                        return Some(content);
                    }
                }
            }
        }
        None
    }
    #[cfg(not(feature = "steam"))]
    {
        let _ = (path, state);
        None
    }
}

/// Write a Steam Cloud file. Returns true on success.
#[tauri::command]
fn steam_cloud_write(path: String, content: String, state: State<'_, AppState>) -> bool {
    #[cfg(feature = "steam")]
    {
        if let Some(steam_mutex) = &state.steam {
            if let Ok(client) = steam_mutex.lock() {
                let remote_storage = client.remote_storage();
                if let Some(file) = remote_storage.file(&path) {
                    if file.write(&content).is_ok() {
                        return true;
                    }
                }
            }
        }
        false
    }
    #[cfg(not(feature = "steam"))]
    {
        let _ = (path, content, state);
        false
    }
}

/// Get the path where the app should store its save data when not using Steam Cloud.
/// On Windows this is %APPDATA%/com.trapquest.game/saves/.
#[tauri::command]
fn get_save_data_path(app: tauri::AppHandle) -> String {
    let dir = app.path().app_data_dir().unwrap_or_else(|_| std::path::PathBuf::from("."));
    let save_dir = dir.join("saves");
    std::fs::create_dir_all(&save_dir).ok();
    save_dir.to_string_lossy().into_owned()
}

// ---------------------------------------------------------------------------
// App entry point
// ---------------------------------------------------------------------------
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut state = AppState::default();

    // Initialise Steam client if the steam_api64.dll is available.
    // We wrap this in a no-op when the `steam` feature is disabled.
    #[cfg(feature = "steam")]
    {
        match steamworks::init() {
            Ok((client, callback_handle)) => {
                state.steam = Some(Mutex::new(client));
                state.steam_cb = Some(Mutex::new(callback_handle));
                println!("[trap-quest] Steam initialised successfully.");
            }
            Err(e) => {
                println!("[trap-quest] Steam not available ({}). Falling back to localStorage.", e);
            }
        }
    }
    #[cfg(not(feature = "steam"))]
    {
        println!("[trap-quest] Built without Steam support. Using localStorage only.");
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            steam_is_available,
            steam_unlock_achievement,
            steam_cloud_read,
            steam_cloud_write,
            get_save_data_path,
        ])
        .setup(|_app| {
            #[cfg(debug_assertions)]
            {
                let main_window = _app.get_webview_window("main").unwrap();
                main_window.open_devtools();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
