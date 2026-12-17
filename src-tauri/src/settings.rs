//! Atomic local persistence for settings, anonymous counters, window bounds,
//! and per-job anonymous crash-safety markers.
//!
//! Privacy & security guarantees:
//! - `mode` is NEVER persisted as `"trash"` across restarts (always resets to `"simulation"`).
//! - File paths, filenames, and image thumbnails are NEVER written to settings, stats,
//!   or any `in_flight_<token>.json` crash marker.

use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

const SETTINGS_FILE: &str = "settings.v1.json";
const STATS_FILE: &str = "stats.v1.json";
const IN_FLIGHT_PREFIX: &str = "in_flight_";
const IN_FLIGHT_LEGACY_FILE: &str = "in_flight_commit.json";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WindowBounds {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub schema_version: u32,
    #[serde(default = "default_mode")]
    pub mode: String,
    pub volume: f32,
    pub muted: bool,
    pub speed: f32,
    pub reduced_motion: bool,
    #[serde(default = "default_material")]
    pub material: String,
    #[serde(default = "default_cut_mode")]
    pub cut_mode: String,
    #[serde(default)]
    pub always_on_top: bool,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub window_bounds: Option<WindowBounds>,
}

fn default_mode() -> String {
    String::from("simulation")
}

fn default_material() -> String {
    String::from("plain_paper")
}

fn default_cut_mode() -> String {
    String::from("strip")
}

fn default_language() -> String {
    String::from("zh-CN")
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            schema_version: 1,
            mode: default_mode(),
            volume: 0.5,
            muted: false,
            speed: 1.0,
            reduced_motion: false,
            material: default_material(),
            cut_mode: default_cut_mode(),
            always_on_top: false,
            language: default_language(),
            window_bounds: None,
        }
    }
}

