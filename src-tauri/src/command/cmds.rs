use super::{download, files, model::ServerState, package};
use crate::utils::init::{check_window, validate_project};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use std::{
    env, fs, io,
    net::TcpListener,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use tauri::{
    path::BaseDirectory, utils::config::WindowConfig, AppHandle, Emitter, LogicalSize, Manager,
    Url, WindowEvent,
};

type Servers = Arc<Mutex<ServerState>>;
#[tauri::command]
pub async fn start_server(state: tauri::State<'_, Servers>, path: String) -> Result<u16, String> {
    state
        .lock()
        .map_err(|_| "Server state unavailable")?
        .start(Path::new(&path))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn stop_server(state: tauri::State<'_, Servers>) -> Result<(), String> {
    let task = state.lock().map_err(|_| "Server state unavailable")?.stop();
    if let Some(task) = task {
        task.abort();
        if let Err(e) = task.await {
            if !e.is_cancelled() {
                return Err(e.to_string());
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn preview_from_config(
    handle: AppHandle,
    resize: bool,
    mut config: WindowConfig,
    js_content: String,
    devbug: bool,
    icon_base64: String,
) -> Result<(), String> {
    check_window(&config)?;
    config.label = String::from("PreView");
    config.additional_browser_args = None;
    config.data_directory = None;
    let icon = if icon_base64.is_empty() {
        None
    } else {
        let data = STANDARD
            .decode(
                icon_base64
                    .trim()
                    .trim_start_matches("data:image/png;base64,"),
            )
            .map_err(|e| e.to_string())?;
        Some(
            tauri::image::Image::from_bytes(&data)
                .map_err(|e| e.to_string())?
                .to_owned(),
        )
    };
    let previous = handle.get_webview_window(&config.label);
    if let (Some(old), true) = (&previous, resize) {
        return old
            .set_size(LogicalSize::new(config.width, config.height))
            .map_err(|e| e.to_string());
    }
    // A replaced preview must not stop the next preview's server on destruction.
    let generation = {
        let shared = handle.state::<Servers>();
        let mut state = shared.lock().map_err(|_| "Server state unavailable")?;
        state.preview_generation = state.preview_generation.wrapping_add(1);
        state.preview_generation
    };
    if let Some(old) = previous {
        old.close().map_err(|e| e.to_string())?;
        tokio::time::timeout(Duration::from_secs(2), async {
            while handle.get_webview_window(&config.label).is_some() {
                tokio::time::sleep(Duration::from_millis(20)).await;
            }
        })
        .await
        .map_err(|_| "Preview is still closing")?;
    }
    let preview = tauri::WebviewWindowBuilder::from_config(&handle, &config)
        .map_err(|e| e.to_string())?
        .initialization_script(js_content)
        .on_navigation(download::web_address)
        .build()
        .map_err(|e| e.to_string())?;
    if let Some(icon) = icon {
        preview.set_icon(icon).map_err(|e| e.to_string())?;
    }
    if devbug {
        preview.open_devtools();
    }
    preview.on_window_event(move |event| {
        if matches!(event, WindowEvent::Destroyed) {
            let shared = handle.state::<Servers>();
            if let Ok(mut state) = shared.lock() {
                if state.preview_generation == generation {
                    if let Some(server) = state.stop() {
                        server.abort();
                    }
                    let _ = handle.emit_to("main", "stop_server", "0");
                }
            };
        }
    });
    Ok(())
}

#[tauri::command]
pub async fn open_url(url: String) -> Result<(), String> {
    let address = Url::parse(&url).map_err(|e| e.to_string())?;
    if !download::web_address(&address) {
        return Err("Only HTTP(S) links are supported".into());
    }
    open::that(address.as_str()).map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn reveal_output(app: AppHandle, directory: String) -> Result<(), String> {
    use tauri_plugin_fs::FsExt;
    let folder = files::directory(Path::new(&directory)).map_err(|e| e.to_string())?;
    let downloads = app
        .path()
        .download_dir()
        .and_then(|p| Ok(p.canonicalize()?));
    if !app.fs_scope().is_allowed(&folder) && downloads.as_ref().ok() != Some(&folder) {
        return Err("Choose the output directory first".into());
    }
    #[cfg(target_os = "macos")]
    {
        let status = std::process::Command::new("/usr/bin/open")
            .arg("-R")
            .arg(&folder)
            .status()
            .map_err(|e| e.to_string())?;
        if !status.success() {
            return Err("Cannot reveal folder".into());
        }
        Ok(())
    }
    #[cfg(not(target_os = "macos"))]
    open::that(folder).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn open_devtools(handle: AppHandle) -> Result<(), String> {
    if !cfg!(debug_assertions) {
        return Err("Developer tools require a debug build".into());
    }
    handle
        .get_webview_window("main")
        .ok_or("Editor not found")?
        .open_devtools();
    Ok(())
}

#[tauri::command]
pub async fn compress_folder(source: String, destination: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        files::zip_folder(Path::new(&source), Path::new(&destination))
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn decompress_file(source: String, destination: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        files::unpack_to_folder(Path::new(&source), Path::new(&destination))
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadProgress<'a> {
    file_id: &'a str,
    downloaded: u64,
    total: u64,
}

#[tauri::command]
pub async fn download_file(
    app: AppHandle,
    url: String,
    save_path: String,
    file_id: String,
) -> Result<(), String> {
    let address = Url::parse(&url).map_err(|e| e.to_string())?;
    let output = if save_path.is_empty() {
        app.path()
            .resolve(download::filename(&address)?, BaseDirectory::Download)
            .map_err(|e| e.to_string())?
    } else {
        PathBuf::from(save_path)
    };
    download::save(address, &output, |downloaded, total| {
        let _ = app.emit(
            "download_progress",
            DownloadProgress {
                file_id: &file_id,
                downloaded,
                total,
            },
        );
    })
    .await
}

#[derive(serde::Deserialize)]
pub struct NotificationParams {
    title: String,
    body: String,
    #[serde(default)]
    icon: String,
}
#[tauri::command]
pub async fn notification(app: AppHandle, params: NotificationParams) -> Result<(), String> {
    let app_id = app.config().identifier.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut message = notify_rust::Notification::new();
        #[cfg(target_os = "macos")]
        let _ = notify_rust::set_application(&app_id);
        #[cfg(target_os = "windows")]
        message.app_id(&app_id);
        #[cfg(not(any(target_os = "windows", target_os = "macos")))]
        let _ = app_id;
        if params.icon.is_empty() {
            message.auto_icon();
        } else {
            message.icon(&params.icon);
        }
        message
            .summary(&params.title)
            .body(&params.body)
            .show()
            .map(|_| ())
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn get_exe_dir(parent: bool) -> Result<String, String> {
    let exe = env::current_exe().map_err(|e| e.to_string())?;
    let path = if parent {
        exe.parent().ok_or("No application directory")?
    } else {
        &exe
    };
    path.to_str()
        .map(String::from)
        .ok_or_else(|| "Invalid application path".into())
}

pub fn load_man(dir: &Path) -> io::Result<Option<String>> {
    let data = match fs::read_to_string(dir.join("config/man")) {
        Ok(data) => data,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error),
    };
    let bytes = STANDARD.decode(data.trim()).map_err(io::Error::other)?;
    Ok(Some(String::from_utf8(bytes).map_err(io::Error::other)?))
}

#[tauri::command]
pub fn find_port() -> Result<u16, String> {
    TcpListener::bind("127.0.0.1:0")
        .and_then(|s| s.local_addr())
        .map(|addr| addr.port())
        .map_err(|e| e.to_string())
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub async fn build_local(
    handle: AppHandle,
    target_dir: String,
    project_name: String,
    exe_name: String,
    mut config: WindowConfig,
    base64_png: String,
    debug: bool,
    custom_js: String,
    html_path: String,
) -> Result<(), String> {
    validate_project(&project_name)?;
    files::component(&exe_name).map_err(|e| e.to_string())?;
    if !html_path.is_empty() {
        // The editor sends a descriptive label instead of a URL for local folders.
        config.url = tauri::WebviewUrl::External(
            Url::parse("http://127.0.0.1/").map_err(|e| e.to_string())?,
        );
    }
    check_window(&config)?;
    config.additional_browser_args = None;
    config.data_directory = None;
    let _ = handle.emit("local-progress", "10");
    let mut metadata: serde_json::Value =
        serde_json::from_str(include_str!("../../data/man.json")).map_err(|e| e.to_string())?;
    metadata["window"] = serde_json::to_value(config).map_err(|e| e.to_string())?;
    metadata["debug"] = debug.into();
    metadata["name"] = project_name.into();
    metadata["version"] = env!("CARGO_PKG_VERSION").into();
    #[cfg(target_os = "windows")]
    {
        metadata["icon"] = base64_png
            .trim_start_matches("data:image/png;base64,")
            .into();
    }
    let config = STANDARD.encode(metadata.to_string());
    let _ = handle.emit("local-progress", "40");
    tauri::async_runtime::spawn_blocking(move || {
        let exe = env::current_exe()?;
        package::build(
            package::Package {
                executable: &exe,
                directory: Path::new(&target_dir),
                name: &exe_name,
                config: &config,
                custom_js: &custom_js,
                html_path: &html_path,
                icon: &base64_png,
            },
            package::platform(),
        )
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())?;
    let _ = handle.emit("local-progress", "100");
    Ok(())
}
