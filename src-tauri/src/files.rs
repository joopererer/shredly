//! Local image security inspection, OS file-identity verification, and bounded decoding.
//!
//! Security rules enforced here:
//! - Only ordinary local files on fixed/removable local disks (never directories, symlinks,
//!   NTFS junctions, reparse points, hardlinks with nlink > 1, UNC/network drives, device nodes,
//!   or offline/cloud placeholder files).
//! - Validates extension, magic bytes, and actual image decoder format together.
//! - Enforces 50 MiB file size limit, 40 MP pixel limit, and max 1 concurrent decode.
//! - Captures file identity (volume ID, file ID / inode, size, mtime, SHA-256 content digest)
//!   and re-verifies identity immediately before any TrashAdapter commit.

use std::fs::{File, OpenOptions};
use std::io::{Cursor, Read};
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;

use image::imageops::FilterType;
use image::{ImageDecoder, ImageFormat, ImageReader, Limits};
use sha2::{Digest, Sha256};

pub const MAX_IMAGE_BYTES: u64 = 50 * 1024 * 1024; // 50 MiB
pub const MAX_IMAGE_PIXELS: u64 = 40_000_000; // 40 MP
pub const MAX_IMAGE_DIMENSION: u32 = 16_384;
pub const MAX_DECODE_ALLOC_BYTES: u64 = 256 * 1024 * 1024;
pub const MAX_PREVIEW_LONG_EDGE: u32 = 1536;

/// Limits concurrent image decoding to 1 per DEVELOPMENT.md §10.
static DECODE_SEMAPHORE: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileValidationErrorCode {
    InvalidFileType,
    EmptyFile,
    FileTooLarge,
    DimensionsTooLarge,
    ImageDecodeFailed,
    UnsafeFileLocation,
    FileIdentityChanged,
}

impl FileValidationErrorCode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::InvalidFileType => "INVALID_FILE_TYPE",
            Self::EmptyFile => "EMPTY_FILE",
            Self::FileTooLarge => "FILE_TOO_LARGE",
            Self::DimensionsTooLarge => "DIMENSIONS_TOO_LARGE",
            Self::ImageDecodeFailed => "IMAGE_DECODE_FAILED",
            Self::UnsafeFileLocation => "UNSAFE_FILE_LOCATION",
            Self::FileIdentityChanged => "FILE_IDENTITY_CHANGED",
        }
    }
}

#[derive(Debug, Clone)]
pub struct FileValidationError {
    pub code: FileValidationErrorCode,
    pub detail: String,
}

impl FileValidationError {
    pub fn new(code: FileValidationErrorCode, detail: impl Into<String>) -> Self {
        Self {
            code,
            detail: detail.into(),
        }
    }
}

impl std::fmt::Display for FileValidationError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.code.as_str(), self.detail)
    }
}

impl std::error::Error for FileValidationError {}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileIdentity {
    pub volume_id: u64,
    pub file_id: u64,
    pub bytes: u64,
    pub modified_nanos: Option<u128>,
    pub nlink: u64,
    pub content_digest: [u8; 32],
}

#[derive(Debug, Clone)]
pub struct VerifiedFileSnapshot {
    /// Held strictly inside Rust backend; never serialized to WebView or logs.
    pub canonical_path: PathBuf,
    pub display_name: String,
    pub mime_type: String,
    pub width: u32,
    pub height: u32,
    pub identity: FileIdentity,
}

#[derive(Debug)]
pub struct ValidatedImageImport {
    pub snapshot: VerifiedFileSnapshot,
    pub preview_png: Vec<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SupportedImageKind {
    Png,
    Jpeg,
    Webp,
}

impl SupportedImageKind {
    pub fn mime_type(self) -> &'static str {
        match self {
            Self::Png => "image/png",
            Self::Jpeg => "image/jpeg",
            Self::Webp => "image/webp",
        }
    }

