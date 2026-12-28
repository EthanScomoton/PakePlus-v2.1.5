use std::{
    fs::{self, File, OpenOptions},
    io::{self, Read},
    path::{Component, Path, PathBuf},
};
use tempfile::{Builder, NamedTempFile};
use walkdir::WalkDir;
use zip::{write::SimpleFileOptions, CompressionMethod, ZipArchive, ZipWriter};

pub fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message)
}

pub fn component(name: &str) -> io::Result<&str> {
    if name.trim().is_empty()
        || name
            .chars()
            .any(|c| c.is_control() || r#"\/:*?"<>|"#.contains(c))
        || name.ends_with(['.', ' '])
        || !matches!(
            Path::new(name).components().next(),
            Some(Component::Normal(_))
        )
    {
        return Err(invalid("Expected a single portable file name"));
    }
    let stem = name.split('.').next().unwrap_or("").to_ascii_uppercase();
    if matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (stem.len() == 4
            && (stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.as_bytes()[3].is_ascii_digit())
    {
        return Err(invalid("Reserved file name"));
    }
    Ok(name)
}

pub fn directory(path: &Path) -> io::Result<PathBuf> {
    if !fs::symlink_metadata(path)?.is_dir() {
        return Err(invalid("Select a real directory"));
    }
    path.canonicalize()
}

pub fn fresh_output(target: &Path) -> io::Result<PathBuf> {
    let name = target
        .file_name()
        .and_then(|s| s.to_str())
        .ok_or_else(|| invalid("Missing file name"))?;
    component(name)?;
    let parent = target
        .parent()
        .filter(|s| !s.as_os_str().is_empty())
        .unwrap_or(Path::new("."));
    let dest = directory(parent)?.join(name);
    if dest.try_exists()? || dest.is_symlink() {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "Destination exists. Choose a new name",
        ));
    }
    Ok(dest)
}

fn visit(source: &Path) -> impl Iterator<Item = io::Result<walkdir::DirEntry>> {
    WalkDir::new(source)
        .min_depth(1)
        .follow_links(false)
        .sort_by_file_name()
        .into_iter()
        .map(|item| {
            let entry = item?;
            if !entry.file_type().is_file() && !entry.file_type().is_dir() {
                return Err(invalid("Linked or special files cannot be packaged"));
            }
            component(
                entry
                    .file_name()
                    .to_str()
                    .ok_or_else(|| invalid("Invalid UTF-8 file name"))?,
            )?;
            Ok(entry)
        })
}

pub fn validate_site(source: &Path) -> io::Result<PathBuf> {
    let src = directory(source)?;
    let index = src.join("index.html");
    if !fs::symlink_metadata(&index).is_ok_and(|m| m.is_file() && m.len() > 0) {
        return Err(invalid("Select a site with a nonempty index.html"));
    }
    for entry in visit(&src) {
        let item = entry?;
        let name = item.file_name().to_string_lossy().to_ascii_lowercase();
        if name.starts_with('.')
            || name == "node_modules"
            || [".key", ".pem", ".jks", ".keystore", ".p12", ".pfx"]
                .iter()
                .any(|ext| name.ends_with(ext))
        {
            return Err(invalid(
                "Select a built site without hidden files, dependencies or signing material",
            ));
        }
    }
    Ok(src)
}

pub fn copy_site(source: &Path, target: &Path) -> io::Result<()> {
    let src = validate_site(source)?;
    let output = fresh_output(target)?;
    if output.starts_with(&src) {
        return Err(invalid("The output cannot be inside the website"));
    }
    fs::create_dir(&output)?;
    for item in visit(&src) {
        let entry = item?;
        let dest = output.join(entry.path().strip_prefix(&src).map_err(io::Error::other)?);
        if entry.file_type().is_dir() {
            fs::create_dir(dest)?;
        } else {
            let mut output = File::create_new(dest)?;
            io::copy(&mut File::open(entry.path())?, &mut output)?;
        }
    }
    Ok(())
}

pub fn zip_folder(source: &Path, target: &Path) -> io::Result<()> {
    let src = directory(source)?;
    let dest = fresh_output(target)?;
    if dest.starts_with(&src) {
        return Err(invalid("Place the archive outside its source"));
    }
    let mut temp = NamedTempFile::new_in(
        dest.parent()
            .ok_or_else(|| invalid("No parent directory"))?,
    )?;
    let mut zip = ZipWriter::new(temp.as_file_mut());
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    for item in visit(&src) {
        let entry = item?;
        let relative = entry.path().strip_prefix(&src).map_err(io::Error::other)?;
        let name = relative
            .to_str()
            .ok_or_else(|| invalid("Invalid UTF-8 archive path"))?
            .replace('\\', "/");
        if entry.file_type().is_dir() {
            zip.add_directory(name, options)?;
        } else {
            zip.start_file(name, options)?;
            io::copy(&mut File::open(entry.path())?, &mut zip)?;
        }
    }
    zip.finish()?.sync_all()?;
    temp.persist_noclobber(dest).map_err(|e| e.error)?;
    Ok(())
}

// The editor's directory picker always returns an existing parent folder.
pub fn unpack_to_folder(source: &Path, parent: &Path) -> io::Result<()> {
    let dir = directory(parent)?;
    let stem = source
        .file_stem()
        .and_then(|s| s.to_str())
        .ok_or_else(|| invalid("Missing archive name"))?;
    unzip_file(source, &dir.join(component(stem)?))
}

// Decompress only into a new, isolated tree. Never reuse an existing directory.
pub fn unzip_file(source: &Path, target: &Path) -> io::Result<()> {
    extract(source, target, 100_000, 4 * 1024 * 1024 * 1024)
}

