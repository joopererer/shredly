use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

pub const PORTABLE_FLAG_FILE: &str = "portable.flag";
pub const WEBVIEW2_DOWNLOAD_URL: &str = "https://developer.microsoft.com/microsoft-edge/webview2/";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PortableConfig {
    pub is_portable: bool,
    pub is_read_only: bool,
    pub app_data_dir: Option<PathBuf>,
    pub webview_data_dir: Option<PathBuf>,
}

fn verify_dir_writable(dir: &Path) -> bool {
    if fs::create_dir_all(dir).is_err() {
        return false;
    }
    let probe = dir.join(format!(".shredly_write_probe_{}", std::process::id()));
    let write_ok = OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .open(&probe)
        .and_then(|mut file| {
            file.write_all(b"ok")?;
            file.sync_all()
        })
        .is_ok();
    let _ = fs::remove_file(&probe);
    write_ok
}

/// Resolves whether the binary runs in Portable Mode (`portable.flag` beside `Shredly.exe`)
/// or Standard Installed Mode (`%LOCALAPPDATA%\app.shredly.desktop`).
///
/// - When `portable.flag` exists next to the executable and `./data` is writable, both app JSON
///   persistence (`./data/app`) and WebView2 `UserDataFolder` (`./data/webview2`) live next to the
///   executable without reading or overwriting standard installed user data.
/// - When `./data` cannot be written (e.g., read-only media or locked folder), Portable Mode runs
///   persistence in-memory (`app_data_dir = None`, `is_read_only = true`) and points WebView2 to an
///   isolated OS temp folder so standard installed data remains untouched.
pub fn resolve_portable_config(
    exe_path: &Path,
    standard_local_data_dir: Option<PathBuf>,
) -> PortableConfig {
    let Some(exe_dir) = exe_path.parent() else {
        return PortableConfig {
            is_portable: false,
            is_read_only: false,
            app_data_dir: standard_local_data_dir,
            webview_data_dir: None,
        };
    };

    if !exe_dir.join(PORTABLE_FLAG_FILE).is_file() {
        return PortableConfig {
            is_portable: false,
            is_read_only: false,
            app_data_dir: standard_local_data_dir,
            webview_data_dir: None,
        };
    }

    let data_root = exe_dir.join("data");
    let app_dir = data_root.join("app");
    let webview_dir = data_root.join("webview2");

    if verify_dir_writable(&data_root)
        && verify_dir_writable(&app_dir)
        && verify_dir_writable(&webview_dir)
    {
        return PortableConfig {
            is_portable: true,
            is_read_only: false,
            app_data_dir: Some(app_dir),
            webview_data_dir: Some(webview_dir),
        };
    }

    let ro_webview_dir = std::env::temp_dir()
        .join("shredly-portable-readonly")
        .join("webview2");
    let _ = fs::create_dir_all(&ro_webview_dir);

    PortableConfig {
        is_portable: true,
        is_read_only: true,
        app_data_dir: None,
        webview_data_dir: Some(ro_webview_dir),
    }
}

pub fn is_valid_webview2_version(version: &str) -> bool {
    let trimmed = version.trim();
    !trimmed.is_empty() && trimmed != "0.0.0.0"
}

#[cfg(target_os = "windows")]
fn read_registry_pv(
    root: windows_sys::Win32::System::Registry::HKEY,
    subkey: &str,
) -> Option<String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, KEY_READ, REG_SZ,
    };

    let subkey_wide: Vec<u16> = OsStr::new(subkey).encode_wide().chain(Some(0)).collect();
    let value_wide: Vec<u16> = OsStr::new("pv").encode_wide().chain(Some(0)).collect();
    let mut hkey: HKEY = std::ptr::null_mut();

    // SAFETY: valid null-terminated UTF-16 registry strings and out pointer; closed before returning.
    let status = unsafe { RegOpenKeyExW(root, subkey_wide.as_ptr(), 0, KEY_READ, &mut hkey) };
    if status != ERROR_SUCCESS {
        return None;
    }

    let mut reg_type: u32 = 0;
    let mut buf = [0u16; 128];
    let mut buf_bytes = (buf.len() * std::mem::size_of::<u16>()) as u32;
    let query_status = unsafe {
        RegQueryValueExW(
            hkey,
            value_wide.as_ptr(),
            std::ptr::null_mut(),
            &mut reg_type,
            buf.as_mut_ptr() as *mut u8,
            &mut buf_bytes,
        )
    };
    unsafe {
        RegCloseKey(hkey);
    }

    if query_status != ERROR_SUCCESS || reg_type != REG_SZ {
        return None;
    }
    let char_len = (buf_bytes as usize) / std::mem::size_of::<u16>();
    let slice = &buf[..char_len.min(buf.len())];
    let end = slice.iter().position(|&c| c == 0).unwrap_or(slice.len());
    Some(String::from_utf16_lossy(&slice[..end]))
}