    pub fn image_format(self) -> ImageFormat {
        match self {
            Self::Png => ImageFormat::Png,
            Self::Jpeg => ImageFormat::Jpeg,
            Self::Webp => ImageFormat::WebP,
        }
    }
}

pub fn kind_from_extension(path: &Path) -> Option<SupportedImageKind> {
    let ext = path.extension()?.to_str()?.to_ascii_lowercase();
    match ext.as_str() {
        "png" => Some(SupportedImageKind::Png),
        "jpg" | "jpeg" => Some(SupportedImageKind::Jpeg),
        "webp" => Some(SupportedImageKind::Webp),
        _ => None,
    }
}

pub fn detect_kind_from_magic_bytes(header: &[u8]) -> Option<SupportedImageKind> {
    if header.len() >= 8 && header[0..8] == [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] {
        return Some(SupportedImageKind::Png);
    }
    if header.len() >= 3 && header[0..3] == [0xFF, 0xD8, 0xFF] {
        return Some(SupportedImageKind::Jpeg);
    }
    if header.len() >= 12 && &header[0..4] == b"RIFF" && &header[8..12] == b"WEBP" {
        return Some(SupportedImageKind::Webp);
    }
    None
}

#[cfg(windows)]
pub fn has_forbidden_windows_attributes(attrs: u32) -> bool {
    use windows_sys::Win32::Storage::FileSystem::{
        FILE_ATTRIBUTE_DEVICE, FILE_ATTRIBUTE_OFFLINE, FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS,
        FILE_ATTRIBUTE_RECALL_ON_OPEN, FILE_ATTRIBUTE_REPARSE_POINT,
    };
    let forbidden = FILE_ATTRIBUTE_REPARSE_POINT
        | FILE_ATTRIBUTE_OFFLINE
        | FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS
        | FILE_ATTRIBUTE_RECALL_ON_OPEN
        | FILE_ATTRIBUTE_DEVICE;
    (attrs & forbidden) != 0
}

pub fn check_path_syntax_for_audit(path: &Path) -> Result<(), FileValidationError> {
    validate_path_syntax(path)
}

fn validate_path_syntax(path: &Path) -> Result<(), FileValidationError> {
    let raw = path.as_os_str();
    if raw.is_empty() {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Empty file path",
        ));
    }
    if !path.is_absolute() {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Relative paths are not permitted",
        ));
    }

    #[cfg(windows)]
    {
        use std::path::Prefix;
        let mut comps = path.components();
        match comps.next() {
            Some(Component::Prefix(prefix)) => match prefix.kind() {
                Prefix::Disk(_) | Prefix::VerbatimDisk(_) => {
                    if !matches!(comps.next(), Some(Component::RootDir)) {
                        return Err(FileValidationError::new(
                            FileValidationErrorCode::UnsafeFileLocation,
                            "Drive-relative paths are rejected",
                        ));
                    }
                }
                Prefix::UNC(_, _) | Prefix::VerbatimUNC(_, _) | Prefix::DeviceNS(_) => {
                    return Err(FileValidationError::new(
                        FileValidationErrorCode::UnsafeFileLocation,
                        "Network UNC and device namespace paths are rejected",
                    ));
                }
                Prefix::Verbatim(_) => {
                    return Err(FileValidationError::new(
                        FileValidationErrorCode::UnsafeFileLocation,
                        "Unsupported verbatim prefix",
                    ));
                }
            },
            _ => {
                return Err(FileValidationError::new(
                    FileValidationErrorCode::UnsafeFileLocation,
                    "Missing local disk drive prefix",
                ));
            }
        }
    }

    for comp in path.components() {
        match comp {
            Component::Prefix(_) | Component::RootDir => {}
            Component::CurDir | Component::ParentDir => {
                return Err(FileValidationError::new(
                    FileValidationErrorCode::UnsafeFileLocation,
                    "Dot or parent path segments are rejected",
                ));
            }
            Component::Normal(segment) => {
                let s = segment.to_string_lossy();
                if s.contains('\0') {
                    return Err(FileValidationError::new(
                        FileValidationErrorCode::UnsafeFileLocation,
                        "NUL byte in path",
                    ));
                }
                #[cfg(windows)]
                {
                    if s.ends_with('.') || s.ends_with(' ') || s.contains(':') {
                        return Err(FileValidationError::new(
                            FileValidationErrorCode::UnsafeFileLocation,
                            "Suspicious Windows path segment (stream or trailing dot/space)",
                        ));
                    }
                    if is_windows_reserved_device_name(&s) {
                        return Err(FileValidationError::new(
                            FileValidationErrorCode::UnsafeFileLocation,
                            "Reserved Windows DOS device name rejected",
                        ));
                    }
                }
            }
        }
    }

    if path.file_name().is_none() {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Path does not refer to a file",
        ));
    }
    Ok(())
}

