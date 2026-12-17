//! Backend-authoritative job registry, fixed 8s monotonic undo window,
//! and atomic cancel-vs-commit race protection.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use uuid::Uuid;

use crate::files::{FileValidationErrorCode, ValidatedImageImport, VerifiedFileSnapshot};
use crate::settings::{AppStats, CrashRecoveryNotice, PersistenceStore};
use crate::trash_adapter::{CommitTrashRequest, TrashAdapter, TrashOutcome};

pub const MAX_QUEUE_SIZE: usize = 20;
pub const MAX_PENDING_QUEUE: usize = 10;
pub const UNDO_WINDOW_MS: u64 = 8_000;
pub const BASE_MIN_ANIMATION_MS: f64 = 1_800.0;
pub const TRUSTED_WINDOW_LABEL: &str = "main";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum JobMode {
    Simulation,
    Trash,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum JobState {
    Queued,
    Feeding,
    Shredding,
    PendingUndo,
    Committing,
    Completed,
    Cancelled,
    Failed,
    Unknown,
}

impl JobState {
    pub fn is_terminal(self) -> bool {
        matches!(
            self,
            Self::Completed | Self::Cancelled | Self::Failed | Self::Unknown
        )
    }

    pub fn is_cancellable(self) -> bool {
        matches!(
            self,
            Self::Queued | Self::Feeding | Self::Shredding | Self::PendingUndo
        )
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum JobAuthorizationSource {
    NativeFileDialog,
    NativeDragDrop,
    #[cfg(test)]
    TestTrusted,
    Untrusted,
}

impl JobAuthorizationSource {
    pub fn is_trusted_native(self) -> bool {
        match self {
            Self::NativeFileDialog | Self::NativeDragDrop => true,
            #[cfg(test)]
            Self::TestTrusted => true,
            Self::Untrusted => false,
        }
    }
}

pub trait MonotonicClock: Send + Sync {
    fn now_ms(&self) -> u64;
}

#[derive(Debug)]
pub struct SystemMonotonicClock {
    origin: Instant,
}

impl Default for SystemMonotonicClock {
    fn default() -> Self {
        Self {
            origin: Instant::now(),
        }
    }
}

impl MonotonicClock for SystemMonotonicClock {
    fn now_ms(&self) -> u64 {
        self.origin.elapsed().as_millis() as u64
    }
}

#[derive(Debug, Default)]
pub struct ManualMonotonicClock {
    now_ms: AtomicU64,
}

impl ManualMonotonicClock {
    pub fn new(initial_ms: u64) -> Self {
        Self {
            now_ms: AtomicU64::new(initial_ms),
        }
    }

    pub fn advance(&self, delta_ms: u64) {
        self.now_ms.fetch_add(delta_ms, Ordering::SeqCst);
    }

    pub fn set(&self, ms: u64) {
        self.now_ms.store(ms, Ordering::SeqCst);
    }
}

impl MonotonicClock for ManualMonotonicClock {
    fn now_ms(&self) -> u64 {
        self.now_ms.load(Ordering::SeqCst)
    }
}

pub trait WallClock: Send + Sync {
    fn now_unix_ms(&self) -> u64;
}

#[derive(Debug, Default)]
pub struct SystemWallClock;

impl WallClock for SystemWallClock {
    fn now_unix_ms(&self) -> u64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0)
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeCapabilities {
    pub platform: &'static str,
    pub trash_mode_supported: bool,
    pub native_drop_supported: bool,
    pub native_picker_supported: bool,
    pub adapter_kind: &'static str,
    pub milestone: &'static str,
    pub session_id: String,
    pub portable_mode: bool,
    pub portable_read_only: bool,
    pub app_version: &'static str,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct JobView {
    pub id: String,
    pub name: String,
    pub bytes: u64,
    pub mime_type: String,
    pub width: u32,
    pub height: u32,
    pub mode: JobMode,
    pub state: JobState,
    pub is_sample: bool,
    pub is_mock_trash: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub undo_deadline_ms: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub undo_remaining_ms: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_message: Option<String>,
    pub created_at_ms: u64,
    pub revision: u64,
    pub session_id: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RejectedImportView {
    pub name: String,
    pub error_code: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportFilesResult {
    pub accepted: Vec<JobView>,
    pub rejected: Vec<RejectedImportView>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RegistryError {
    pub code: &'static str,
    pub message: String,
}

impl RegistryError {
    fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

impl std::fmt::Display for RegistryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

impl std::error::Error for RegistryError {}

struct JobRecord {
    id: String,
    session_id: String,
    window_label: String,
    name: String,
    bytes: u64,
    mime_type: String,
    width: u32,
    height: u32,
    mode: JobMode,
    state: JobState,
    is_mock_trash: bool,
    auth_source: JobAuthorizationSource,
    snapshot: Option<VerifiedFileSnapshot>,
    preview_png: Option<Vec<u8>>,
    speed: f32,
    started_at_monotonic_ms: Option<u64>,
    min_duration_ms: u64,
    undo_deadline_monotonic_ms: Option<u64>,
    undo_deadline_wall_ms: Option<u64>,
    error_code: Option<String>,
    error_message: Option<String>,
    created_at_wall_ms: u64,
    revision: u64,
    stats_recorded: bool,
}

impl JobRecord {
    fn to_view(&self, now_monotonic_ms: u64) -> JobView {
        let undo_remaining_ms = if self.state == JobState::PendingUndo {
            self.undo_deadline_monotonic_ms
                .map(|deadline| deadline.saturating_sub(now_monotonic_ms))
        } else {
            None
        };

        JobView {
            id: self.id.clone(),
            name: self.name.clone(),
            bytes: self.bytes,
            mime_type: self.mime_type.clone(),
            width: self.width,
            height: self.height,
            mode: self.mode,
            state: self.state,
            is_sample: false,
            is_mock_trash: self.is_mock_trash,
            undo_deadline_ms: self.undo_deadline_wall_ms,
            undo_remaining_ms,
            error_code: self.error_code.clone(),
            error_message: self.error_message.clone(),
            created_at_ms: self.created_at_wall_ms,
            revision: self.revision,
            session_id: self.session_id.clone(),
        }
    }
}

struct RegistryInner {
    accepting_new_jobs: bool,
    jobs: HashMap<String, JobRecord>,
}

pub struct JobRegistry {
    session_id: String,
    adapter: Arc<dyn TrashAdapter>,
    persistence: Option<Arc<PersistenceStore>>,
    clock: Arc<dyn MonotonicClock>,
    wall_clock: Arc<dyn WallClock>,
    inner: Mutex<RegistryInner>,
    commit_serialize_lock: Mutex<()>,
    stats: Mutex<AppStats>,
    startup_crash_notice: Mutex<Option<CrashRecoveryNotice>>,
}

impl JobRegistry {
    pub fn new(
        adapter: Arc<dyn TrashAdapter>,
        persistence: Option<Arc<PersistenceStore>>,
        clock: Arc<dyn MonotonicClock>,
        wall_clock: Arc<dyn WallClock>,
    ) -> Self {
        let initial_stats = persistence
            .as_ref()
            .map(|p| p.load_stats())
            .unwrap_or_default();
        let crash_notice = persistence.as_ref().and_then(|p| p.read_in_flight_marker());

        Self {
            session_id: Uuid::new_v4().to_string(),
            adapter,
            persistence,
            clock,
            wall_clock,
            inner: Mutex::new(RegistryInner {
                accepting_new_jobs: true,
                jobs: HashMap::new(),
            }),
            commit_serialize_lock: Mutex::new(()),
            stats: Mutex::new(initial_stats),
            startup_crash_notice: Mutex::new(crash_notice),
        }
    }

    pub fn session_id(&self) -> &str {
        &self.session_id
    }

    pub fn capabilities(&self) -> RuntimeCapabilities {
        RuntimeCapabilities {
            platform: std::env::consts::OS,
            trash_mode_supported: self.adapter.supports_trash_mode(),
            native_drop_supported: true,
            native_picker_supported: true,
            adapter_kind: self.adapter.kind(),
            milestone: "v0.1.0",
            session_id: self.session_id.clone(),
            portable_mode: false,
            portable_read_only: false,
            app_version: env!("CARGO_PKG_VERSION"),
        }
    }

    pub fn crash_recovery_notice(&self) -> Option<CrashRecoveryNotice> {
        self.startup_crash_notice
            .lock()
            .ok()
            .and_then(|g| g.clone())
    }

    pub fn acknowledge_crash_recovery_notice(&self) {
        if let Ok(mut guard) = self.startup_crash_notice.lock() {
            *guard = None;
        }
        if let Some(p) = &self.persistence {
            let _ = p.clear_all_in_flight_markers();
        }
    }

    pub fn get_stats(&self) -> AppStats {
        self.stats.lock().map(|g| g.clone()).unwrap_or_default()
    }

    pub fn reset_stats(&self) -> AppStats {
        let empty = AppStats::default();
        if let Ok(mut g) = self.stats.lock() {
            *g = empty.clone();
        }
        if let Some(p) = &self.persistence {
            let _ = p.save_stats(&empty);
        }
        empty
    }

    fn verify_window_and_session(
        &self,
        session_id: &str,
        window_label: &str,
    ) -> Result<(), RegistryError> {
        if window_label != TRUSTED_WINDOW_LABEL {
            return Err(RegistryError::new(
                "UNAUTHORIZED_JOB",
                "IPC rejected for non-main window",
            ));
        }
        if session_id != self.session_id {
            return Err(RegistryError::new(
                "UNAUTHORIZED_JOB",
                "Session mismatch or stale window session",
            ));
        }
        Ok(())
    }

    pub fn register_authorized_import(
        &self,
        window_label: &str,
        auth_source: JobAuthorizationSource,
        requested_mode: JobMode,
        validated: ValidatedImageImport,
    ) -> Result<JobView, &'static str> {
        if window_label != TRUSTED_WINDOW_LABEL || !auth_source.is_trusted_native() {
            return Err("UNAUTHORIZED_JOB");
        }

        if requested_mode == JobMode::Trash && !self.adapter.supports_trash_mode() {
            return Err("TRASH_NOT_AVAILABLE");
        }

        let mut inner = self.inner.lock().map_err(|_| "UNKNOWN_ERROR")?;
        if !inner.accepting_new_jobs {
            return Err("INVALID_STATE_TRANSITION");
        }

        let pending_count = inner
            .jobs
            .values()
            .filter(|j| j.state == JobState::Queued)
            .count();
        let active_count = inner
            .jobs
            .values()
            .filter(|j| !j.state.is_terminal())
            .count();
        if pending_count >= MAX_PENDING_QUEUE || active_count >= MAX_QUEUE_SIZE {
            return Err("QUEUE_FULL");
        }

        // Deduplicate active jobs by OS file identity (volume_id + file_id).
        let incoming_vol = validated.snapshot.identity.volume_id;
        let incoming_fid = validated.snapshot.identity.file_id;
        let is_duplicate = inner.jobs.values().any(|j| {
            !j.state.is_terminal()
                && j.snapshot.as_ref().is_some_and(|s| {
                    s.identity.volume_id == incoming_vol && s.identity.file_id == incoming_fid
                })
        });
        if is_duplicate {
            return Err("DUPLICATE_IMAGE");
        }

        let now_wall = self.wall_clock.now_unix_ms();
        let now_mono = self.clock.now_ms();
        let job_id = Uuid::new_v4().to_string();
        let is_mock_trash = requested_mode == JobMode::Trash && self.adapter.kind() == "mock";

        let record = JobRecord {
            id: job_id.clone(),
            session_id: self.session_id.clone(),
            window_label: window_label.to_string(),
            name: validated.snapshot.display_name.clone(),
            bytes: validated.snapshot.identity.bytes,
            mime_type: validated.snapshot.mime_type.clone(),
            width: validated.snapshot.width,
            height: validated.snapshot.height,
            mode: requested_mode,
            state: JobState::Queued,
            is_mock_trash,
            auth_source,
            snapshot: Some(validated.snapshot),
            preview_png: Some(validated.preview_png),
            speed: 1.0,
            started_at_monotonic_ms: None,
            min_duration_ms: BASE_MIN_ANIMATION_MS as u64,
            undo_deadline_monotonic_ms: None,
            undo_deadline_wall_ms: None,
            error_code: None,
            error_message: None,
            created_at_wall_ms: now_wall,
            revision: 1,
            stats_recorded: false,
        };

        let view = record.to_view(now_mono);
        inner.jobs.insert(job_id, record);
        Ok(view)
    }

    pub fn get_job(
        &self,
        session_id: &str,
        window_label: &str,
        job_id: &str,
    ) -> Result<Option<JobView>, RegistryError> {
        self.verify_window_and_session(session_id, window_label)?;
        let inner = self
            .inner
            .lock()
            .map_err(|_| RegistryError::new("UNKNOWN_ERROR", "Registry mutex poisoned"))?;
        let now_mono = self.clock.now_ms();
        Ok(inner.jobs.get(job_id).map(|j| j.to_view(now_mono)))
    }

    pub fn take_or_read_preview_png(
        &self,
        session_id: &str,
        window_label: &str,
        job_id: &str,
    ) -> Result<Vec<u8>, RegistryError> {
        self.verify_window_and_session(session_id, window_label)?;
        let inner = self
            .inner
            .lock()
            .map_err(|_| RegistryError::new("UNKNOWN_ERROR", "Registry mutex poisoned"))?;
        let job = inner
            .jobs
            .get(job_id)
            .ok_or_else(|| RegistryError::new("UNAUTHORIZED_JOB", "Unknown job ID"))?;
        if job.window_label != window_label || job.session_id != session_id {
            return Err(RegistryError::new(
                "UNAUTHORIZED_JOB",
                "Job binding mismatch",
            ));
        }
        if !matches!(
            job.state,
            JobState::Queued | JobState::Feeding | JobState::Shredding
        ) {
            return Err(RegistryError::new(
                "INVALID_STATE_TRANSITION",
                "Preview already released",
            ));
        }
        job.preview_png
            .clone()
            .ok_or_else(|| RegistryError::new("IMAGE_DECODE_FAILED", "Preview buffer missing"))
    }

    pub fn start_job(
        &self,
        session_id: &str,
        window_label: &str,
        job_id: &str,
        requested_speed: f32,
    ) -> Result<JobView, RegistryError> {
        self.verify_window_and_session(session_id, window_label)?;
        let mut inner = self
            .inner
            .lock()
            .map_err(|_| RegistryError::new("UNKNOWN_ERROR", "Registry mutex poisoned"))?;
        if !inner.accepting_new_jobs {
            return Err(RegistryError::new(
                "INVALID_STATE_TRANSITION",
                "Application is shutting down",
            ));
        }

        let job = inner
            .jobs
            .get_mut(job_id)
            .ok_or_else(|| RegistryError::new("UNAUTHORIZED_JOB", "Unknown job ID"))?;

        if job.window_label != window_label
            || job.session_id != session_id
            || !job.auth_source.is_trusted_native()
        {
            return Err(RegistryError::new(
                "UNAUTHORIZED_JOB",
                "Job authorization failed",
            ));
        }

        if job.state != JobState::Queued {
            return Err(RegistryError::new(
                "INVALID_STATE_TRANSITION",
                "Job must be queued before starting",
            ));
        }

        let frozen_speed = if requested_speed.is_finite() {
            requested_speed.clamp(0.75, 1.5)
        } else {
            1.0
        };
        let now_mono = self.clock.now_ms();
        job.speed = frozen_speed;
        job.started_at_monotonic_ms = Some(now_mono);
        job.min_duration_ms = (BASE_MIN_ANIMATION_MS / frozen_speed as f64).round() as u64;
        job.state = JobState::Feeding;
        job.revision += 1;

        Ok(job.to_view(now_mono))
    }

    pub fn advance_to_shredding(
        &self,
        session_id: &str,
        window_label: &str,
        job_id: &str,
    ) -> Result<JobView, RegistryError> {
        self.verify_window_and_session(session_id, window_label)?;
        let mut inner = self
            .inner
            .lock()
            .map_err(|_| RegistryError::new("UNKNOWN_ERROR", "Registry mutex poisoned"))?;
        let job = inner
            .jobs
            .get_mut(job_id)
            .ok_or_else(|| RegistryError::new("UNAUTHORIZED_JOB", "Unknown job ID"))?;

        if job.state != JobState::Feeding {
            return Err(RegistryError::new(
                "INVALID_STATE_TRANSITION",
                "Job is not in feeding state",
            ));
        }
        job.state = JobState::Shredding;
        job.revision += 1;
        Ok(job.to_view(self.clock.now_ms()))
    }

    pub fn mark_animation_complete(
        &self,
        session_id: &str,
        window_label: &str,
        job_id: &str,
    ) -> Result<JobView, RegistryError> {
        self.verify_window_and_session(session_id, window_label)?;
        let mut inner = self
            .inner
            .lock()
            .map_err(|_| RegistryError::new("UNKNOWN_ERROR", "Registry mutex poisoned"))?;
        let job = inner
            .jobs
            .get_mut(job_id)
            .ok_or_else(|| RegistryError::new("UNAUTHORIZED_JOB", "Unknown job ID"))?;

        if job.window_label != window_label
            || job.session_id != session_id
            || !job.auth_source.is_trusted_native()
        {
            return Err(RegistryError::new(
                "UNAUTHORIZED_JOB",
                "Unauthorized completion attempt",
            ));
        }

        if job.state == JobState::Feeding {
            job.state = JobState::Shredding;
        }
        if job.state != JobState::Shredding {
            return Err(RegistryError::new(
                "INVALID_STATE_TRANSITION",
                "Job cannot complete animation from current state",
            ));
        }

        let now_mono = self.clock.now_ms();
        let started = job.started_at_monotonic_ms.unwrap_or(now_mono);
        if now_mono.saturating_sub(started) < job.min_duration_ms {
            return Err(RegistryError::new(
                "PREVIEW_TOO_EARLY",
                "Animation completion arrived before minimum mechanical duration",
            ));
        }

        // Release in-memory preview PNG immediately once shredding finishes.
        job.preview_png = None;

        match job.mode {
            JobMode::Simulation => {
                job.state = JobState::Completed;
                job.snapshot = None;
                job.revision += 1;
            }
            JobMode::Trash => {
                if !self.adapter.supports_trash_mode() {
                    job.state = JobState::Failed;
                    job.error_code = Some(String::from("TRASH_NOT_AVAILABLE"));
                    job.snapshot = None;
                    job.revision += 1;
                } else {
                    job.state = JobState::PendingUndo;
                    job.undo_deadline_monotonic_ms = Some(now_mono + UNDO_WINDOW_MS);
                    job.undo_deadline_wall_ms =
                        Some(self.wall_clock.now_unix_ms() + UNDO_WINDOW_MS);
                    job.revision += 1;
                }
            }
        }

        Ok(job.to_view(now_mono))
    }

    pub fn cancel_job(
        &self,
        session_id: &str,
        window_label: &str,
        job_id: &str,
    ) -> Result<JobView, RegistryError> {
        self.verify_window_and_session(session_id, window_label)?;
        let mut inner = self
            .inner
            .lock()
            .map_err(|_| RegistryError::new("UNKNOWN_ERROR", "Registry mutex poisoned"))?;
        let job = inner
            .jobs
            .get_mut(job_id)
            .ok_or_else(|| RegistryError::new("UNAUTHORIZED_JOB", "Unknown job ID"))?;

        if job.window_label != window_label || job.session_id != session_id {
            return Err(RegistryError::new("UNAUTHORIZED_JOB", "Session mismatch"));
        }

        if job.state == JobState::Committing {
            return Err(RegistryError::new(
                "COMMIT_IN_PROGRESS",
                "Cannot cancel while Recycle Bin commit is in progress",
            ));
        }

        if !job.state.is_cancellable() {
            return Err(RegistryError::new(
                "INVALID_STATE_TRANSITION",
                "Job is already in a terminal state",
            ));
        }

        job.state = JobState::Cancelled;
        job.error_code = Some(String::from("CANCELLED_BY_USER"));
        job.preview_png = None;
        job.snapshot = None;
        job.undo_deadline_monotonic_ms = None;
        job.undo_deadline_wall_ms = None;
        job.revision += 1;

        Ok(job.to_view(self.clock.now_ms()))
    }

    /// Atomically attempts to claim the commit lock once the 8s monotonic undo deadline elapses.
    /// Guarantees at-most-once TrashAdapter invocation under cancel/timer/IPC races.
    pub fn try_commit_job_due(&self, job_id: &str) -> Option<JobView> {
        self.try_commit_job_due_with_hook(job_id, |_| {})
    }

    pub fn try_commit_job_due_with_hook<F>(&self, job_id: &str, on_committing: F) -> Option<JobView>
    where
        F: FnOnce(JobView),
    {
        let (request, job_mode, auth_source, committing_view) = {
            let mut inner = self.inner.lock().ok()?;
            let now_mono = self.clock.now_ms();
            let job = inner.jobs.get_mut(job_id)?;

            if job.state != JobState::PendingUndo || job.mode != JobMode::Trash {
                return None;
            }
            let deadline = job.undo_deadline_monotonic_ms?;
            if now_mono < deadline {
                return None;
            }
            if !job.auth_source.is_trusted_native() || !self.adapter.supports_trash_mode() {
                job.state = JobState::Failed;
                job.error_code = Some(String::from("TRASH_NOT_AVAILABLE"));
                job.snapshot = None;
                job.revision += 1;
                return Some(job.to_view(now_mono));
            }

            let Some(snapshot) = job.snapshot.take() else {
                job.state = JobState::Failed;
                job.error_code = Some(String::from("UNAUTHORIZED_JOB"));
                job.revision += 1;
                return Some(job.to_view(now_mono));
            };

            job.state = JobState::Committing;
            job.revision += 1;
            let view = job.to_view(now_mono);
            (
                CommitTrashRequest {
                    job_id: job.id.clone(),
                    snapshot,
                },
                job.mode,
                job.auth_source,
                view,
            )
        };

        on_committing(committing_view);

        debug_assert_eq!(job_mode, JobMode::Trash);
        debug_assert!(auth_source.is_trusted_native());

        // Serialize blocking OS trash calls so concurrent jobs cannot race or overwrite markers.
        let _commit_guard = match self.commit_serialize_lock.lock() {
            Ok(guard) => guard,
            Err(_) => {
                let now_mono = self.clock.now_ms();
                if let Ok(mut inner) = self.inner.lock() {
                    if let Some(job) = inner.jobs.get_mut(job_id) {
                        job.state = JobState::Failed;
                        job.error_code = Some(String::from("TRASH_MOVE_FAILED"));
                        job.error_message =
                            Some(String::from("Commit lock poisoned before trash call"));
                        job.revision += 1;
                        return Some(job.to_view(now_mono));
                    }
                }
                return None;
            }
        };

        // Fail closed BEFORE calling TrashAdapter if atomic crash-marker persistence fails.
        if let Some(p) = &self.persistence {
            if let Err(err) =
                p.write_in_flight_marker(&request.job_id, self.wall_clock.now_unix_ms())
            {
                let now_mono = self.clock.now_ms();
                if let Ok(mut inner) = self.inner.lock() {
                    if let Some(job) = inner.jobs.get_mut(job_id) {
                        job.state = JobState::Failed;
                        job.error_code = Some(String::from("TRASH_MOVE_FAILED"));
                        job.error_message = Some(format!(
                            "Aborted before Trash syscall: failed to write atomic in-flight marker ({err})"
                        ));
                        job.revision += 1;
                        return Some(job.to_view(now_mono));
                    }
                }
                return None;
            }
        }

        // Blocking adapter invocation happens strictly outside RegistryInner lock.
        let outcome = self.adapter.move_to_trash(&request);

        let now_mono = self.clock.now_ms();
        let mut inner = self.inner.lock().ok()?;
        let job = inner.jobs.get_mut(job_id)?;
        if job.state != JobState::Committing {
            return Some(job.to_view(now_mono));
        }

        match outcome {
            Ok(TrashOutcome::RealTrashed) => {
                if let Some(p) = &self.persistence {
                    let _ = p.clear_in_flight_marker(&request.job_id);
                }
                job.state = JobState::Completed;
                job.is_mock_trash = false;
                job.revision += 1;
                if !job.stats_recorded {
                    job.stats_recorded = true;
                    drop(inner);
                    self.record_real_recycled(request.snapshot.identity.bytes);
                    let inner_ro = self.inner.lock().ok()?;
                    return inner_ro.jobs.get(job_id).map(|j| j.to_view(now_mono));
                }
            }
            Ok(TrashOutcome::MockTrashed) => {
                if let Some(p) = &self.persistence {
                    let _ = p.clear_in_flight_marker(&request.job_id);
                }
                job.state = JobState::Completed;
                job.is_mock_trash = true;
                job.revision += 1;
                // Mock trash MUST NEVER increment real recycled stats!
            }
            Err(err) => {
                let code = err.error_code().to_string();
                let detail = err.detail().to_string();
                let is_unknown = code == "TRASH_OUTCOME_UNKNOWN";
                if let Some(p) = &self.persistence {
                    // Clear marker once we synchronously handled the outcome; if process
                    // crashed before this point, marker stays on disk for restart notice.
                    let _ = p.clear_in_flight_marker(&request.job_id);
                }
                job.state = if is_unknown {
                    JobState::Unknown
                } else {
                    JobState::Failed
                };
                job.error_code = Some(code);
                job.error_message = Some(detail);
                job.revision += 1;
            }
        }

        Some(job.to_view(now_mono))
    }

    pub fn record_simulation_completed(
        &self,
        session_id: &str,
        window_label: &str,
        job_id: &str,
    ) -> Result<AppStats, RegistryError> {
        self.verify_window_and_session(session_id, window_label)?;
        let mut inner = self
            .inner
            .lock()
            .map_err(|_| RegistryError::new("UNKNOWN_ERROR", "Registry mutex poisoned"))?;
        let job = inner
            .jobs
            .get_mut(job_id)
            .ok_or_else(|| RegistryError::new("UNAUTHORIZED_JOB", "Unknown job ID"))?;

        if job.mode != JobMode::Simulation || job.state != JobState::Completed {
            return Err(RegistryError::new(
                "INVALID_STATE_TRANSITION",
                "Simulation stat only valid for completed simulation jobs",
            ));
        }

        if !job.stats_recorded {
            job.stats_recorded = true;
            drop(inner);
            if let Ok(mut s) = self.stats.lock() {
                s.simulation_count = s.simulation_count.saturating_add(1);
                if let Some(p) = &self.persistence {
                    let _ = p.save_stats(&s);
                }
                return Ok(s.clone());
            }
        }

        Ok(self.get_stats())
    }

    fn record_real_recycled(&self, bytes: u64) {
        if let Ok(mut s) = self.stats.lock() {
            s.recycled_count = s.recycled_count.saturating_add(1);
            s.recycled_bytes = s.recycled_bytes.saturating_add(bytes);
            if let Some(p) = &self.persistence {
                let _ = p.save_stats(&s);
            }
        }
    }

    /// Cancels all non-terminal jobs that have not yet begun committing (used on close/exit/hide).
    pub fn shutdown_cancel_uncommitted(&self) -> Vec<JobView> {
        let now_mono = self.clock.now_ms();
        let mut cancelled_views = Vec::new();
        if let Ok(mut inner) = self.inner.lock() {
            inner.accepting_new_jobs = false;
            for job in inner.jobs.values_mut() {
                if job.state.is_cancellable() {
                    job.state = JobState::Cancelled;
                    job.error_code = Some(String::from("CANCELLED_BY_USER"));
                    job.preview_png = None;
                    job.snapshot = None;
                    job.undo_deadline_monotonic_ms = None;
                    job.undo_deadline_wall_ms = None;
                    job.revision += 1;
                    cancelled_views.push(job.to_view(now_mono));
                }
            }
        }
        cancelled_views
    }

    pub fn has_committing_jobs(&self) -> bool {
        self.inner
            .lock()
            .map(|g| g.jobs.values().any(|j| j.state == JobState::Committing))
            .unwrap_or(false)
    }

    pub fn mark_reject_for_test_error(code: FileValidationErrorCode) -> &'static str {
        code.as_str()
    }
}
