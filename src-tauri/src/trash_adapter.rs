//! Audited TrashAdapter abstraction for Shredly (M4–M8).
//!
//! Security rules:
//! - Public/RC/CI/Agent builds wire `DisabledTrashAdapter` so real files are never moved.
//! - `MockTrashAdapter` records invocations in memory for automated S01-S06 verification without
//!   touching any real file or incrementing real recycled counters.
//! - Unmaintained `trash` dependency has been removed; the isolated Windows candidate adapter
//!   compiles ONLY under `#[cfg(all(windows, feature = "audit-windows-recycle"))]`, calling
//!   Microsoft `windows` crate `ITransferSource::RecycleItem` directly without `DeleteItem`
//!   fallback, without redundant parent canonicalize, and with strict STA COM lifetime cleanup.

use std::collections::VecDeque;
use std::sync::Mutex;
use std::time::Duration;

use crate::files::{verify_identity_before_commit, FileValidationError, VerifiedFileSnapshot};

#[derive(Debug, Clone)]
pub struct CommitTrashRequest {
    pub job_id: String,
    pub snapshot: VerifiedFileSnapshot,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TrashOutcome {
    /// Only returned when an OS Recycle Bin / Trash API genuinely succeeded.
    RealTrashed,
    /// Returned by `MockTrashAdapter`; never mutates files or real stats.
    MockTrashed,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TrashError {
    Disabled { detail: String },
    IdentityMismatch { code: String, detail: String },
    DefiniteFailure { code: String, detail: String },
    UnknownOutcome { detail: String },
}

impl TrashError {
    pub fn error_code(&self) -> &str {
        match self {
            Self::Disabled { .. } => "TRASH_NOT_AVAILABLE",
            Self::IdentityMismatch { code, .. } => code.as_str(),
            Self::DefiniteFailure { code, .. } => code.as_str(),
            Self::UnknownOutcome { .. } => "TRASH_OUTCOME_UNKNOWN",
        }
    }

    pub fn detail(&self) -> &str {
        match self {
            Self::Disabled { detail }
            | Self::IdentityMismatch { detail, .. }
            | Self::DefiniteFailure { detail, .. }
            | Self::UnknownOutcome { detail } => detail.as_str(),
        }
    }
}

impl From<FileValidationError> for TrashError {
    fn from(err: FileValidationError) -> Self {
        Self::IdentityMismatch {
            code: err.code.as_str().to_string(),
            detail: err.detail,
        }
    }
}

pub trait TrashAdapter: Send + Sync {
    fn kind(&self) -> &'static str;
    fn supports_trash_mode(&self) -> bool;
    fn move_to_trash(&self, request: &CommitTrashRequest) -> Result<TrashOutcome, TrashError>;
}

/// Default M4 production adapter: keeps Trash mode locked and refuses all trash commits.
#[derive(Debug, Default)]
pub struct DisabledTrashAdapter;

impl TrashAdapter for DisabledTrashAdapter {
    fn kind(&self) -> &'static str {
        "disabled"
    }

    fn supports_trash_mode(&self) -> bool {
        false
    }

    fn move_to_trash(&self, _request: &CommitTrashRequest) -> Result<TrashOutcome, TrashError> {
        Err(TrashError::Disabled {
            detail: String::from(
                "Trash mode is disabled until M5 manual platform security sign-off",
            ),
        })
    }
}

/// Audited native Recycle Bin / Trash adapter shell kept locked in default/public builds.
/// Public builds remove the unmaintained `trash` dependency and return `TRASH_NOT_AVAILABLE`;
/// the direct Windows `ITransferSource::RecycleItem` candidate is compiled ONLY in the isolated
/// `audit-windows-recycle` feature target.
#[derive(Debug)]
pub struct NativeTrashAdapter {
    authorized_for_isolated_validation: bool,
}

impl Default for NativeTrashAdapter {
    fn default() -> Self {
        Self::new_locked()
    }
}

impl NativeTrashAdapter {
    /// Locked constructor: always keeps Trash capability disabled.
    pub fn new_locked() -> Self {
        Self {
            authorized_for_isolated_validation: false,
        }
    }
}

impl TrashAdapter for NativeTrashAdapter {
    fn kind(&self) -> &'static str {
        "native"
    }