#[cfg(windows)]
fn is_windows_reserved_device_name(segment: &str) -> bool {
    let stem = segment.split('.').next().unwrap_or(segment).trim_end();
    let upper = stem.to_ascii_uppercase();
    matches!(
        upper.as_str(),
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "CONIN$"
            | "CONOUT$"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
    )
}

#[cfg(windows)]
fn strip_verbatim_prefix(path: &Path) -> PathBuf {
    let raw = path.to_string_lossy();
    if let Some(rest) = raw.strip_prefix(r"\\?\") {
        PathBuf::from(rest)
    } else {
        path.to_path_buf()
    }
}

#[cfg(windows)]
fn validate_local_drive_and_ancestors(path: &Path) -> Result<(), FileValidationError> {
    use std::os::windows::ffi::OsStrExt;
    use std::os::windows::fs::MetadataExt;
    use windows_sys::Win32::Storage::FileSystem::{
        GetDriveTypeW, FILE_ATTRIBUTE_DEVICE, FILE_ATTRIBUTE_DIRECTORY, FILE_ATTRIBUTE_OFFLINE,
        FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS, FILE_ATTRIBUTE_RECALL_ON_OPEN,
        FILE_ATTRIBUTE_REPARSE_POINT,
    };

    // Strip \\?\ verbatim prefix if caller passed a canonicalized path
    let normalized = strip_verbatim_prefix(path);
    let mut comps = normalized.components();
    let Some(Component::Prefix(prefix)) = comps.next() else {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Missing disk prefix",
        ));
    };

    let drive_letter = match prefix.kind() {
        std::path::Prefix::Disk(d) | std::path::Prefix::VerbatimDisk(d) => d as char,
        _ => {
            return Err(FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Only local drive letters are allowed",
            ));
        }
    };

    let root_str = format!("{drive_letter}:\\");
    let root_wide: Vec<u16> = std::ffi::OsStr::new(&root_str)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    // DRIVE_UNKNOWN=0, DRIVE_NO_ROOT_DIR=1, DRIVE_REMOVABLE=2, DRIVE_FIXED=3, DRIVE_REMOTE=4
    let drive_type = unsafe { GetDriveTypeW(root_wide.as_ptr()) };
    if drive_type != 2 && drive_type != 3 {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            format!("Unsupported or network drive type ({drive_type})"),
        ));
    }

    // Walk every ancestor directory and leaf using symlink_metadata to block junctions/symlinks/cloud folders.
    let forbidden_attrs = FILE_ATTRIBUTE_REPARSE_POINT
        | FILE_ATTRIBUTE_OFFLINE
        | FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS
        | FILE_ATTRIBUTE_RECALL_ON_OPEN
        | FILE_ATTRIBUTE_DEVICE;

    let mut current = PathBuf::from(&root_str);
    let normal_segments: Vec<_> = normalized
        .components()
        .filter_map(|c| match c {
            Component::Normal(s) => Some(s.to_owned()),
            _ => None,
        })
        .collect();

    for (idx, seg) in normal_segments.iter().enumerate() {
        current.push(seg);
        let meta = std::fs::symlink_metadata(&current).map_err(|_| {
            FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Path component could not be inspected",
            )
        })?;
        if meta.file_type().is_symlink() {
            return Err(FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Symlink rejected in path chain",
            ));
        }
        let attrs = meta.file_attributes();
        if (attrs & forbidden_attrs) != 0 {
            return Err(FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Reparse point, junction, offline, or cloud placeholder rejected",
            ));
        }
        let is_leaf = idx + 1 == normal_segments.len();
        if is_leaf {
            if !meta.file_type().is_file() || (attrs & FILE_ATTRIBUTE_DIRECTORY) != 0 {
                return Err(FileValidationError::new(
                    FileValidationErrorCode::UnsafeFileLocation,
                    "Target must be an ordinary regular file",
                ));
            }
        } else if !meta.file_type().is_dir() {
            return Err(FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Non-directory parent segment rejected",
            ));
        }
    }

    Ok(())
}

