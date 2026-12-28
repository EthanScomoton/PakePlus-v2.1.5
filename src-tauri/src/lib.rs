mod command;
use std::sync::{Arc, Mutex};
mod utils;
use command::model::ServerState;
use tauri::menu::*;
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

fn editor_commands() -> impl Fn(tauri::ipc::Invoke<tauri::Wry>) -> bool + Send + Sync {
    tauri::generate_handler![
        command::cmds::preview_from_config,
        command::cmds::open_url,
        command::cmds::reveal_output,
        command::cmds::open_devtools,
        command::cmds::start_server,
        command::cmds::stop_server,
        command::cmds::compress_folder,
        command::cmds::decompress_file,
        command::cmds::download_file,
        command::cmds::notification,
        command::cmds::find_port,
        command::cmds::get_exe_dir,
        command::cmds::build_local,
    ]
}

pub fn run() {
    let handler = editor_commands();
    let result = tauri::Builder::default()
        .manage(Arc::new(Mutex::new(ServerState::default())))
        .menu(|handle| {
            Menu::with_items(
                handle,
                &[
                    #[cfg(target_os = "macos")]
                    &Submenu::with_items(
                        handle,
                        "Edit",
                        true,
                        &[
                            &PredefinedMenuItem::undo(handle, None)?,
                            &PredefinedMenuItem::redo(handle, None)?,
                            &PredefinedMenuItem::cut(handle, None)?,
                            &PredefinedMenuItem::copy(handle, None)?,
                            &PredefinedMenuItem::paste(handle, None)?,
                            &PredefinedMenuItem::select_all(handle, None)?,
                        ],
                    )?,
                ],
            )
        })
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(move |invoke| {
            let caller = invoke.message.webview_ref();
            if caller.label() != "main"
                || !caller.url().is_ok_and(|url| utils::init::is_editor(&url))
            {
                invoke
                    .resolver
                    .reject("This operation is available only in the local editor");
                return true;
            }
            handler(invoke)
        })
        .setup(|app| {
            if let Err(error) = tauri::async_runtime::block_on(async { utils::init::resolve_setup(app) }) {
                let handle = app.handle().clone();
                app.dialog().message(format!("Unable to open this project. Check its config/man file and website.\n{error}"))
                    .title("PakePlus").kind(MessageDialogKind::Error)
                    .show(move |_| handle.exit(1));
            }
            Ok(())
        })
        .run(tauri::generate_context!());
    if let Err(error) = result {
        eprintln!("Unable to run PakePlus: {error}");
        std::process::exit(1);
    }
}
