use super::files::{component, copy_site, fresh_output, invalid};
use base64::{engine::general_purpose::STANDARD, Engine};
use std::{fs, io, path::Path};
use tempfile::Builder;

#[derive(Clone, Copy)]
pub enum Platform {
    Mac,
    Windows,
    Linux,
}

pub fn platform() -> Platform {
    if cfg!(target_os = "macos") {
        Platform::Mac
    } else if cfg!(target_os = "windows") {
        Platform::Windows
    } else {
        Platform::Linux
    }
}

pub struct Package<'a> {
    pub executable: &'a Path,
    pub directory: &'a Path,
    pub name: &'a str,
    pub config: &'a str,
    pub custom_js: &'a str,
    pub html_path: &'a str,
    pub icon: &'a str,
}

// Publish only a fully prepared tree and never remove an existing application.
pub fn build(input: Package<'_>, platform: Platform) -> io::Result<()> {
    let original = component(input.name)?;
    let name = match platform {
        Platform::Mac => original.strip_suffix(".app").unwrap_or(original),
        Platform::Windows => original.strip_suffix(".exe").unwrap_or(original),
        Platform::Linux => original,
    };
    component(name)?;
    if name.starts_with('.') {
        return Err(invalid("Choose a visible application name"));
    }
    let file_name = match platform {
        Platform::Mac => format!("{name}.app"),
        _ => name.to_string(),
    };
    let output = fresh_output(&input.directory.join(file_name))?;
    let staging = Builder::new().prefix(".pake-build-").tempdir_in(
        output
            .parent()
            .ok_or_else(|| invalid("Missing output parent"))?,
    )?;
    let root = match platform {
        Platform::Mac => staging.path().join("Application.app"),
        _ => staging.path().to_owned(),
    };
    let binary_dir = match platform {
        Platform::Mac => root.join("Contents/MacOS"),
        _ => root.to_owned(),
    };
    let binary_name = match platform {
        Platform::Mac => "PakePlus".to_owned(),
        Platform::Windows => format!("{name}.exe"),
        Platform::Linux => name.to_owned(),
    };
    fs::create_dir_all(&binary_dir)?;
    // macOS treats files under MacOS as nested executable code during signing.
    let cfg = match platform {
        Platform::Mac => root.join("Contents/Resources/config"),
        _ => binary_dir.join("config"),
    };
    fs::create_dir_all(cfg.join("inject"))?;
    if !input.html_path.is_empty() {
        copy_site(Path::new(input.html_path), &cfg.join("www"))?;
    }
    fs::write(cfg.join("inject/custom.js"), input.custom_js)?;
    fs::write(cfg.join("man"), input.config)?;
    if !fs::symlink_metadata(input.executable)?.is_file() {
        return Err(invalid("Missing application binary"));
    }
    fs::copy(input.executable, binary_dir.join(binary_name))?;

    let png = if input.icon.is_empty() {
        None
    } else {
        let image = STANDARD
            .decode(
                input
                    .icon
                    .trim()
                    .trim_start_matches("data:image/png;base64,"),
            )
            .map_err(io::Error::other)?;
        if !image.starts_with(b"\x89PNG\r\n\x1a\n") {
            return Err(invalid("Expected a PNG icon"));
        }
        Some(image)
    };
    if matches!(platform, Platform::Mac) {
        let resources = root.join("Contents/Resources");
        let mut props = plist::Dictionary::new();
        props.insert("CFBundleName".to_string(), name.into());
        props.insert("CFBundleDisplayName".to_string(), name.into());
        props.insert("CFBundleExecutable".to_string(), "PakePlus".into());
        props.insert("CFBundlePackageType".to_string(), "APPL".into());
        props.insert("CFBundleInfoDictionaryVersion".to_string(), "6.0".into());
        props.insert(
            "CFBundleShortVersionString".to_string(),
            env!("CARGO_PKG_VERSION").into(),
        );
        props.insert(
            "CFBundleVersion".to_string(),
            env!("CARGO_PKG_VERSION").into(),
        );
        // Use a stable, portable identifier even for names containing non-ASCII text.
        let suffix = name
            .as_bytes()
            .iter()
            .map(|c| format!("{c:02x}"))
            .collect::<String>();
        if suffix.len() > 220 {
            return Err(invalid("Please choose a shorter application name"));
        }
        props.insert(
            "CFBundleIdentifier".to_string(),
            format!("com.pakeplus.local.p{suffix}").into(),
        );
        props.insert("NSHighResolutionCapable".to_string(), true.into());
        if let Some(image) = png.as_deref() {
            mac_icon(image, &resources)?;
            props.insert("CFBundleIconFile".to_string(), "icon.icns".into());
        } else if let Some(old) = input.executable.parent().and_then(Path::parent) {
            let icon = old.join("Resources/icon.icns");
            if icon.is_file() {
                fs::copy(icon, resources.join("icon.icns"))?;
                props.insert("CFBundleIconFile".to_string(), "icon.icns".into());
            }
        }
        plist::to_file_xml(root.join("Contents/Info.plist"), &props).map_err(io::Error::other)?;
        #[cfg(target_os = "macos")]
        sign_local(&root)?;
    } else if let Some(image) = png {
        fs::write(cfg.join("icon.png"), image)?;
    }
    fresh_output(&output)?;
    fs::rename(root, output)?;
    Ok(())
}

