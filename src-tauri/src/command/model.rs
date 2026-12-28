use std::path::{Path, PathBuf};
use tokio::task::JoinHandle;

#[derive(Default)]
pub struct ServerState {
    // Keep the path and port together. Resizing a preview must not bind a new server.
    active: Option<(PathBuf, u16, JoinHandle<()>)>,
    pub preview_generation: u64,
}

impl ServerState {
    pub fn start(&mut self, source: &Path) -> std::io::Result<u16> {
        let source = super::files::directory(source)?;
        if let Some((folder, port, handle)) = self.active.as_ref() {
            if *folder == source && !handle.is_finished() {
                return Ok(*port);
            }
        }
        let (port, task) = super::server::start(&source)?;
        if let Some(previous) = self.stop() {
            previous.abort();
        }
        self.active = Some((source, port, task));
        Ok(port)
    }

    pub fn stop(&mut self) -> Option<JoinHandle<()>> {
        self.active.take().map(|(_, _, handle)| handle)
    }
}

impl Drop for ServerState {
    fn drop(&mut self) {
        if let Some(server) = self.stop() {
            server.abort();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn reusing_switching_and_stopping_previews() {
        let web = tempfile::tempdir().unwrap();
        let other = tempfile::tempdir().unwrap();
        let mut state = ServerState::default();
        assert!(state.stop().is_none());
        std::fs::write(web.path().join("index.html"), "test").unwrap();
        let first = state.start(web.path()).unwrap();
        assert_eq!(state.start(web.path()).unwrap(), first);
        assert!(state.start(other.path()).is_err());
        assert_eq!(state.start(web.path()).unwrap(), first);
        std::fs::write(other.path().join("index.html"), "other").unwrap();
        assert_ne!(state.start(other.path()).unwrap(), first);
        let task = state.stop().unwrap();
        task.abort();
        assert!(task.await.unwrap_err().is_cancelled());
        assert!(state.stop().is_none());
    }
}
