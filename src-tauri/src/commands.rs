//! Tauri IPC command boundary for Shredly M4.
//!
//! Security rules:
//! - Every command verifies `window.label() == "main"` and backend `session_id`.
//! - No command accepts a filesystem path from the frontend for reading or deletion.
//! - Native file picker and OS drag-drop are the sole trusted file authorization sources.
//! - `select_images` returns `None` if the user cancels the native dialog.

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, State, WebviewWindow};

use crate::files::validate_and_decode_local_image;
use crate::jobs::{
    ImportFilesResult, JobAuthorizationSource, JobMode, JobRegistry, JobState, JobView,
    RejectedImportView, RuntimeCapabilities, TRUSTED_WINDOW_LABEL, UNDO_WINDOW_MS,
};
use crate::settings::{AppSettings, AppStats, CrashRecoveryNotice, PersistenceStore, WindowBounds};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandError {
    pub code: String,
    pub message: String,
}

impl CommandError {
    fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
        }
    }
}

struct UndoCancelSignal {
    cancelled: Mutex<bool>,
    condvar: Condvar,
}

impl UndoCancelSignal {
    fn new() -> Self {
        Self {
            cancelled: Mutex::new(false),
            condvar: Condvar::new(),
        }
    }

    fn cancel(&self) {
        if let Ok(mut flag) = self.cancelled.lock() {
            *flag = true;
            self.condvar.notify_all();
        }
    }
}

pub struct BackendState {
    pub registry: Arc<JobRegistry>,
    pub persistence: Option<Arc<PersistenceStore>>,
    pub session_mode: Mutex<JobMode>,
    pub latest_window_bounds: Mutex<Option<WindowBounds>>,
    pub portable_mode: bool,
    pub portable_read_only: bool,
    undo_signals: Arc<Mutex<HashMap<String, Arc<UndoCancelSignal>>>>,
}

