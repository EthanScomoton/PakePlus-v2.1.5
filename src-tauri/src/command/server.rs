use super::files::validate_site;
use std::{io, path::Path};
use tokio::task::JoinHandle;
use warp::Filter;

pub fn start(path: &Path) -> io::Result<(u16, JoinHandle<()>)> {
    let root = validate_site(path)?;
    let route = warp::fs::dir(root)
        .map(|reply| warp::reply::with_header(reply, "Cache-Control", "no-store"))
        .map(|reply| warp::reply::with_header(reply, "X-Content-Type-Options", "nosniff"))
        .map(|reply| warp::reply::with_header(reply, "Referrer-Policy", "no-referrer"));
    // Bind before returning: a successful start always holds the advertised port.
    let listener = std::net::TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, 0))?;
    let port = listener.local_addr()?.port();
    listener.set_nonblocking(true)?;
    let listener = tokio::net::TcpListener::from_std(listener)?;
    let task = warp::serve(route).incoming(listener).run();
    Ok((port, tokio::spawn(task)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tauri_plugin_http::reqwest;
    #[tokio::test]
    async fn two_sites_are_immediately_reachable_and_can_stop_independently() {
        let client = reqwest::Client::builder()
            .no_proxy()
            .timeout(std::time::Duration::from_secs(5))
            .build()
            .unwrap();
        let t = tempfile::tempdir().unwrap();
        assert!(start(t.path()).is_err());
        fs::write(t.path().join("index.html"), "local fixture").unwrap();
        let (one, a) = start(t.path()).unwrap();
        let (two, b) = start(t.path()).unwrap();
        assert_ne!(one, two);
        for port in [one, two] {
            let response = client
                .get(format!("http://127.0.0.1:{port}/"))
                .send()
                .await
                .unwrap();
            assert_eq!(response.status(), 200);
            assert_eq!(response.headers()["cache-control"], "no-store");
            assert_eq!(response.text().await.unwrap(), "local fixture");
        }
        a.abort();
        assert!(a.await.unwrap_err().is_cancelled());
        let result = client
            .get(format!("http://127.0.0.1:{two}/missing"))
            .send()
            .await
            .unwrap();
        assert_eq!(result.status(), 404);
        b.abort();
        assert!(b.await.unwrap_err().is_cancelled());
    }
}