    fn supports_trash_mode(&self) -> bool {
        self.authorized_for_isolated_validation
            && cfg!(all(windows, feature = "audit-windows-recycle"))
    }

    fn move_to_trash(&self, request: &CommitTrashRequest) -> Result<TrashOutcome, TrashError> {
        if !self.supports_trash_mode() {
            return Err(TrashError::Disabled {
                detail: String::from(
                    "NativeTrashAdapter is locked (Real Trash remains NO-GO in public builds)",
                ),
            });
        }
        // Even with feature flag, NativeTrashAdapter without explicit candidate wrapper stays disabled.
        let _ = request;
        Err(TrashError::Disabled {
            detail: String::from("NativeTrashAdapter remains locked; use isolated audit candidate"),
        })
    }
}

/// Validates and normalizes an audited local disk path into a Windows Shell parsing name
/// without following parent symlinks/junctions (`to_shell_parsing_name` audit rule).
pub fn to_audited_shell_parsing_name(path: &std::path::Path) -> Result<String, TrashError> {
    use std::path::Component;

    let raw = path.to_string_lossy();
    let stripped = raw.strip_prefix(r"\\?\").unwrap_or(&raw);
    let clean = std::path::Path::new(stripped);

    if !clean.is_absolute() {
        return Err(TrashError::IdentityMismatch {
            code: String::from("UNSAFE_FILE_LOCATION"),
            detail: String::from("Non-absolute path cannot enter Shell Recycle Bin candidate"),
        });
    }

    #[cfg(windows)]
    {
        use std::path::Prefix;
        let mut comps = clean.components();
        match comps.next() {
            Some(Component::Prefix(p)) => match p.kind() {
                Prefix::Disk(_) | Prefix::VerbatimDisk(_) => {
                    if !matches!(comps.next(), Some(Component::RootDir)) {
                        return Err(TrashError::IdentityMismatch {
                            code: String::from("UNSAFE_FILE_LOCATION"),
                            detail: String::from("Drive-relative path rejected"),
                        });
                    }
                }
                _ => {
                    return Err(TrashError::IdentityMismatch {
                        code: String::from("UNSAFE_FILE_LOCATION"),
                        detail: String::from("UNC / device prefix rejected for Recycle Bin"),
                    });
                }
            },
            _ => {
                return Err(TrashError::IdentityMismatch {
                    code: String::from("UNSAFE_FILE_LOCATION"),
                    detail: String::from("Missing local drive prefix"),
                });
            }
        }
    }

    for comp in clean.components() {
        if matches!(comp, Component::CurDir | Component::ParentDir) {
            return Err(TrashError::IdentityMismatch {
                code: String::from("UNSAFE_FILE_LOCATION"),
                detail: String::from("Dot segments rejected"),
            });
        }
    }

    Ok(stripped.to_string())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RecycleHresultDisposition {
    DefinitePreMoveFailure,
    UnknownOutcome,
}

/// Conservatively classifies Windows COM / Shell `HRESULT` codes returned by
/// `ITransferSource::RecycleItem` / `SHCreateItemFromParsingName`:
/// - Well-known pre-move Shell errors map to `DefinitePreMoveFailure` (safe to preserve file, no retry).
/// - All unknown or post-transfer ambiguous `HRESULT` values map to `UnknownOutcome`.
pub fn classify_windows_recycle_hresult(
    hresult_bits: u32,
) -> (&'static str, RecycleHresultDisposition) {
    match hresult_bits {
        // Win32 mapped errors (FACILITY_WIN32 = 0x8007xxxx)
        0x8007_0002 => (
            "COPYENGINE_WIN32_FILE_NOT_FOUND",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8007_0003 => (
            "COPYENGINE_WIN32_PATH_NOT_FOUND",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8007_0005 => (
            "COPYENGINE_WIN32_ACCESS_DENIED",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8007_0020 => (
            "COPYENGINE_WIN32_SHARING_VIOLATION",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        // Shell CopyEngine (FACILITY_SHELL = 0x8027xxxx per Microsoft sherrors.h)
        0x8027_0000 => (
            "COPYENGINE_E_USER_CANCELLED",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0001 => (
            "COPYENGINE_E_CANCELLED",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0002 => (
            "COPYENGINE_E_REQUIRES_ELEVATION",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0003 => (
            "COPYENGINE_E_SAME_FILE",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0005 | 0x8027_0006 => (
            "COPYENGINE_E_INVALID_FILES",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0007 | 0x8027_0008 => (
            "COPYENGINE_E_PATH_TOO_DEEP",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0009 => (
            "COPYENGINE_E_ROOT_DIR_SRC",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_000A | 0x8027_000B => (
            "COPYENGINE_E_ACCESS_DENIED",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_000C | 0x8027_000D => (
            "COPYENGINE_E_PATH_NOT_FOUND",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_000E | 0x8027_000F => (
            "COPYENGINE_E_NET_DISCONNECT",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0010 | 0x8027_0011 => (
            "COPYENGINE_E_SHARING_VIOLATION",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0037 => (
            "COPYENGINE_E_RECYCLE_FORCE_NUKE",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0038 => (
            "COPYENGINE_E_RECYCLE_SIZE_TOO_BIG",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_0039 => (
            "COPYENGINE_E_RECYCLE_PATH_TOO_LONG",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_003A => (
            "COPYENGINE_E_RECYCLE_BIN_NOT_FOUND",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        0x8027_003C => (
            "COPYENGINE_E_ACCESSDENIED_READONLY",
            RecycleHresultDisposition::DefinitePreMoveFailure,
        ),
        _ => (
            "WINDOWS_SHELL_INDETERMINATE_HRESULT",
            RecycleHresultDisposition::UnknownOutcome,
        ),
    }
}

/// Isolated Windows `ITransferSource::RecycleItem` candidate adapter built directly on Microsoft
/// `windows` crate (`0.62.2`). Compiled ONLY under `audit-windows-recycle` feature and NEVER wired
/// into public builds (`DisabledTrashAdapter` remains mandatory in `lib.rs`).
#[cfg(all(windows, feature = "audit-windows-recycle"))]
pub mod windows_candidate {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;

    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{E_FAIL, RPC_E_CHANGED_MODE, S_FALSE, S_OK};
    use windows::Win32::System::Com::{
        CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE,
    };
    use windows::Win32::UI::Shell::{
        BHID_Transfer, FOLDERID_RecycleBinFolder, IShellItem, ITransferSource,
        SHCreateItemFromParsingName, SHGetKnownFolderItem, KF_FLAG_DEFAULT, TSF_NORMAL,
    };

    use super::{
        classify_windows_recycle_hresult, to_audited_shell_parsing_name, CommitTrashRequest,
        RecycleHresultDisposition, TrashAdapter, TrashError, TrashOutcome,
    };
    use crate::files::verify_identity_before_commit;

    struct StaComGuard {
        should_uninitialize: bool,
    }

    impl StaComGuard {
        fn enter() -> Result<Self, TrashError> {
            let hr =
                unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) };
            if hr == S_OK || hr == S_FALSE {
                Ok(Self {
                    should_uninitialize: true,
                })
            } else if hr == RPC_E_CHANGED_MODE {
                Err(TrashError::DefiniteFailure {
                    code: String::from("TRASH_MOVE_FAILED"),
                    detail: String::from(
                        "Calling thread initialized incompatible MTA COM apartment; dedicated STA worker required",
                    ),
                })
            } else {
                Err(TrashError::DefiniteFailure {
                    code: String::from("TRASH_MOVE_FAILED"),
                    detail: format!(
                        "CoInitializeEx failed before Shell access ({:#010x})",
                        hr.0 as u32
                    ),
                })
            }
        }
    }

    impl Drop for StaComGuard {
        fn drop(&mut self) {
            if self.should_uninitialize {
                unsafe { CoUninitialize() };
            }
        }
    }

    #[derive(Debug)]
    pub struct WindowsShellRecycleCandidateAdapter {
        authorized_isolated_audit_only: bool,
    }

    impl WindowsShellRecycleCandidateAdapter {
        pub fn new_locked() -> Self {
            Self {
                authorized_isolated_audit_only: false,
            }
        }

        /// Reserved exclusively for explicit owner-authorized isolated hardware trials.
        pub fn new_authorized_audit_only() -> Self {
            Self {
                authorized_isolated_audit_only: true,
            }
        }
    }

    impl TrashAdapter for WindowsShellRecycleCandidateAdapter {
        fn kind(&self) -> &'static str {
            "windows_candidate_audit"
        }

        fn supports_trash_mode(&self) -> bool {
            self.authorized_isolated_audit_only
        }

        fn move_to_trash(&self, request: &CommitTrashRequest) -> Result<TrashOutcome, TrashError> {
            if !self.authorized_isolated_audit_only {
                return Err(TrashError::Disabled {
                    detail: String::from("WindowsShellRecycleCandidateAdapter is locked"),
                });
            }

            // Re-verify path safety, attributes, FILE_SHARE_READ identity, and SHA-256 right before Shell invocation.
            let verified_path = verify_identity_before_commit(&request.snapshot)?;
            let parsing_str = to_audited_shell_parsing_name(&verified_path)?;
            let wide_path: Vec<u16> = OsStr::new(&parsing_str)
                .encode_wide()
                .chain(std::iter::once(0))
                .collect();

            // Run Shell COM sequence on an isolated STA worker thread so foreign app COM state never collides.
            let join_res = std::thread::spawn(move || -> Result<TrashOutcome, TrashError> {
                let _com = StaComGuard::enter()?;

                let recycle_bin: IShellItem = unsafe {
                    SHGetKnownFolderItem(&FOLDERID_RecycleBinFolder, KF_FLAG_DEFAULT, None)
                }
                .map_err(|err| {
                    map_shell_error("SHGetKnownFolderItem(RecycleBin)", err.code().0 as u32)
                })?;

                let item: IShellItem =
                    unsafe { SHCreateItemFromParsingName(PCWSTR(wide_path.as_ptr()), None) }
                        .map_err(|err| {
                            map_shell_error("SHCreateItemFromParsingName", err.code().0 as u32)
                        })?;

                let parent: IShellItem = unsafe { item.GetParent() }
                    .map_err(|err| map_shell_error("IShellItem::GetParent", err.code().0 as u32))?;

                let transfer: ITransferSource =
                    unsafe { parent.BindToHandler(None, &BHID_Transfer) }.map_err(|err| {
                        map_shell_error("BindToHandler(BHID_Transfer)", err.code().0 as u32)
                    })?;

                // Strictly RecycleItem ONLY; NEVER IFileOperation::DeleteItem or permanent delete fallback.
                match unsafe { transfer.RecycleItem(&item, &recycle_bin, TSF_NORMAL.0 as u32) } {
                    Ok(_recycled_item) => Ok(TrashOutcome::RealTrashed),
                    Err(err) => {
                        let bits = err.code().0 as u32;
                        Err(map_shell_error("ITransferSource::RecycleItem", bits))
                    }
                }
            })
            .join();

            match join_res {
                Ok(res) => res,
                Err(_) => Err(TrashError::UnknownOutcome {
                    detail: format!(
                        "Dedicated STA Shell worker panicked ({:#010x}); outcome indeterminate",
                        E_FAIL.0 as u32
                    ),
                }),
            }
        }
    }

    fn map_shell_error(step: &str, hresult_bits: u32) -> TrashError {
        let (symbol, disp) = classify_windows_recycle_hresult(hresult_bits);
        match disp {
            RecycleHresultDisposition::DefinitePreMoveFailure => TrashError::DefiniteFailure {
                code: String::from("TRASH_MOVE_FAILED"),
                detail: format!("{step} rejected pre-move: {symbol} ({hresult_bits:#010x})"),
            },
            RecycleHresultDisposition::UnknownOutcome => TrashError::UnknownOutcome {
                detail: format!(
                    "{step} returned indeterminate result: {symbol} ({hresult_bits:#010x})"
                ),
            },
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MockTrashCall {
    pub job_id: String,
    pub display_name: String,
    pub bytes: u64,
    pub file_id: u64,
}

#[derive(Debug, Clone)]
pub enum MockBehavior {
    Success,
    DefiniteFailure { code: String, detail: String },
    UnknownOutcome { detail: String },
    DelayedSuccess { delay: Duration },
    DelayedUnknown { delay: Duration, detail: String },
}

/// Deterministic mock adapter for M4 S01-S06 tests & isolated mock harness.
/// Performs pre-commit identity verification on the test fixture, records calls,
/// and NEVER moves, modifies, or deletes any file on disk.
#[derive(Debug)]
pub struct MockTrashAdapter {
    calls: Mutex<Vec<MockTrashCall>>,
    scripted: Mutex<VecDeque<MockBehavior>>,
    verify_identity: bool,
}

impl Default for MockTrashAdapter {
    fn default() -> Self {
        Self::new(true)
    }
}

impl MockTrashAdapter {
    pub fn new(verify_identity: bool) -> Self {
        Self {
            calls: Mutex::new(Vec::new()),
            scripted: Mutex::new(VecDeque::new()),
            verify_identity,
        }
    }

    pub fn push_behavior(&self, behavior: MockBehavior) {
        if let Ok(mut queue) = self.scripted.lock() {
            queue.push_back(behavior);
        }
    }

    pub fn calls(&self) -> Vec<MockTrashCall> {
        self.calls
            .lock()
            .map(|guard| guard.clone())
            .unwrap_or_default()
    }
}

impl TrashAdapter for MockTrashAdapter {
    fn kind(&self) -> &'static str {
        "mock"
    }

    fn supports_trash_mode(&self) -> bool {
        true
    }

    fn move_to_trash(&self, request: &CommitTrashRequest) -> Result<TrashOutcome, TrashError> {
        if self.verify_identity {
            verify_identity_before_commit(&request.snapshot)?;
        }

        if let Ok(mut calls) = self.calls.lock() {
            calls.push(MockTrashCall {
                job_id: request.job_id.clone(),
                display_name: request.snapshot.display_name.clone(),
                bytes: request.snapshot.identity.bytes,
                file_id: request.snapshot.identity.file_id,
            });
        }

        let next = self
            .scripted
            .lock()
            .ok()
            .and_then(|mut q| q.pop_front())
            .unwrap_or(MockBehavior::Success);

        match next {
            MockBehavior::Success => Ok(TrashOutcome::MockTrashed),
            MockBehavior::DefiniteFailure { code, detail } => {
                Err(TrashError::DefiniteFailure { code, detail })
            }
            MockBehavior::UnknownOutcome { detail } => Err(TrashError::UnknownOutcome { detail }),
            MockBehavior::DelayedSuccess { delay } => {
                std::thread::sleep(delay);
                Ok(TrashOutcome::MockTrashed)
            }
            MockBehavior::DelayedUnknown { delay, detail } => {
                std::thread::sleep(delay);
                Err(TrashError::UnknownOutcome { detail })
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn disabled_and_locked_native_adapters_keep_trash_disabled() {
        let disabled = DisabledTrashAdapter;
        assert!(!disabled.supports_trash_mode());
        assert_eq!(disabled.kind(), "disabled");

        let native_locked = NativeTrashAdapter::new_locked();
        assert!(!native_locked.supports_trash_mode());
        assert_eq!(native_locked.kind(), "native");
    }
}
