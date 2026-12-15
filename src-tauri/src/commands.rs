use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeCapabilities {
    pub platform: &'static str,
    pub trash_mode_supported: bool,
    pub native_drop_supported: bool,
    pub milestone: &'static str,
}

/// M0 safe capability probe. Does not expose filesystem paths or deletion APIs.
#[tauri::command]
pub fn get_runtime_capabilities() -> RuntimeCapabilities {
    RuntimeCapabilities {
        platform: std::env::consts::OS,
        trash_mode_supported: false,
        native_drop_supported: false,
        milestone: "M0",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn m0_capabilities_keep_trash_disabled() {
        let caps = get_runtime_capabilities();
        assert!(!caps.trash_mode_supported);
        assert!(!caps.native_drop_supported);
        assert_eq!(caps.milestone, "M0");
    }
}