#[cfg(not(windows))]
fn validate_local_drive_and_ancestors(path: &Path) -> Result<(), FileValidationError> {
    let mut current = PathBuf::from("/");
    let normal_segments: Vec<_> = path
        .components()
        .filter_map(|c| match c {
            Component::Normal(s) => Some(s.to_owned()),
            _ => None,
        })
        .collect();

    for (idx, seg) in normal_segments.iter().enumerate() {
        current.push(seg);
        let meta = std::fs::symlink_metadata(&current).map_err(|_| {
            FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Path component could not be inspected",
            )
        })?;
        if meta.file_type().is_symlink() {
            return Err(FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Symlink rejected in path chain",
            ));
        }
        let is_leaf = idx + 1 == normal_segments.len();
        if is_leaf && !meta.file_type().is_file() {
            return Err(FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Target must be an ordinary regular file",
            ));
        }
    }
    Ok(())
}

#[cfg(windows)]
fn open_safe_and_extract_identity(
    path: &Path,
) -> Result<(File, PathBuf, FileIdentity), FileValidationError> {
    use std::os::windows::fs::OpenOptionsExt;
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::Foundation::HANDLE;
    use windows_sys::Win32::Storage::FileSystem::{
        GetFileInformationByHandle, GetFileType, GetFinalPathNameByHandleW,
        BY_HANDLE_FILE_INFORMATION, FILE_ATTRIBUTE_DEVICE, FILE_ATTRIBUTE_DIRECTORY,
        FILE_ATTRIBUTE_OFFLINE, FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS,
        FILE_ATTRIBUTE_RECALL_ON_OPEN, FILE_ATTRIBUTE_REPARSE_POINT, FILE_FLAG_OPEN_REPARSE_POINT,
        FILE_SHARE_READ, FILE_TYPE_DISK, VOLUME_NAME_DOS,
    };

    let normalized = strip_verbatim_prefix(path);
    // Deny FILE_SHARE_WRITE and FILE_SHARE_DELETE during handle inspection and SHA-256 read
    // so identity metadata and hashed bytes cannot diverge mid-read (note: handle must close
    // before path-based Shell RecycleItem, so T8 post-close window still exists).
    let file = OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
        .open(&normalized)
        .map_err(|_| {
            FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Unable to open local file safely",
            )
        })?;

    let handle = file.as_raw_handle() as HANDLE;
    let file_type = unsafe { GetFileType(handle) };
    if file_type != FILE_TYPE_DISK {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Non-disk handle (pipe/device/char) rejected",
        ));
    }

    let mut info: BY_HANDLE_FILE_INFORMATION = unsafe { std::mem::zeroed() };
    let ok = unsafe { GetFileInformationByHandle(handle, &mut info) };
    if ok == 0 {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Could not query handle file identity",
        ));
    }

    let forbidden = FILE_ATTRIBUTE_DIRECTORY
        | FILE_ATTRIBUTE_REPARSE_POINT
        | FILE_ATTRIBUTE_OFFLINE
        | FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS
        | FILE_ATTRIBUTE_RECALL_ON_OPEN
        | FILE_ATTRIBUTE_DEVICE;
    if (info.dwFileAttributes & forbidden) != 0 {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Opened handle has forbidden file attributes",
        ));
    }

    if info.nNumberOfLinks > 1 {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            format!("Hardlinked file rejected (nlink={})", info.nNumberOfLinks),
        ));
    }

    let mut buf = vec![0u16; 32768];
    let len = unsafe {
        GetFinalPathNameByHandleW(handle, buf.as_mut_ptr(), buf.len() as u32, VOLUME_NAME_DOS)
    };
    if len == 0 || (len as usize) >= buf.len() {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Failed to resolve final handle path",
        ));
    }
    let final_raw = String::from_utf16_lossy(&buf[..len as usize]);
    let final_clean = strip_verbatim_prefix(Path::new(&final_raw));

    // If GetFinalPathNameByHandleW returned a UNC or non-local path (e.g. subst/SMB redirect), reject it!
    validate_path_syntax(&final_clean)?;
    validate_local_drive_and_ancestors(&final_clean)?;
    let target_name = normalized.file_name().map(|s| s.to_string_lossy());
    let final_name = final_clean.file_name().map(|s| s.to_string_lossy());
    match (target_name, final_name) {
        (Some(t), Some(f)) if t.eq_ignore_ascii_case(&f) => {}
        _ => {
            return Err(FileValidationError::new(
                FileValidationErrorCode::UnsafeFileLocation,
                "Handle final filename differs from target path",
            ));
        }
    }

    let meta = file.metadata().map_err(|_| {
        FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Failed to read handle metadata",
        )
    })?;
    let modified_nanos = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos());

    let bytes = ((info.nFileSizeHigh as u64) << 32) | (info.nFileSizeLow as u64);
    let file_id = ((info.nFileIndexHigh as u64) << 32) | (info.nFileIndexLow as u64);

    let identity = FileIdentity {
        volume_id: info.dwVolumeSerialNumber as u64,
        file_id,
        bytes,
        modified_nanos,
        nlink: info.nNumberOfLinks as u64,
        content_digest: [0u8; 32],
    };

    Ok((file, final_clean, identity))
}

