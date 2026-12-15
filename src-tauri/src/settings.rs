//! Atomic settings persistence schema (reserved for M4/M5).

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub schema_version: u32,
    pub volume: f32,
    pub muted: bool,
    pub speed: f32,
    pub reduced_motion: bool,
    pub always_on_top: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            schema_version: 1,
            volume: 0.5,
            muted: false,
            speed: 1.0,
            reduced_motion: false,
            always_on_top: false,
        }
    }
}