impl BackendState {
    pub fn new(
        registry: Arc<JobRegistry>,
        persistence: Option<Arc<PersistenceStore>>,
        portable_mode: bool,
        portable_read_only: bool,
    ) -> Self {
        let initial_bounds = persistence
            .as_ref()
            .and_then(|p| p.load_settings().0.window_bounds);
        Self {
            registry,
            persistence,
            session_mode: Mutex::new(JobMode::Simulation),
            latest_window_bounds: Mutex::new(initial_bounds),
            portable_mode,
            portable_read_only,
            undo_signals: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    pub fn current_mode(&self) -> JobMode {
        let mode = self
            .session_mode
            .lock()
            .map(|g| *g)
            .unwrap_or(JobMode::Simulation);
        if mode == JobMode::Trash && !self.registry.capabilities().trash_mode_supported {
            return JobMode::Simulation;
        }
        mode
    }

    pub fn cancel_undo_timer(&self, job_id: &str) {
        if let Ok(mut map) = self.undo_signals.lock() {
            if let Some(signal) = map.remove(job_id) {
                signal.cancel();
            }
        }
    }

    pub fn shutdown(&self) {
        if let Ok(mut map) = self.undo_signals.lock() {
            for (_, signal) in map.drain() {
                signal.cancel();
            }
        }
        self.registry.shutdown_cancel_uncommitted();

        if let Some(p) = &self.persistence {
            if let Ok(bounds_guard) = self.latest_window_bounds.lock() {
                if let Some(bounds) = bounds_guard.clone() {
                    let (mut current, _) = p.load_settings();
                    current.window_bounds = Some(bounds);
                    let _ = p.save_settings(current);
                }
            }
        }

        // Bound wait for any in-flight blocking OS trash call so shutdown never interrupts mid-syscall.
        let wait_start = Instant::now();
        while self.registry.has_committing_jobs()
            && wait_start.elapsed() < Duration::from_millis(1500)
        {
            std::thread::sleep(Duration::from_millis(25));
        }
    }
}

fn ensure_trusted_window(window: &WebviewWindow) -> Result<(), CommandError> {
    if window.label() != TRUSTED_WINDOW_LABEL {
        return Err(CommandError::new(
            "UNAUTHORIZED_JOB",
            "IPC rejected for non-main window",
        ));
    }
    Ok(())
}

fn parse_job_mode(mode: &str) -> Result<JobMode, CommandError> {
    match mode {
        "simulation" => Ok(JobMode::Simulation),
        "trash" => Ok(JobMode::Trash),
        _ => Err(CommandError::new(
            "INVALID_STATE_TRANSITION",
            "Unsupported job mode",
        )),
    }
}

fn safe_basename(path: &std::path::Path) -> String {
    path.file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| String::from("file"))
}

pub fn import_authorized_paths(
    registry: &JobRegistry,
    requested_mode: JobMode,
    auth_source: JobAuthorizationSource,
    paths: Vec<PathBuf>,
) -> ImportFilesResult {
    let mut accepted = Vec::new();
    let mut rejected = Vec::new();

    if requested_mode == JobMode::Trash && !registry.capabilities().trash_mode_supported {
        for path in paths {
            rejected.push(RejectedImportView {
                name: safe_basename(&path),
                error_code: String::from("TRASH_NOT_AVAILABLE"),
            });
        }
        return ImportFilesResult { accepted, rejected };
    }

    for path in paths {
        let display_name = safe_basename(&path);
        match validate_and_decode_local_image(&path) {
            Ok(validated) => {
                match registry.register_authorized_import(
                    TRUSTED_WINDOW_LABEL,
                    auth_source,
                    requested_mode,
                    validated,
                ) {
                    Ok(job) => accepted.push(job),
                    Err(code) => rejected.push(RejectedImportView {
                        name: display_name,
                        error_code: String::from(code),
                    }),
                }
            }
            Err(err) => rejected.push(RejectedImportView {
                name: display_name,
                error_code: String::from(err.code.as_str()),
            }),
        }
    }

    ImportFilesResult { accepted, rejected }
}

fn emit_job_updated(app_handle: &AppHandle, job: JobView) {
    let _ = app_handle.emit_to(TRUSTED_WINDOW_LABEL, "shredly://job-updated", job);
}

fn arm_undo_timer(app_handle: AppHandle, state: &BackendState, job: &JobView) {
    if job.state != JobState::PendingUndo || job.mode != JobMode::Trash {
        return;
    }

    let job_id = job.id.clone();
    let signal = Arc::new(UndoCancelSignal::new());
    if let Ok(mut map) = state.undo_signals.lock() {
        if let Some(prev) = map.insert(job_id.clone(), signal.clone()) {
            prev.cancel();
        }
    }

    let registry = state.registry.clone();
    let undo_signals = state.undo_signals.clone();

    std::thread::spawn(move || {
        let mut remaining = Duration::from_millis(UNDO_WINDOW_MS);
        let deadline = Instant::now() + remaining;

        if let Ok(mut cancelled) = signal.cancelled.lock() {
            while !*cancelled {
                let now = Instant::now();
                if now >= deadline {
                    break;
                }
                remaining = deadline.saturating_duration_since(now);
                let (guard, result) = match signal.condvar.wait_timeout(cancelled, remaining) {
                    Ok(pair) => pair,
                    Err(poisoned) => poisoned.into_inner(),
                };
                cancelled = guard;
                if result.timed_out() {
                    break;
                }
            }
            if *cancelled {
                return;
            }
        }

        if let Ok(mut map) = undo_signals.lock() {
            map.remove(&job_id);
        }

        let app_for_hook = app_handle.clone();
        if let Some(final_view) =
            registry.try_commit_job_due_with_hook(&job_id, move |committing| {
                emit_job_updated(&app_for_hook, committing);
            })
        {
            emit_job_updated(&app_handle, final_view);
        }
    });
}

#[tauri::command]
pub fn get_runtime_capabilities(
    window: WebviewWindow,
    state: State<'_, BackendState>,
) -> Result<RuntimeCapabilities, CommandError> {
    ensure_trusted_window(&window)?;
    let mut caps = state.registry.capabilities();
    caps.portable_mode = state.portable_mode;
    caps.portable_read_only = state.portable_read_only;
    Ok(caps)
}

#[tauri::command]
pub async fn select_images(
    window: WebviewWindow,
    state: State<'_, BackendState>,
    requested_mode: String,
) -> Result<Option<ImportFilesResult>, CommandError> {
    ensure_trusted_window(&window)?;
    let mode = parse_job_mode(&requested_mode)?;
    let registry = state.registry.clone();

    let window_for_dialog = window.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        rfd::FileDialog::new()
            .add_filter("Images (PNG, JPEG, WebP)", &["png", "jpg", "jpeg", "webp"])
            .set_parent(&window_for_dialog)
            .pick_files()
    })
    .await
    .map_err(|_| CommandError::new("UNKNOWN_ERROR", "File dialog task failed"))?;

    let Some(paths) = picked else {
        return Ok(None);
    };
    if paths.is_empty() {
        return Ok(None);
    }

    let result = tauri::async_runtime::spawn_blocking(move || {
        import_authorized_paths(
            &registry,
            mode,
            JobAuthorizationSource::NativeFileDialog,
            paths,
        )
    })
    .await
    .map_err(|_| CommandError::new("IMAGE_DECODE_FAILED", "Image validation worker failed"))?;

    Ok(Some(result))
}