fn extract(source: &Path, target: &Path, max_entries: usize, max_bytes: u64) -> io::Result<()> {
    let output = fresh_output(target)?;
    let mut archive = ZipArchive::new(File::open(source)?)?;
    if archive.len() > max_entries {
        return Err(invalid("Archive contains too many entries"));
    }
    let tmp = Builder::new()
        .prefix(".pake-unpack-")
        .tempdir_in(output.parent().ok_or_else(|| invalid("No parent"))?)?;
    let mut remaining = max_bytes;
    for i in 0..archive.len() {
        let mut input = archive.by_index(i)?;
        let filename = input.name()?;
        let name = filename.strip_suffix('/').unwrap_or(&filename);
        if input.is_symlink()
            || input.enclosed_name().is_none()
            || name.split('/').any(|s| component(s).is_err())
        {
            return Err(invalid("Unsupported ZIP entry"));
        }
        let dest = tmp.path().join(name);
        if input.is_dir() {
            fs::create_dir_all(dest)?;
            continue;
        }
        if input.size() > remaining {
            return Err(invalid("Archive is too large"));
        }
        fs::create_dir_all(dest.parent().ok_or_else(|| invalid("Missing parent"))?)?;
        let mut file = OpenOptions::new().write(true).create_new(true).open(dest)?;
        let expected = input.size();
        let copied = io::copy(&mut input.by_ref().take(remaining + 1), &mut file)?;
        if copied != expected || copied > remaining {
            return Err(invalid("ZIP entry size mismatch"));
        }
        remaining -= copied;
    }
    fresh_output(&output)?;
    fs::rename(tmp.path(), output)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use tempfile::tempdir;
    #[test]
    fn unicode_roundtrip_preserves_bytes_and_empty_subfolders() -> io::Result<()> {
        let t = tempdir()?;
        let src = t.path().join("源文件");
        fs::create_dir_all(src.join("子目录/empty"))?;
        fs::write(src.join("子目录/demo.txt"), b"test\0data")?;
        let archive = t.path().join("data.zip");
        zip_folder(&src, &archive)?;
        let selected = t.path().join("chosen");
        fs::create_dir(&selected)?;
        unpack_to_folder(&archive, &selected)?;
        assert_eq!(
            fs::read(selected.join("data/子目录/demo.txt"))?,
            b"test\0data"
        );
        assert!(unpack_to_folder(&archive, &selected).is_err());
        let output = t.path().join("out");
        unzip_file(&archive, &output)?;
        assert_eq!(fs::read(output.join("子目录/demo.txt"))?, b"test\0data");
        assert!(output.join("子目录/empty").is_dir());
        assert!(unzip_file(&archive, &output).is_err());
        assert!(zip_folder(&src, &archive).is_err());
        assert!(zip_folder(&src, &src.join("recursive.zip")).is_err());
        assert_eq!(fs::read(output.join("子目录/demo.txt"))?, b"test\0data");
        Ok(())
    }
    #[test]
    fn archive_boundaries_do_not_publish_partial_files() -> io::Result<()> {
        let t = tempdir()?;
        let src = t.path().join("a.zip");
        let mut writer = ZipWriter::new(File::create(&src)?);
        for name in ["one", "two"] {
            writer.start_file(name, SimpleFileOptions::default())?;
            writer.write_all(b"12")?;
        }
        writer.finish()?;
        let out = t.path().join("out");
        assert!(extract(&src, &out, 1, 8).is_err());
        assert!(extract(&src, &out, 2, 3).is_err());
        assert!(!out.exists());
        extract(&src, &out, 2, 4)?;
        extract(&src, &t.path().join("above"), 3, 5)?;
        Ok(())
    }
    #[test]
    fn unsupported_entries_and_links_are_not_copied() -> io::Result<()> {
        let t = tempdir()?;
        let src = t.path().join("bad.zip");
        let mut writer = ZipWriter::new(File::create(&src)?);
        writer.start_file("ok", SimpleFileOptions::default())?;
        writer.write_all(b"ok")?;
        writer.start_file("../outside", SimpleFileOptions::default())?;
        writer.finish()?;
        assert!(unzip_file(&src, &t.path().join("out")).is_err());
        assert!(!t.path().join("outside").exists());
        assert!(!t.path().join("out").exists());
        assert_eq!(fs::read_dir(t.path())?.count(), 1);
        #[cfg(unix)]
        {
            let srcdir = t.path().join("linked");
            fs::create_dir(&srcdir)?;
            std::os::unix::fs::symlink(&src, srcdir.join("alias"))?;
            assert!(zip_folder(&srcdir, &t.path().join("archive.zip")).is_err());
            assert!(!t.path().join("archive.zip").exists());
        }
        Ok(())
    }
    #[test]
    fn site_and_package_names_are_checked() -> io::Result<()> {
        for name in [
            ".",
            "..",
            "..\\out",
            "a/b",
            "NUL",
            "COM1.txt",
            "x:1",
            "x.",
            "  ",
            "bad\nname",
        ] {
            assert!(component(name).is_err(), "{name}");
        }
        assert_eq!(component("示例 2")?, "示例 2");
        let t = tempdir()?;
        let site = t.path().join("site");
        fs::create_dir(&site)?;
        assert!(validate_site(&site).is_err());
        fs::write(site.join("index.html"), b"test")?;
        fs::write(site.join(".env"), b"fixture")?;
        assert!(validate_site(&site).is_err());
        fs::remove_file(site.join(".env"))?;
        assert!(copy_site(&site, &site.join("other")).is_err());
        copy_site(&site, &t.path().join("copy"))?;
        assert_eq!(fs::read(t.path().join("copy/index.html"))?, b"test");
        Ok(())
    }
}