impl AppSettings {
    /// Sanitizes loaded or incoming settings and strictly resets `mode` to `"simulation"`
    /// so trash mode authorization never survives across restarts.
    pub fn sanitize_for_persistence(mut self) -> Self {
        if self.schema_version != 1 {
            return Self::default();
        }
        self.mode = default_mode();
        self.volume = if self.volume.is_finite() {
            self.volume.clamp(0.0, 1.0)
        } else {
            0.5
        };
        self.speed = if self.speed.is_finite() {
            self.speed.clamp(0.75, 1.5)
        } else {
            1.0
        };
        self.material = match self.material.as_str() {
            "plain_paper" | "photo_paper" | "thermal_paper" | "kraft_paper" | "film" | "auto" => {
                self.material
            }
            "plastic_film" => String::from("film"),
            _ => default_material(),
        };
        self.cut_mode = match self.cut_mode.as_str() {
            "strip" | "cross" | "micro" => self.cut_mode,
            _ => default_cut_mode(),
        };
        self.language = if self.language == "en" {
            String::from("en")
        } else {
            String::from("zh-CN")
        };
        self.window_bounds = self.window_bounds.map(|b| WindowBounds {
            x: b.x.clamp(-16_384, 16_384),
            y: b.y.clamp(-16_384, 16_384),
            width: b.width.clamp(340, 3840),
            height: b.height.clamp(460, 2400),
        });
        self
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct AppStats {
    pub recycled_count: u64,
    pub recycled_bytes: u64,
    pub simulation_count: u64,
}

/// Minimal anonymous crash marker written strictly before OS trash invocation.
/// Contains NO filesystem path, filename, or image content.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InFlightCommitMarker {
    pub schema_version: u32,
    pub job_token: String,
    pub started_at_unix_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CrashRecoveryNotice {
    pub job_token: String,
    pub started_at_unix_ms: u64,
}

#[derive(Debug)]
pub struct PersistenceStore {
    base_dir: PathBuf,
    io_lock: Mutex<()>,
    fail_marker_writes: AtomicBool,
}

impl PersistenceStore {
    pub fn new(base_dir: PathBuf) -> std::io::Result<Self> {
        fs::create_dir_all(&base_dir)?;
        Ok(Self {
            base_dir,
            io_lock: Mutex::new(()),
            fail_marker_writes: AtomicBool::new(false),
        })
    }

    pub fn base_dir(&self) -> &Path {
        &self.base_dir
    }

    /// Fault-injection hook for automated S06 / M5 persistence-failure verification.
    pub fn set_fail_marker_writes_for_test(&self, fail: bool) {
        self.fail_marker_writes.store(fail, Ordering::SeqCst);
    }

    fn marker_filename(job_id: &str) -> String {
        let token: String = job_id
            .chars()
            .filter(|c| c.is_ascii_alphanumeric())
            .take(8)
            .collect();
        let safe_token = if token.is_empty() {
            String::from("unknown")
        } else {
            token
        };
        format!("{IN_FLIGHT_PREFIX}{safe_token}.json")
    }

    fn write_atomic(&self, filename: &str, bytes: &[u8]) -> std::io::Result<()> {
        let _guard = self
            .io_lock
            .lock()
            .map_err(|_| std::io::Error::other("persistence mutex poisoned"))?;
        fs::create_dir_all(&self.base_dir)?;
        let target = self.base_dir.join(filename);
        let tmp_name = format!("{filename}.tmp.{}", std::process::id());
        let tmp_path = self.base_dir.join(tmp_name);

        {
            let mut file = File::create(&tmp_path)?;
            file.write_all(bytes)?;
            file.sync_all()?;
        }

        if let Err(err) = fs::rename(&tmp_path, &target) {
            if target.exists() {
                let _ = fs::remove_file(&target);
                fs::rename(&tmp_path, &target)?;
            } else {
                let _ = fs::remove_file(&tmp_path);
                return Err(err);
            }
        }
        Ok(())
    }

    pub fn load_settings(&self) -> (AppSettings, bool) {
        let path = self.base_dir.join(SETTINGS_FILE);
        let Ok(raw) = fs::read_to_string(&path) else {
            return (AppSettings::default(), false);
        };
        match serde_json::from_str::<AppSettings>(&raw) {
            Ok(parsed) if parsed.schema_version == 1 => (parsed.sanitize_for_persistence(), false),
            _ => (AppSettings::default(), true),
        }
    }

    pub fn save_settings(&self, settings: AppSettings) -> std::io::Result<AppSettings> {
        let clean = settings.sanitize_for_persistence();
        let json = serde_json::to_vec_pretty(&clean).map_err(std::io::Error::other)?;
        self.write_atomic(SETTINGS_FILE, &json)?;
        Ok(clean)
    }

    pub fn load_stats(&self) -> AppStats {
        let path = self.base_dir.join(STATS_FILE);
        let Ok(raw) = fs::read_to_string(&path) else {
            return AppStats::default();
        };
        serde_json::from_str::<AppStats>(&raw).unwrap_or_default()
    }

    pub fn save_stats(&self, stats: &AppStats) -> std::io::Result<()> {
        let json = serde_json::to_vec_pretty(stats).map_err(std::io::Error::other)?;
        self.write_atomic(STATS_FILE, &json)
    }

    /// Writes a per-job anonymous marker (`in_flight_<token8>.json`) atomically before OS trash syscall.
    pub fn write_in_flight_marker(
        &self,
        job_id: &str,
        started_at_unix_ms: u64,
    ) -> std::io::Result<()> {
        if self.fail_marker_writes.load(Ordering::SeqCst) {
            return Err(std::io::Error::other(
                "Simulated atomic crash-marker write failure",
            ));
        }
        let token: String = job_id.chars().take(8).collect();
        let filename = Self::marker_filename(job_id);
        let marker = InFlightCommitMarker {
            schema_version: 1,
            job_token: token,
            started_at_unix_ms,
        };
        let json = serde_json::to_vec(&marker).map_err(std::io::Error::other)?;
        self.write_atomic(&filename, &json)
    }

    pub fn clear_in_flight_marker(&self, job_id: &str) -> std::io::Result<()> {
        let _guard = self
            .io_lock
            .lock()
            .map_err(|_| std::io::Error::other("persistence mutex poisoned"))?;
        let path = self.base_dir.join(Self::marker_filename(job_id));
        if path.exists() {
            fs::remove_file(path)?;
        }
        Ok(())
    }

    pub fn clear_all_in_flight_markers(&self) -> std::io::Result<()> {
        let _guard = self
            .io_lock
            .lock()
            .map_err(|_| std::io::Error::other("persistence mutex poisoned"))?;
        let legacy = self.base_dir.join(IN_FLIGHT_LEGACY_FILE);
        if legacy.exists() {
            let _ = fs::remove_file(legacy);
        }
        if let Ok(entries) = fs::read_dir(&self.base_dir) {
            for entry in entries.flatten() {
                let name = entry.file_name();
                let name_str = name.to_string_lossy();
                if name_str.starts_with(IN_FLIGHT_PREFIX) && name_str.ends_with(".json") {
                    let _ = fs::remove_file(entry.path());
                }
            }
        }
        Ok(())
    }

    /// Reads all unrecovered per-job crash markers (plus legacy marker if present) and collapses
    /// them into an anonymous summary notice without touching or retrying any job.
    pub fn read_in_flight_markers(&self) -> Vec<CrashRecoveryNotice> {
        let mut notices = Vec::new();
        if let Ok(entries) = fs::read_dir(&self.base_dir) {
            for entry in entries.flatten() {
                let name = entry.file_name();
                let name_str = name.to_string_lossy();
                if !name_str.starts_with(IN_FLIGHT_PREFIX) || !name_str.ends_with(".json") {
                    continue;
                }
                if let Ok(raw) = fs::read_to_string(entry.path()) {
                    if let Ok(marker) = serde_json::from_str::<InFlightCommitMarker>(&raw) {
                        if marker.schema_version == 1 {
                            notices.push(CrashRecoveryNotice {
                                job_token: marker.job_token,
                                started_at_unix_ms: marker.started_at_unix_ms,
                            });
                        }
                    }
                }
            }
        }
        notices.sort_by(|a, b| a.job_token.cmp(&b.job_token));
        notices
    }

    pub fn read_in_flight_marker(&self) -> Option<CrashRecoveryNotice> {
        let notices = self.read_in_flight_markers();
        if notices.is_empty() {
            return None;
        }
        let tokens: Vec<String> = notices.iter().map(|n| n.job_token.clone()).collect();
        let latest_ts = notices
            .iter()
            .map(|n| n.started_at_unix_ms)
            .max()
            .unwrap_or(0);
        Some(CrashRecoveryNotice {
            job_token: tokens.join(","),
            started_at_unix_ms: latest_ts,
        })
    }
}