#[cfg(target_os = "windows")]
pub fn has_webview2_runtime() -> bool {
    use windows_sys::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

    const SUBKEYS: &[&str] = &[
        r"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        r"SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
    ];
    const ROOTS: &[windows_sys::Win32::System::Registry::HKEY] =
        &[HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER];

    for &root in ROOTS {
        for &subkey in SUBKEYS {
            if let Some(pv) = read_registry_pv(root, subkey) {
                if is_valid_webview2_version(&pv) {
                    return true;
                }
            }
        }
    }
    false
}

#[cfg(not(target_os = "windows"))]
pub fn has_webview2_runtime() -> bool {
    true
}

#[cfg(target_os = "windows")]
pub fn show_missing_webview2_dialog(detail: Option<&str>) {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};

    let mut body = format!(
        "Shredly · 碎碎 需要 Microsoft Edge WebView2 运行时才能显示界面。\n\n\
        请前往微软官方页面下载安装 Evergreen Bootstrapper：\n\
        {}\n\n\
        Shredly requires Microsoft Edge WebView2 Runtime.\n\
        Please install the official Evergreen Runtime from the URL above.",
        WEBVIEW2_DOWNLOAD_URL
    );
    if let Some(extra) = detail {
        body.push_str("\n\nDetails: ");
        body.push_str(extra);
    }

    let title_w: Vec<u16> = OsStr::new("Shredly · WebView2 Runtime Required")
        .encode_wide()
        .chain(Some(0))
        .collect();
    let body_w: Vec<u16> = OsStr::new(&body).encode_wide().chain(Some(0)).collect();

    // SAFETY: valid null-terminated UTF-16 buffers on desktop UI thread.
    unsafe {
        MessageBoxW(
            std::ptr::null_mut(),
            body_w.as_ptr(),
            title_w.as_ptr(),
            MB_OK | MB_ICONERROR,
        );
    }
}

#[cfg(not(target_os = "windows"))]
pub fn show_missing_webview2_dialog(_detail: Option<&str>) {}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn standard_mode_without_flag_uses_standard_appdata_only() {
        let dir = TempDir::new().unwrap();
        let exe_path = dir.path().join("Shredly.exe");
        let std_dir = dir.path().join("standard_appdata");

        let cfg = resolve_portable_config(&exe_path, Some(std_dir.clone()));
        assert!(!cfg.is_portable);
        assert!(!cfg.is_read_only);
        assert_eq!(cfg.app_data_dir, Some(std_dir));
        assert!(cfg.webview_data_dir.is_none());
        assert!(!dir.path().join("data").exists());
    }

    #[test]
    fn portable_mode_with_chinese_and_space_path_isolates_data_locally() {
        let base = TempDir::new().unwrap();
        let portable_dir = base.path().join("便携 测试 Shredly 0.1.0");
        fs::create_dir_all(&portable_dir).unwrap();
        fs::write(portable_dir.join(PORTABLE_FLAG_FILE), b"portable\n").unwrap();
        let exe_path = portable_dir.join("Shredly.exe");
        let std_dir = base.path().join("should_not_touch_appdata");

        let cfg = resolve_portable_config(&exe_path, Some(std_dir.clone()));
        assert!(cfg.is_portable);
        assert!(!cfg.is_read_only);
        assert_eq!(
            cfg.app_data_dir,
            Some(portable_dir.join("data").join("app"))
        );
        assert_eq!(
            cfg.webview_data_dir,
            Some(portable_dir.join("data").join("webview2"))
        );
        assert!(!std_dir.exists());
    }

    #[test]
    fn portable_mode_handles_unwritable_data_location_gracefully() {
        let base = TempDir::new().unwrap();
        let portable_dir = base.path().join("locked_dir");
        fs::create_dir_all(&portable_dir).unwrap();
        fs::write(portable_dir.join(PORTABLE_FLAG_FILE), b"portable\n").unwrap();
        // Occupy `data` with a regular file so `create_dir_all(data/app)` fails deterministically without root/ACL flakes
        fs::write(portable_dir.join("data"), b"blocker").unwrap();

        let exe_path = portable_dir.join("Shredly.exe");
        let std_dir = base.path().join("standard_appdata");

        let cfg = resolve_portable_config(&exe_path, Some(std_dir.clone()));
        assert!(cfg.is_portable);
        assert!(cfg.is_read_only);
        assert!(cfg.app_data_dir.is_none());
        assert!(cfg.webview_data_dir.is_some());
        assert!(!std_dir.exists());
    }

    #[test]
    fn webview2_version_check_filters_empty_and_zero_sentinel() {
        assert!(!is_valid_webview2_version(""));
        assert!(!is_valid_webview2_version("  0.0.0.0 "));
        assert!(is_valid_webview2_version("132.0.2957.140"));
    }
}
