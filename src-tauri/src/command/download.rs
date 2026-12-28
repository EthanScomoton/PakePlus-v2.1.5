use super::files::{component, fresh_output};
use futures::StreamExt;
use std::{io::Write, path::Path, time::Duration};
use tauri::Url;
use tauri_plugin_http::reqwest::Client;

pub fn web_address(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
        && url.host_str().is_some()
        && url.username().is_empty()
        && url.password().is_none()
}
pub fn filename(url: &Url) -> Result<&str, String> {
    let name = url
        .path_segments()
        .and_then(|mut segments| segments.next_back())
        .ok_or("Missing download name")?;
    component(name).map_err(|e| e.to_string())
}

pub async fn save<F>(url: Url, target: &Path, mut progress: F) -> Result<(), String>
where
    F: FnMut(u64, u64),
{
    if !web_address(&url) {
        return Err("Expected an HTTP(S) URL without credentials".into());
    }
    let output = fresh_output(target).map_err(|e| e.to_string())?;
    let mut file = tempfile::NamedTempFile::new_in(output.parent().ok_or("Missing destination")?)
        .map_err(|e| e.to_string())?;
    let client = Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(1800))
        .redirect(tauri_plugin_http::reqwest::redirect::Policy::custom(
            |attempt| {
                if attempt.previous().len() >= 8
                    || !web_address(attempt.url())
                    || (attempt.previous().iter().any(|u| u.scheme() == "https")
                        && attempt.url().scheme() != "https")
                {
                    attempt.error("Unexpected redirect")
                } else {
                    attempt.follow()
                }
            },
        ));
    #[cfg(test)]
    let client = client.no_proxy();
    let response = client
        .build()
        .map_err(|e| e.without_url().to_string())?
        .get(url)
        .send()
        .await
        .map_err(|e| e.without_url().to_string())?;
    if response.status().as_u16() != 200 {
        return Err(format!(
            "Download failed (HTTP {})",
            response.status().as_u16()
        ));
    }
    let expected = response.content_length();
    let mut stream = response.bytes_stream();
    let mut received = 0_u64;
    while let Some(chunk) = stream.next().await {
        let data = chunk.map_err(|e| e.without_url().to_string())?;
        file.write_all(&data).map_err(|e| e.to_string())?;
        received += data.len() as u64;
        if let Some(total) = expected.filter(|&n| n > received) {
            progress(received, total);
        }
    }
    if received == 0 || expected.is_some_and(|n| received != n) {
        return Err("Incomplete download".into());
    }
    file.as_file().sync_all().map_err(|e| e.to_string())?;
    file.persist_noclobber(output)
        .map_err(|e| e.error.to_string())?;
    progress(received, received);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn downloads_require_success_and_publish_after_complete() {
        let t = tempfile::tempdir().unwrap();
        let www = t.path().join("site");
        std::fs::create_dir(&www).unwrap();
        std::fs::write(www.join("index.html"), "test").unwrap();
        let (port, handle) = crate::command::server::start(&www).unwrap();
        let base = Url::parse(&format!("http://127.0.0.1:{port}/")).unwrap();
        let url = base.join("index.html?x=1").unwrap();
        assert_eq!(filename(&url).unwrap(), "index.html");
        assert!(filename(&base).is_err());
        let dest = t.path().join("download");
        assert!(save(base.join("missing").unwrap(), &dest, |_, _| {})
            .await
            .is_err());
        assert!(!dest.exists());
        assert_eq!(std::fs::read_dir(t.path()).unwrap().count(), 1);
        std::fs::write(www.join("empty"), "").unwrap();
        assert!(save(base.join("empty").unwrap(), &dest, |_, _| panic!())
            .await
            .is_err());
        assert!(!dest.exists());
        let mut last = (0, 0);
        save(url.clone(), &dest, |done, size| {
            if done == size {
                assert!(dest.is_file());
            }
            last = (done, size);
        })
        .await
        .unwrap();
        assert_eq!(last, (4, 4));
        assert!(save(url, &dest, |_, _| {}).await.is_err());
        assert_eq!(std::fs::read(&dest).unwrap(), b"test");
        for addr in [
            "file:///tmp/a",
            "data:text/plain,test",
            "https://user@example.org/",
        ] {
            assert!(!web_address(&Url::parse(addr).unwrap()));
        }
        handle.abort();
    }
}