#[cfg(not(windows))]
fn open_safe_and_extract_identity(
    path: &Path,
) -> Result<(File, PathBuf, FileIdentity), FileValidationError> {
    use std::os::unix::fs::MetadataExt;

    let pre_meta = std::fs::symlink_metadata(path).map_err(|_| {
        FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Cannot inspect target metadata",
        )
    })?;
    if pre_meta.file_type().is_symlink() || !pre_meta.file_type().is_file() {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Target is not an ordinary regular file",
        ));
    }
    if pre_meta.nlink() > 1 {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Hardlinked file rejected",
        ));
    }

    let file = OpenOptions::new().read(true).open(path).map_err(|_| {
        FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Unable to open local file",
        )
    })?;

    let meta = file.metadata().map_err(|_| {
        FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Cannot read opened handle metadata",
        )
    })?;
    if !meta.file_type().is_file()
        || meta.dev() != pre_meta.dev()
        || meta.ino() != pre_meta.ino()
        || meta.nlink() > 1
    {
        return Err(FileValidationError::new(
            FileValidationErrorCode::UnsafeFileLocation,
            "Opened handle identity mismatch or hardlink",
        ));
    }

    let modified_nanos = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos());

    let identity = FileIdentity {
        volume_id: meta.dev(),
        file_id: meta.ino(),
        bytes: meta.len(),
        modified_nanos,
        nlink: meta.nlink(),
        content_digest: [0u8; 32],
    };

    Ok((file, path.to_path_buf(), identity))
}

