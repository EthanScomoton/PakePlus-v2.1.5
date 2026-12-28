use crate::command::{cmds::load_man, download::web_address, files::component, server};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{env, error::Error, fs, io};
use tauri::{utils::config::WindowConfig, App, Url, WebviewUrl, WindowEvent};
use tauri_plugin_store::StoreExt;

#[derive(Debug, Deserialize)]
struct Man {
    name: String,
    window: WindowConfig,
    #[serde(default)]
    debug: bool,
    #[cfg(windows)]
    #[serde(default)]
    icon: String,
}

pub fn validate_project(name: &str) -> Result<(), String> {
    component(name).map_err(|e| e.to_string())?;
    if name.starts_with('.') || name.eq_ignore_ascii_case("app_data") {
        return Err("Choose a distinct project name".into());
    }
    Ok(())
}

pub fn check_window(config: &WindowConfig) -> Result<(), String> {
    if !valid_size(config.width, config.height) {
        return Err("Invalid window dimensions".into());
    }
    match &config.url {
        WebviewUrl::External(url) if web_address(url) => Ok(()),
        _ => Err("Expected an HTTP(S) page".into()),
    }
}

fn valid_size(w: f64, h: f64) -> bool {
    [w, h]
        .iter()
        .all(|value| value.is_finite() && *value > 0.0 && *value <= 32768.0)
}

fn read_pair(data: Option<Value>, x: &str, y: &str) -> Option<(f64, f64)> {
    let data = data?;
    let (a, b) = (data.get(x)?.as_f64()?, data.get(y)?.as_f64()?);
    (a.is_finite() && b.is_finite()).then_some((a, b))
}

pub fn is_editor(url: &Url) -> bool {
    if !url.username().is_empty() || url.password().is_some() {
        return false;
    }
    let origin = (url.scheme(), url.host_str(), url.port());
    matches!(
        origin,
        ("tauri", Some("localhost"), None) | ("http" | "https", Some("tauri.localhost"), None)
    ) || (cfg!(debug_assertions) && origin == ("http", Some("127.0.0.1"), Some(1420)))
}

fn editor_path(args: Vec<String>) -> String {
    let mut path = "index.html".to_string();
    if !args.is_empty() {
        let param = STANDARD.encode(args.join("|"));
        let query = tauri::Url::parse("http://localhost/")
            .map(|mut u| {
                u.query_pairs_mut().append_pair("args", &param);
                u.query().unwrap_or_default().to_owned()
            })
            .unwrap_or_default();
        path.push('?');
        path.push_str(&query);
    }
    path
}

// StoreBuilder ignores a failed load and can later save an empty map over the file.
// Leave malformed, unreadable and linked files completely untouched.
fn store_usable(path: &std::path::Path) -> bool {
    match fs::symlink_metadata(path) {
        Err(error) => error.kind() == io::ErrorKind::NotFound,
        Ok(meta) if meta.is_file() => fs::File::open(path)
            .ok()
            .and_then(|file| {
                serde_json::from_reader::<_, serde_json::Map<String, Value>>(file).ok()
            })
            .is_some(),
        _ => false,
    }
}

fn project_dir(binary_dir: &std::path::Path) -> io::Result<std::path::PathBuf> {
    if binary_dir.ends_with("Contents/MacOS") {
        let resources = binary_dir.with_file_name("Resources");
        if resources.join("config").try_exists()? {
            if !resources.join("config/man").is_file() {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    "Missing project metadata",
                ));
            }
            return Ok(resources);
        }
    }
    // Existing local apps kept config next to the executable on every platform.
    Ok(binary_dir.to_owned())
}