// Local ad-hoc signing binds this copy's new plist and resources. It uses no
// identity, timestamp service or distribution certificate.
#[cfg(target_os = "macos")]
fn sign_local(root: &Path) -> io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    let executable = fs::symlink_metadata(root.join("Contents/MacOS/PakePlus"))?;
    if !executable.is_file() || executable.permissions().mode() & 0o111 == 0 {
        return Err(invalid("Missing executable permissions"));
    }
    for args in [
        &["--force", "--sign", "-", "--timestamp=none"][..],
        &["--verify", "--strict"][..],
    ] {
        let status = std::process::Command::new("/usr/bin/codesign")
            .args(args)
            .arg(root)
            .output()?;
        if !status.status.success() {
            return Err(invalid("Local signing failed. Choose a new folder outside cloud storage and verify your app files."));
        }
    }
    Ok(())
}

#[cfg(target_os = "macos")]
fn mac_icon(png: &[u8], resources: &Path) -> io::Result<()> {
    use std::process::Command;
    let temp = tempfile::tempdir_in(resources)?;
    let icons = temp.path().join("app.iconset");
    fs::create_dir(&icons)?;
    let input = temp.path().join("source.png");
    fs::write(&input, png)?;
    for side in [16, 32, 128, 256, 512] {
        for (scale, suffix) in [(1, ""), (2, "@2x")] {
            let pixels = (side * scale).to_string();
            let output = icons.join(format!("icon_{side}x{side}{suffix}.png"));
            let result = Command::new("/usr/bin/sips")
                .args(["-z", &pixels, &pixels])
                .arg(&input)
                .arg("--out")
                .arg(output)
                .output()?;
            if !result.status.success() {
                return Err(invalid("PNG resize failed"));
            }
        }
    }
    let result = Command::new("/usr/bin/iconutil")
        .args(["-c", "icns"])
        .arg(icons)
        .arg("-o")
        .arg(resources.join("icon.icns"))
        .output()?;
    if !result.status.success() {
        return Err(invalid("Icon conversion failed"));
    }
    Ok(())
}
#[cfg(not(target_os = "macos"))]
fn mac_icon(_: &[u8], _: &Path) -> io::Result<()> {
    Err(invalid("Icon conversion requires macOS"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn packages_contain_selected_site_script_and_binary() -> io::Result<()> {
        let tmp = tempfile::tempdir()?;
        let src = tmp.path().join("input");
        fs::write(&src, b"binary fixture")?;
        let site = tmp.path().join("web");
        fs::create_dir_all(site.join("assets"))?;
        fs::write(site.join("index.html"), "home")?;
        fs::write(site.join("assets/test.js"), "a()")?;
        for (platform, name, base, bin) in [
            (
                Platform::Mac,
                "Test Mac",
                "Test Mac.app/Contents/MacOS",
                "PakePlus",
            ),
            (Platform::Windows, "Test PC", "Test PC", "Test PC.exe"),
            (Platform::Linux, "测试应用", "测试应用", "测试应用"),
        ] {
            let native = cfg!(target_os = "macos") && matches!(platform, Platform::Mac);
            let executable = if native {
                std::env::current_exe()?
            } else {
                src.clone()
            };
            let make = || Package {
                executable: &executable,
                directory: tmp.path(),
                name,
                config: "man",
                custom_js: "test()",
                html_path: site.to_str().unwrap(),
                icon: "",
            };
            build(make(), platform)?;
            let binary = tmp.path().join(base);
            if native {
                assert!(binary.join(bin).is_file());
                assert!(std::process::Command::new("/usr/bin/codesign")
                    .args(["--verify", "--strict"])
                    .arg(tmp.path().join("Test Mac.app"))
                    .status()?
                    .success());
            } else {
                assert_eq!(fs::read(binary.join(bin))?, b"binary fixture");
            }
            let resources = if matches!(platform, Platform::Mac) {
                tmp.path().join("Test Mac.app/Contents/Resources")
            } else {
                binary.clone()
            };
            assert_eq!(
                fs::read(resources.join("config/www/assets/test.js"))?,
                b"a()"
            );
            assert_eq!(
                fs::read(resources.join("config/inject/custom.js"))?,
                b"test()"
            );
            assert_eq!(fs::read(resources.join("config/man"))?, b"man");
            fs::write(binary.join("keep"), "unchanged")?;
            assert!(build(make(), platform).is_err());
            assert_eq!(fs::read(binary.join("keep"))?, b"unchanged");
        }
        let props =
            plist::Value::from_file(tmp.path().join("Test Mac.app/Contents/Info.plist")).unwrap();
        assert_eq!(
            props.as_dictionary().unwrap()["CFBundleDisplayName"].as_string(),
            Some("Test Mac")
        );
        Ok(())
    }

    #[test]
    fn bad_names_missing_inputs_and_icon_failures_leave_no_partial_app() -> io::Result<()> {
        let t = tempfile::tempdir()?;
        let exe = t.path().join("source");
        fs::write(&exe, "file")?;
        for (name, html_path, icon) in [
            ("../out", "", ""),
            (".app", "", ""),
            ("Example", "missing", ""),
            ("Example", "", "invalid"),
            ("Example", "", "bm90IGEgcG5n"),
        ] {
            let job = Package {
                executable: &exe,
                directory: t.path(),
                name,
                config: "man",
                html_path,
                icon,
                custom_js: "",
            };
            assert!(build(job, Platform::Mac).is_err());
            assert_eq!(fs::read_dir(t.path())?.count(), 1);
        }
        Ok(())
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn non_executable_input_cannot_be_published() -> io::Result<()> {
        let t = tempfile::tempdir()?;
        let binary = t.path().join("invalid");
        fs::write(&binary, b"broken")?;
        let job = Package {
            executable: &binary,
            directory: t.path(),
            name: "Bad.app",
            config: "{}",
            custom_js: "",
            html_path: "",
            icon: "",
        };
        assert!(build(job, Platform::Mac).is_err());
        assert_eq!(fs::read_dir(t.path())?.count(), 1);
        Ok(())
    }
    #[cfg(target_os = "macos")]
    #[test]
    fn mac_icon_uses_only_the_private_staging_directory() -> io::Result<()> {
        let dir = tempfile::tempdir()?;
        let icons = dir.path().join("temp.iconset");
        fs::create_dir(&icons)?;
        fs::write(icons.join("keep"), "user data")?;
        mac_icon(include_bytes!("../../icons/128x128.png"), dir.path())?;
        assert_eq!(fs::read(icons.join("keep"))?, b"user data");
        assert!(fs::read(dir.path().join("icon.icns"))?.starts_with(b"icns"));
        assert_eq!(fs::read_dir(dir.path())?.count(), 2);
        Ok(())
    }
}