fn read_bounded_bytes(file: File) -> Result<(Vec<u8>, [u8; 32]), FileValidationError> {
    let mut limited = file.take(MAX_IMAGE_BYTES + 1);
    let mut bytes = Vec::new();
    limited.read_to_end(&mut bytes).map_err(|_| {
        FileValidationError::new(
            FileValidationErrorCode::ImageDecodeFailed,
            "Failed reading image bytes",
        )
    })?;

    if bytes.is_empty() {
        return Err(FileValidationError::new(
            FileValidationErrorCode::EmptyFile,
            "File is empty",
        ));
    }
    if (bytes.len() as u64) > MAX_IMAGE_BYTES {
        return Err(FileValidationError::new(
            FileValidationErrorCode::FileTooLarge,
            "File exceeds 50 MiB limit",
        ));
    }

    let digest: [u8; 32] = Sha256::digest(&bytes).into();
    Ok((bytes, digest))
}

pub fn validate_and_decode_local_image(
    path: &Path,
) -> Result<ValidatedImageImport, FileValidationError> {
    validate_path_syntax(path)?;
    validate_local_drive_and_ancestors(path)?;

    let ext_kind = kind_from_extension(path).ok_or_else(|| {
        FileValidationError::new(
            FileValidationErrorCode::InvalidFileType,
            "Unsupported image extension",
        )
    })?;

    let (file, resolved_path, mut identity) = open_safe_and_extract_identity(path)?;
    let (bytes, digest) = read_bounded_bytes(file)?;
    identity.content_digest = digest;
    identity.bytes = bytes.len() as u64;

    let magic_kind = detect_kind_from_magic_bytes(&bytes).ok_or_else(|| {
        FileValidationError::new(
            FileValidationErrorCode::InvalidFileType,
            "Unrecognized image magic bytes",
        )
    })?;

    if magic_kind != ext_kind {
        return Err(FileValidationError::new(
            FileValidationErrorCode::InvalidFileType,
            "File extension does not match magic bytes",
        ));
    }

    // Fast preflight for PNG IHDR dimensions before allocating any decoder state.
    if ext_kind == SupportedImageKind::Png && bytes.len() >= 24 && &bytes[12..16] == b"IHDR" {
        let pre_w = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
        let pre_h = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
        if pre_w == 0 || pre_h == 0 {
            return Err(FileValidationError::new(
                FileValidationErrorCode::ImageDecodeFailed,
                "Zero-dimension PNG IHDR rejected",
            ));
        }
        if (pre_w as u64).saturating_mul(pre_h as u64) > MAX_IMAGE_PIXELS {
            return Err(FileValidationError::new(
                FileValidationErrorCode::DimensionsTooLarge,
                "PNG IHDR dimensions exceed 40 MP safety limit",
            ));
        }
    }

    let _decode_guard = DECODE_SEMAPHORE.lock().map_err(|_| {
        FileValidationError::new(
            FileValidationErrorCode::ImageDecodeFailed,
            "Decoder lock poisoned",
        )
    })?;

    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_IMAGE_DIMENSION);
    limits.max_image_height = Some(MAX_IMAGE_DIMENSION);
    limits.max_alloc = Some(MAX_DECODE_ALLOC_BYTES);

    let mut reader = ImageReader::new(Cursor::new(&bytes))
        .with_guessed_format()
        .map_err(|_| {
            FileValidationError::new(
                FileValidationErrorCode::ImageDecodeFailed,
                "Failed to inspect image header",
            )
        })?;
    reader.limits(limits);

    let detected_format = reader.format().ok_or_else(|| {
        FileValidationError::new(
            FileValidationErrorCode::InvalidFileType,
            "Decoder could not detect image format",
        )
    })?;
    if detected_format != ext_kind.image_format() {
        return Err(FileValidationError::new(
            FileValidationErrorCode::InvalidFileType,
            "Decoded image format mismatches extension and magic bytes",
        ));
    }

    let mut decoder = reader.into_decoder().map_err(|err| match err {
        image::ImageError::Limits(_) => FileValidationError::new(
            FileValidationErrorCode::DimensionsTooLarge,
            "Image exceeds decoder dimension or memory limits",
        ),
        _ => FileValidationError::new(
            FileValidationErrorCode::ImageDecodeFailed,
            "Corrupted image stream",
        ),
    })?;

    let (raw_w, raw_h) = decoder.dimensions();
    if raw_w == 0 || raw_h == 0 {
        return Err(FileValidationError::new(
            FileValidationErrorCode::ImageDecodeFailed,
            "Zero-dimension image rejected",
        ));
    }
    let pixel_count = (raw_w as u64).saturating_mul(raw_h as u64);
    if pixel_count > MAX_IMAGE_PIXELS {
        return Err(FileValidationError::new(
            FileValidationErrorCode::DimensionsTooLarge,
            format!("Image pixel count {pixel_count} exceeds {MAX_IMAGE_PIXELS}"),
        ));
    }

    let orientation = decoder
        .orientation()
        .unwrap_or(image::metadata::Orientation::NoTransforms);
    let mut dynamic_img = image::DynamicImage::from_decoder(decoder).map_err(|_| {
        FileValidationError::new(
            FileValidationErrorCode::ImageDecodeFailed,
            "Image decode failed or exceeded decoder limits",
        )
    })?;
    dynamic_img.apply_orientation(orientation);

    let oriented_w = dynamic_img.width();
    let oriented_h = dynamic_img.height();
    let max_edge = oriented_w.max(oriented_h);
    let preview_img = if max_edge > MAX_PREVIEW_LONG_EDGE {
        let scale = MAX_PREVIEW_LONG_EDGE as f64 / max_edge as f64;
        let target_w = ((oriented_w as f64 * scale).round() as u32).max(1);
        let target_h = ((oriented_h as f64 * scale).round() as u32).max(1);
        dynamic_img.resize_exact(target_w, target_h, FilterType::Triangle)
    } else {
        dynamic_img
    };

    let mut preview_png = Vec::new();
    preview_img
        .write_to(&mut Cursor::new(&mut preview_png), ImageFormat::Png)
        .map_err(|_| {
            FileValidationError::new(
                FileValidationErrorCode::ImageDecodeFailed,
                "Failed to encode memory preview PNG",
            )
        })?;

    let display_name = resolved_path
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| String::from("image"));

    Ok(ValidatedImageImport {
        snapshot: VerifiedFileSnapshot {
            canonical_path: resolved_path,
            display_name,
            mime_type: ext_kind.mime_type().to_string(),
            width: oriented_w,
            height: oriented_h,
            identity,
        },
        preview_png,
    })
}