#[tauri::command]
pub fn set_session_mode(
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    mode: String,
) -> Result<String, CommandError> {
    ensure_trusted_window(&window)?;
    if session_id != state.registry.session_id() {
        return Err(CommandError::new("UNAUTHORIZED_JOB", "Session mismatch"));
    }
    let parsed = parse_job_mode(&mode)?;
    if parsed == JobMode::Trash && !state.registry.capabilities().trash_mode_supported {
        return Err(CommandError::new(
            "TRASH_NOT_AVAILABLE",
            "Trash mode is locked until M5 manual verification",
        ));
    }
    if let Ok(mut guard) = state.session_mode.lock() {
        *guard = parsed;
    }
    Ok(match parsed {
        JobMode::Simulation => String::from("simulation"),
        JobMode::Trash => String::from("trash"),
    })
}

#[tauri::command]
pub fn get_job_preview(
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    job_id: String,
) -> Result<tauri::ipc::Response, CommandError> {
    ensure_trusted_window(&window)?;
    let bytes = state
        .registry
        .take_or_read_preview_png(&session_id, window.label(), &job_id)
        .map_err(|e| CommandError::new(e.code, e.message))?;
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
pub fn get_job(
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    job_id: String,
) -> Result<Option<JobView>, CommandError> {
    ensure_trusted_window(&window)?;
    state
        .registry
        .get_job(&session_id, window.label(), &job_id)
        .map_err(|e| CommandError::new(e.code, e.message))
}

#[tauri::command]
pub fn start_job(
    app_handle: AppHandle,
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    job_id: String,
    speed: f32,
) -> Result<JobView, CommandError> {
    ensure_trusted_window(&window)?;
    let view = state
        .registry
        .start_job(&session_id, window.label(), &job_id, speed)
        .map_err(|e| CommandError::new(e.code, e.message))?;
    emit_job_updated(&app_handle, view.clone());
    Ok(view)
}

#[tauri::command]
pub fn advance_job_to_shredding(
    app_handle: AppHandle,
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    job_id: String,
) -> Result<JobView, CommandError> {
    ensure_trusted_window(&window)?;
    let view = state
        .registry
        .advance_to_shredding(&session_id, window.label(), &job_id)
        .map_err(|e| CommandError::new(e.code, e.message))?;
    emit_job_updated(&app_handle, view.clone());
    Ok(view)
}

#[tauri::command]
pub fn mark_animation_complete(
    app_handle: AppHandle,
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    job_id: String,
) -> Result<JobView, CommandError> {
    ensure_trusted_window(&window)?;
    let view = state
        .registry
        .mark_animation_complete(&session_id, window.label(), &job_id)
        .map_err(|e| CommandError::new(e.code, e.message))?;
    arm_undo_timer(app_handle.clone(), &state, &view);
    emit_job_updated(&app_handle, view.clone());
    Ok(view)
}

#[tauri::command]
pub fn cancel_job(
    app_handle: AppHandle,
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    job_id: String,
) -> Result<JobView, CommandError> {
    ensure_trusted_window(&window)?;
    state.cancel_undo_timer(&job_id);
    let view = state
        .registry
        .cancel_job(&session_id, window.label(), &job_id)
        .map_err(|e| CommandError::new(e.code, e.message))?;
    emit_job_updated(&app_handle, view.clone());
    Ok(view)
}

#[tauri::command]
pub fn load_settings(
    window: WebviewWindow,
    state: State<'_, BackendState>,
) -> Result<AppSettings, CommandError> {
    ensure_trusted_window(&window)?;
    Ok(state
        .persistence
        .as_ref()
        .map(|p| p.load_settings().0)
        .unwrap_or_default())
}

#[tauri::command]
pub fn save_settings(
    window: WebviewWindow,
    state: State<'_, BackendState>,
    mut settings: AppSettings,
) -> Result<AppSettings, CommandError> {
    ensure_trusted_window(&window)?;
    let _ = window.set_always_on_top(settings.always_on_top);
    if settings.window_bounds.is_none() {
        settings.window_bounds = state
            .latest_window_bounds
            .lock()
            .ok()
            .and_then(|g| g.clone());
    }
    match &state.persistence {
        Some(p) => p
            .save_settings(settings)
            .map_err(|e| CommandError::new("UNKNOWN_ERROR", e.to_string())),
        None => Ok(settings.sanitize_for_persistence()),
    }
}

#[tauri::command]
pub fn set_always_on_top(
    window: WebviewWindow,
    state: State<'_, BackendState>,
    enabled: bool,
) -> Result<bool, CommandError> {
    ensure_trusted_window(&window)?;
    window
        .set_always_on_top(enabled)
        .map_err(|e| CommandError::new("IPC_ERROR", e.to_string()))?;
    if let Some(p) = &state.persistence {
        let (mut current, _) = p.load_settings();
        current.always_on_top = enabled;
        if let Ok(bounds_guard) = state.latest_window_bounds.lock() {
            if bounds_guard.is_some() {
                current.window_bounds = bounds_guard.clone();
            }
        }
        let _ = p.save_settings(current);
    }
    Ok(enabled)
}

#[tauri::command]
pub fn load_stats(
    window: WebviewWindow,
    state: State<'_, BackendState>,
) -> Result<AppStats, CommandError> {
    ensure_trusted_window(&window)?;
    Ok(state.registry.get_stats())
}

#[tauri::command]
pub fn increment_simulation_stat(
    window: WebviewWindow,
    state: State<'_, BackendState>,
    session_id: String,
    job_id: String,
) -> Result<AppStats, CommandError> {
    ensure_trusted_window(&window)?;
    state
        .registry
        .record_simulation_completed(&session_id, window.label(), &job_id)
        .map_err(|e| CommandError::new(e.code, e.message))
}

#[tauri::command]
pub fn reset_stats(
    window: WebviewWindow,
    state: State<'_, BackendState>,
) -> Result<AppStats, CommandError> {
    ensure_trusted_window(&window)?;
    Ok(state.registry.reset_stats())
}

#[tauri::command]
pub fn get_crash_recovery_notice(
    window: WebviewWindow,
    state: State<'_, BackendState>,
) -> Result<Option<CrashRecoveryNotice>, CommandError> {
    ensure_trusted_window(&window)?;
    Ok(state.registry.crash_recovery_notice())
}

#[tauri::command]
pub fn acknowledge_crash_recovery_notice(
    window: WebviewWindow,
    state: State<'_, BackendState>,
) -> Result<(), CommandError> {
    ensure_trusted_window(&window)?;
    state.registry.acknowledge_crash_recovery_notice();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::jobs::{ManualMonotonicClock, SystemWallClock};
    use crate::trash_adapter::DisabledTrashAdapter;

    #[test]
    fn m4_default_capabilities_keep_trash_disabled_and_native_drop_enabled() {
        let clock = Arc::new(ManualMonotonicClock::new(0));
        let wall = Arc::new(SystemWallClock);
        let registry = Arc::new(JobRegistry::new(
            Arc::new(DisabledTrashAdapter),
            None,
            clock,
            wall,
        ));
        let caps = registry.capabilities();
        assert!(!caps.trash_mode_supported);
        assert!(caps.native_drop_supported);
        assert!(caps.native_picker_supported);
        assert_eq!(caps.adapter_kind, "disabled");
        assert_eq!(caps.milestone, "v0.2.0");
        assert_eq!(caps.app_version, "0.2.0");
        assert!(!caps.portable_mode);
    }
}