pub fn resolve_setup(app: &mut App) -> Result<(), Box<dyn Error>> {
    let exe = env::current_exe()?;
    let base = project_dir(exe.parent().ok_or("No executable directory")?)?;
    let mut custom = String::new();
    let mut store_name = "app_data.json".to_string();
    #[cfg(windows)]
    let mut icon = None;
    let packaged = load_man(&base)?;
    let mut config = if let Some(metadata) = packaged {
        let man: Man = serde_json::from_str(&metadata)?;
        validate_project(&man.name)?;
        store_name = format!("{}.json", man.name);
        let mut cfg = man.window;
        cfg.label = "site".into();
        cfg.additional_browser_args = None;
        cfg.data_directory = None;
        let www = base.join("config/www");
        if www.try_exists()? {
            let (port, _server) = server::start(&www)?;
            cfg.url = WebviewUrl::External(Url::parse(&format!("http://127.0.0.1:{port}/"))?);
        }
        check_window(&cfg)?;
        match fs::read_to_string(base.join("config/inject/custom.js")) {
            Ok(data) => custom = data,
            Err(e) if e.kind() == io::ErrorKind::NotFound => (),
            Err(e) => return Err(e.into()),
        }
        if man.debug {
            custom.push_str(
                "\n;if (window.VConsole) { window.__pakeConsole = new window.VConsole(); }",
            );
        }
        #[cfg(windows)]
        if !man.icon.is_empty() {
            icon = Some(
                tauri::image::Image::from_bytes(&STANDARD.decode(man.icon.trim())?)?.to_owned(),
            );
        }
        cfg
    } else {
        let args = env::args_os()
            .skip(1)
            .map(|s| s.to_string_lossy().into_owned())
            .collect();
        serde_json::from_value(
            json!({"label":"main","title":"PakePlus","url":editor_path(args),"width":1024,"height":720}),
        )?
    };
    config.visible = false;
    let editor = config.label == "main";
    let window = tauri::WebviewWindowBuilder::from_config(app, &config)?
        .on_navigation(move |url| {
            if editor {
                is_editor(url)
            } else {
                web_address(url)
            }
        })
        .initialization_script(custom)
        .build()?;
    #[cfg(windows)]
    if let Some(image) = icon {
        window.set_icon(image)?;
    }

    let store = tauri_plugin_store::resolve_store_path(app.handle(), &store_name)
        .ok()
        .filter(|path| store_usable(path))
        .and_then(|_| app.store(store_name).ok());
    let Some(store) = store else {
        eprintln!("Layout was not loaded. Check app data before saving a new layout.");
        window.set_title(&format!("{} — Layout not saved", config.title))?;
        window.center()?;
        window.show()?;
        window.set_focus()?;
        return Ok(());
    };
    let size =
        read_pair(store.get("window_size"), "width", "height").filter(|&(w, h)| valid_size(w, h));
    let position = read_pair(store.get("window_position"), "x", "y");
    let visible = position.filter(|&(x, y)| {
        window.available_monitors().is_ok_and(|screens| {
            screens.iter().any(|screen| {
                let p = screen.position();
                let s = screen.size();
                x >= p.x as f64
                    && x < p.x as f64 + s.width as f64
                    && y >= p.y as f64
                    && y < p.y as f64 + s.height as f64
            })
        })
    });
    if config.fullscreen
        || store
            .get("fullscreen")
            .and_then(|s| s.as_bool())
            .unwrap_or(false)
    {
        window.set_fullscreen(true)?;
    } else if config.maximized
        || store
            .get("maximized")
            .and_then(|s| s.as_bool())
            .unwrap_or(false)
    {
        window.maximize()?;
    } else {
        if let Some((width, height)) = size {
            window.set_size(tauri::PhysicalSize::new(width, height))?;
        }
        if let Some((x, y)) = visible.filter(|_| !config.center) {
            window.set_position(tauri::PhysicalPosition::new(x, y))?;
        } else {
            window.center()?;
        }
    }
    let current = window.clone();
    window.on_window_event(move |event| match event {
        WindowEvent::Resized(s) if !current.is_minimized().unwrap_or(false) => {
            let maximized = current.is_maximized().unwrap_or(false);
            let fullscreen = current.is_fullscreen().unwrap_or(false);
            store.set("maximized", json!(maximized));
            store.set("fullscreen", json!(fullscreen));
            if !maximized && !fullscreen && s.width > 0 && s.height > 0 {
                store.set("window_size", json!({"width":s.width,"height":s.height}));
            }
        }
        WindowEvent::Moved(p)
            if !current.is_minimized().unwrap_or(false)
                && !current.is_maximized().unwrap_or(false)
                && !current.is_fullscreen().unwrap_or(false) =>
        {
            store.set("window_position", json!({"x":p.x,"y":p.y}));
        }
        _ => {}
    });
    window.show()?;
    window.set_focus()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn invalid_layout_files_are_never_opened_for_writing() {
        let t = tempfile::tempdir().unwrap();
        let path = t.path().join("layout.json");
        assert!(store_usable(&path));
        assert!(!store_usable(t.path()));
        for source in ["", "{", "[]", "null", "1"] {
            fs::write(&path, source).unwrap();
            assert!(!store_usable(&path));
            assert_eq!(fs::read_to_string(&path).unwrap(), source);
        }
        fs::write(&path, r#"{"fullscreen":false}"#).unwrap();
        assert!(store_usable(&path));
        #[cfg(unix)]
        {
            let link = t.path().join("link");
            std::os::unix::fs::symlink(&path, &link).unwrap();
            assert!(!store_usable(&link));
        }
    }
    #[test]
    fn stored_state_has_to_be_numeric_and_usable() {
        for invalid in [
            json!(null),
            json!(false),
            json!({"width":"123"}),
            json!({"height":1}),
        ] {
            assert!(read_pair(Some(invalid), "width", "height").is_none());
        }
        assert_eq!(
            read_pair(Some(json!({"x":-12,"y":0})), "x", "y"),
            Some((-12., 0.))
        );
        for size in [0., -1., 32769., f64::INFINITY, f64::NAN] {
            assert!(!valid_size(size, 600.));
        }
        assert!(valid_size(1., 32768.));
    }
    #[test]
    fn editor_is_not_a_remote_site() {
        for input in [
            "https://example.org/",
            "http://127.0.0.1:1421/",
            "file:///tmp/index.html",
            "https://tauri.localhost.example/",
        ] {
            assert!(!is_editor(&Url::parse(input).unwrap()));
        }
        assert!(is_editor(
            &Url::parse("tauri://localhost/index.html").unwrap()
        ));
        assert_eq!(
            is_editor(&Url::parse("http://127.0.0.1:1420/").unwrap()),
            cfg!(debug_assertions)
        );
        assert!(validate_project("../name").is_err());
        assert!(validate_project("app_data").is_err());
        assert!(validate_project("演示 1").is_ok());
    }
    #[test]
    fn startup_parameters_roundtrip() {
        assert_eq!(editor_path(vec![]), "index.html");
        let path = editor_path(vec!["中文?x".into(), "a&b".into()]);
        let url = Url::parse(&format!("http://localhost/{path}")).unwrap();
        let (key, value) = url.query_pairs().next().unwrap();
        assert_eq!(key, "args");
        assert_eq!(
            STANDARD.decode(value.as_bytes()).unwrap(),
            "中文?x|a&b".as_bytes()
        );
    }
    #[test]
    fn both_legacy_and_signed_app_layouts_are_understood() -> io::Result<()> {
        let t = tempfile::tempdir()?;
        let binary = t.path().join("Example.app/Contents/MacOS");
        let resources = binary.with_file_name("Resources");
        fs::create_dir_all(binary.join("config"))?;
        fs::write(binary.join("config/man"), "old")?;
        assert_eq!(project_dir(&binary)?, binary);
        fs::create_dir_all(resources.join("config"))?;
        assert!(project_dir(&binary).is_err());
        fs::write(resources.join("config/man"), "new")?;
        assert_eq!(project_dir(&binary)?, resources);
        Ok(())
    }
    #[test]
    fn missing_and_malformed_man_are_distinct() {
        let t = tempfile::tempdir().unwrap();
        assert!(load_man(t.path()).unwrap().is_none());
        fs::create_dir(t.path().join("config")).unwrap();
        fs::write(t.path().join("config/man"), b"???").unwrap();
        assert!(load_man(t.path()).is_err());
        fs::write(
            t.path().join("config/man"),
            STANDARD.encode(include_str!("../../data/man.json")),
        )
        .unwrap();
        let cfg: Man = serde_json::from_str(&load_man(t.path()).unwrap().unwrap()).unwrap();
        assert_eq!(cfg.name, "TauriMan");
        assert!(check_window(&cfg.window).is_ok());
    }
}