/// Re-verifies path safety, file attributes, file ID, size, mtime, and SHA-256 content
/// immediately before TrashAdapter execution. Fails closed on any mismatch.
///
/// Note: A microsecond-scale OS TOCTOU window remains after closing this verification handle
/// because OS trash APIs accept paths rather than open file handles.
pub fn verify_identity_before_commit(
    snapshot: &VerifiedFileSnapshot,
) -> Result<PathBuf, FileValidationError> {
    validate_path_syntax(&snapshot.canonical_path)?;
    validate_local_drive_and_ancestors(&snapshot.canonical_path)?;

    let (file, resolved_path, current_id) =
        open_safe_and_extract_identity(&snapshot.canonical_path)?;
    let (bytes, digest) = read_bounded_bytes(file)?;

    if resolved_path != snapshot.canonical_path
        || current_id.volume_id != snapshot.identity.volume_id
        || current_id.file_id != snapshot.identity.file_id
        || (bytes.len() as u64) != snapshot.identity.bytes
        || current_id.modified_nanos != snapshot.identity.modified_nanos
        || current_id.nlink != 1
        || digest != snapshot.identity.content_digest
    {
        return Err(FileValidationError::new(
            FileValidationErrorCode::FileIdentityChanged,
            "File identity, metadata, or content changed after authorization",
        ));
    }

    Ok(resolved_path)
}
