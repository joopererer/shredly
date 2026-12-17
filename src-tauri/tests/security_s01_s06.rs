use std::fs::{self, File};
use std::io::Write;
use std::path::Path;
use std::sync::{Arc, Barrier};
use std::time::Duration;

use image::{ImageBuffer, ImageFormat, Rgba};
#[cfg(windows)]
use shredly_lib::files::has_forbidden_windows_attributes;
use shredly_lib::files::{check_path_syntax_for_audit, validate_and_decode_local_image};
use shredly_lib::jobs::{
    JobAuthorizationSource, JobMode, JobRegistry, JobState, ManualMonotonicClock, SystemWallClock,
    TRUSTED_WINDOW_LABEL, UNDO_WINDOW_MS,
};
use shredly_lib::settings::{AppSettings, PersistenceStore};
use shredly_lib::trash_adapter::{DisabledTrashAdapter, MockBehavior, MockTrashAdapter};
use tempfile::TempDir;

fn write_synthetic_png(path: &Path, width: u32, height: u32, r: u8, g: u8, b: u8) {
    let img: ImageBuffer<Rgba<u8>, Vec<u8>> = ImageBuffer::from_fn(width, height, |x, y| {
        Rgba([
            r.wrapping_add((x % 64) as u8),
            g.wrapping_add((y % 64) as u8),
            b,
            255,
        ])
    });
    let mut out = Vec::new();
    img.write_to(&mut std::io::Cursor::new(&mut out), ImageFormat::Png)
        .expect("encode synthetic PNG");
    fs::write(path, out).expect("write synthetic PNG");
}

fn drive_to_pending_undo(
    registry: &JobRegistry,
    clock: &ManualMonotonicClock,
    path: &Path,
    mode: JobMode,
) -> String {
    let validated = validate_and_decode_local_image(path).expect("valid synthetic image");
    let job = registry
        .register_authorized_import(
            TRUSTED_WINDOW_LABEL,
            JobAuthorizationSource::NativeFileDialog,
            mode,
            validated,
        )
        .expect("register job");
    registry
        .start_job(registry.session_id(), TRUSTED_WINDOW_LABEL, &job.id, 1.0)
        .expect("start job");
    registry
        .advance_to_shredding(registry.session_id(), TRUSTED_WINDOW_LABEL, &job.id)
        .expect("advance to shredding");
    clock.advance(2_200);
    registry
        .mark_animation_complete(registry.session_id(), TRUSTED_WINDOW_LABEL, &job.id)
        .expect("complete animation");
    job.id
}

#[test]
fn s01_simulation_never_invokes_trash_adapter_and_disabled_rejects_trash() {
    let temp = TempDir::new().expect("tempdir");
    let img_path = temp.path().join("sim_sample.png");
    write_synthetic_png(&img_path, 48, 48, 220, 90, 50);
    let original_bytes = fs::read(&img_path).expect("read original");

    // 1. DisabledTrashAdapter refuses Trash mode import
    let clock = Arc::new(ManualMonotonicClock::new(100));
    let wall = Arc::new(SystemWallClock);
    let disabled_registry = JobRegistry::new(
        Arc::new(DisabledTrashAdapter),
        None,
        clock.clone(),
        wall.clone(),
    );
    let validated_for_disabled = validate_and_decode_local_image(&img_path).unwrap();
    let err = disabled_registry
        .register_authorized_import(
            TRUSTED_WINDOW_LABEL,
            JobAuthorizationSource::NativeFileDialog,
            JobMode::Trash,
            validated_for_disabled,
        )
        .unwrap_err();
    assert_eq!(err, "TRASH_NOT_AVAILABLE");

    // 2. Simulation mode with MockTrashAdapter completes without ever invoking MockTrashAdapter
    let mock = Arc::new(MockTrashAdapter::new(true));
    let sim_registry = JobRegistry::new(mock.clone(), None, clock.clone(), wall);
    let job_id = drive_to_pending_undo(&sim_registry, &clock, &img_path, JobMode::Simulation);
    let view = sim_registry
        .get_job(sim_registry.session_id(), TRUSTED_WINDOW_LABEL, &job_id)
        .unwrap()
        .unwrap();
    assert_eq!(view.state, JobState::Completed);
    assert_eq!(mock.calls().len(), 0);

    // 3. Stats increment is idempotent and never increments recycled counters
    let stats1 = sim_registry
        .record_simulation_completed(sim_registry.session_id(), TRUSTED_WINDOW_LABEL, &job_id)
        .unwrap();
    let stats2 = sim_registry
        .record_simulation_completed(sim_registry.session_id(), TRUSTED_WINDOW_LABEL, &job_id)
        .unwrap();
    assert_eq!(stats1.simulation_count, 1);
    assert_eq!(stats2.simulation_count, 1);
    assert_eq!(stats2.recycled_count, 0);
    assert_eq!(stats2.recycled_bytes, 0);
    assert_eq!(fs::read(&img_path).unwrap(), original_bytes);
}

#[test]
fn s02_undo_window_boundary_cancellation_and_race_at_most_once() {
    let temp = TempDir::new().expect("tempdir");
    let img_path = temp.path().join("undo_test.png");
    write_synthetic_png(&img_path, 64, 64, 40, 140, 210);
    let original_bytes = fs::read(&img_path).expect("read original");

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let wall = Arc::new(SystemWallClock);
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = Arc::new(JobRegistry::new(mock.clone(), None, clock.clone(), wall));

    // Too-early completion is rejected
    let validated = validate_and_decode_local_image(&img_path).unwrap();
    let early_job = registry
        .register_authorized_import(
            TRUSTED_WINDOW_LABEL,
            JobAuthorizationSource::NativeDragDrop,
            JobMode::Trash,
            validated,
        )
        .unwrap();
    registry
        .start_job(
            registry.session_id(),
            TRUSTED_WINDOW_LABEL,
            &early_job.id,
            1.0,
        )
        .unwrap();
    clock.advance(200);
    let early_err = registry
        .mark_animation_complete(registry.session_id(), TRUSTED_WINDOW_LABEL, &early_job.id)
        .unwrap_err();
    assert_eq!(early_err.code, "PREVIEW_TOO_EARLY");

    // Advance past min animation time -> enters PendingUndo
    clock.advance(2_000);
    let pending = registry
        .mark_animation_complete(registry.session_id(), TRUSTED_WINDOW_LABEL, &early_job.id)
        .unwrap();
    assert_eq!(pending.state, JobState::PendingUndo);
    assert!(
        registry
            .take_or_read_preview_png(registry.session_id(), TRUSTED_WINDOW_LABEL, &early_job.id)
            .is_err(),
        "preview bytes must be released once entering pending_undo"
    );

    // At 7,999ms (1ms before deadline), commit due returns None
    clock.advance(UNDO_WINDOW_MS - 1);
    assert!(registry.try_commit_job_due(&early_job.id).is_none());
    assert_eq!(mock.calls().len(), 0);

    // Cancel before deadline keeps original file untouched & prevents later commit
    let cancelled = registry
        .cancel_job(registry.session_id(), TRUSTED_WINDOW_LABEL, &early_job.id)
        .unwrap();
    assert_eq!(cancelled.state, JobState::Cancelled);
    clock.advance(5_000);
    assert!(registry.try_commit_job_due(&early_job.id).is_none());
    assert_eq!(mock.calls().len(), 0);
    assert_eq!(fs::read(&img_path).unwrap(), original_bytes);

    // Concurrent cancel vs commit race test (20 rounds): adapter invoked at most once per job
    for round in 0..20 {
        let round_img = temp.path().join(format!("race_{round}.png"));
        write_synthetic_png(&round_img, 32, 32, 90, 90, (round * 7) as u8);
        let race_clock = Arc::new(ManualMonotonicClock::new(0));
        let race_mock = Arc::new(MockTrashAdapter::new(true));
        let race_reg = Arc::new(JobRegistry::new(
            race_mock.clone(),
            None,
            race_clock.clone(),
            Arc::new(SystemWallClock),
        ));
        let job_id = drive_to_pending_undo(&race_reg, &race_clock, &round_img, JobMode::Trash);
        race_clock.advance(UNDO_WINDOW_MS);

        let barrier = Arc::new(Barrier::new(3));
        let reg1 = race_reg.clone();
        let j1 = job_id.clone();
        let b1 = barrier.clone();
        let t_commit1 = std::thread::spawn(move || {
            b1.wait();
            reg1.try_commit_job_due(&j1)
        });

        let reg2 = race_reg.clone();
        let j2 = job_id.clone();
        let b2 = barrier.clone();
        let t_commit2 = std::thread::spawn(move || {
            b2.wait();
            reg2.try_commit_job_due(&j2)
        });

        barrier.wait();
        let cancel_res = race_reg.cancel_job(race_reg.session_id(), TRUSTED_WINDOW_LABEL, &job_id);
        let _ = t_commit1.join();
        let _ = t_commit2.join();

        assert!(
            race_mock.calls().len() <= 1,
            "Adapter must execute at most once under concurrent race"
        );
        let final_state = race_reg
            .get_job(race_reg.session_id(), TRUSTED_WINDOW_LABEL, &job_id)
            .unwrap()
            .unwrap()
            .state;
        assert!(matches!(
            final_state,
            JobState::Cancelled | JobState::Completed
        ));
        if final_state == JobState::Completed {
            assert!(cancel_res.is_err());
            assert_eq!(race_mock.calls().len(), 1);
        } else {
            assert_eq!(race_mock.calls().len(), 0);
        }
    }
}

#[test]
fn s03_rejects_unauthorized_ids_path_injection_fake_mime_hardlinks_and_duplicates() {
    let temp = TempDir::new().expect("tempdir");
    let valid_png = temp.path().join("valid.png");
    write_synthetic_png(&valid_png, 40, 40, 10, 200, 100);

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = JobRegistry::new(mock.clone(), None, clock, Arc::new(SystemWallClock));

    // Reject untrusted authorization source, wrong window, wrong session, unknown ID
    let validated = validate_and_decode_local_image(&valid_png).unwrap();
    assert_eq!(
        registry
            .register_authorized_import(
                TRUSTED_WINDOW_LABEL,
                JobAuthorizationSource::Untrusted,
                JobMode::Simulation,
                validated,
            )
            .unwrap_err(),
        "UNAUTHORIZED_JOB"
    );

    let validated2 = validate_and_decode_local_image(&valid_png).unwrap();
    assert_eq!(
        registry
            .register_authorized_import(
                "popup",
                JobAuthorizationSource::NativeFileDialog,
                JobMode::Simulation,
                validated2,
            )
            .unwrap_err(),
        "UNAUTHORIZED_JOB"
    );

    let err_bad_session = registry
        .start_job("forged-session", TRUSTED_WINDOW_LABEL, "non-existent", 1.0)
        .unwrap_err();
    assert_eq!(err_bad_session.code, "UNAUTHORIZED_JOB");

    // Reject unsafe paths, fake MIME, empty file, directory, and hardlink
    assert_eq!(
        validate_and_decode_local_image(Path::new("relative.png"))
            .unwrap_err()
            .code
            .as_str(),
        "UNSAFE_FILE_LOCATION"
    );
    assert_eq!(
        validate_and_decode_local_image(&temp.path().join("..").join("valid.png"))
            .unwrap_err()
            .code
            .as_str(),
        "UNSAFE_FILE_LOCATION"
    );
    assert_eq!(
        validate_and_decode_local_image(Path::new(r"\\server\share\shot.png"))
            .unwrap_err()
            .code
            .as_str(),
        "UNSAFE_FILE_LOCATION"
    );
    assert_eq!(
        validate_and_decode_local_image(temp.path())
            .unwrap_err()
            .code
            .as_str(),
        "UNSAFE_FILE_LOCATION"
    );

    let empty_png = temp.path().join("empty.png");
    File::create(&empty_png).unwrap();
    assert_eq!(
        validate_and_decode_local_image(&empty_png)
            .unwrap_err()
            .code
            .as_str(),
        "EMPTY_FILE"
    );

    let fake_jpg = temp.path().join("fake.jpg");
    fs::copy(&valid_png, &fake_jpg).unwrap(); // PNG bytes with .jpg extension
    assert_eq!(
        validate_and_decode_local_image(&fake_jpg)
            .unwrap_err()
            .code
            .as_str(),
        "INVALID_FILE_TYPE"
    );

    let corrupt_png = temp.path().join("corrupt.png");
    fs::write(
        &corrupt_png,
        [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x01],
    )
    .unwrap();
    assert_eq!(
        validate_and_decode_local_image(&corrupt_png)
            .unwrap_err()
            .code
            .as_str(),
        "IMAGE_DECODE_FAILED"
    );

    // Hardlink rejection (nlink == 2)
    let hardlink_png = temp.path().join("hardlink_copy.png");
    if fs::hard_link(&valid_png, &hardlink_png).is_ok() {
        assert_eq!(
            validate_and_decode_local_image(&hardlink_png)
                .unwrap_err()
                .code
                .as_str(),
            "UNSAFE_FILE_LOCATION"
        );
        let _ = fs::remove_file(&hardlink_png);
    }

    // Duplicate image in active queue rejected
    let v_ok = validate_and_decode_local_image(&valid_png).unwrap();
    registry
        .register_authorized_import(
            TRUSTED_WINDOW_LABEL,
            JobAuthorizationSource::NativeFileDialog,
            JobMode::Simulation,
            v_ok,
        )
        .unwrap();
    let v_dup = validate_and_decode_local_image(&valid_png).unwrap();
    assert_eq!(
        registry
            .register_authorized_import(
                TRUSTED_WINDOW_LABEL,
                JobAuthorizationSource::NativeDragDrop,
                JobMode::Simulation,
                v_dup,
            )
            .unwrap_err(),
        "DUPLICATE_IMAGE"
    );
}

#[test]
fn s04_identity_or_content_change_before_commit_fails_closed() {
    let temp = TempDir::new().expect("tempdir");
    let target = temp.path().join("swap_target.png");
    write_synthetic_png(&target, 36, 36, 10, 20, 30);

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = JobRegistry::new(mock.clone(), None, clock.clone(), Arc::new(SystemWallClock));

    let job_id = drive_to_pending_undo(&registry, &clock, &target, JobMode::Trash);

    // Replace target file contents cleanly before commit
    let replacement = temp.path().join("replacement.png");
    write_synthetic_png(&replacement, 36, 36, 250, 200, 10);
    let mut f = fs::OpenOptions::new()
        .write(true)
        .truncate(true)
        .open(&target)
        .unwrap();
    f.write_all(&fs::read(&replacement).unwrap()).unwrap();
    f.sync_all().unwrap();
    drop(f);

    clock.advance(UNDO_WINDOW_MS);
    let result = registry.try_commit_job_due(&job_id).unwrap();
    assert_eq!(result.state, JobState::Failed);
    assert_eq!(result.error_code.as_deref(), Some("FILE_IDENTITY_CHANGED"));
    assert_eq!(mock.calls().len(), 0);
    assert_eq!(registry.get_stats().recycled_count, 0);

    // An actively held write handle by another writer also fails closed during pre-commit check
    let target2 = temp.path().join("open_writer_target.png");
    write_synthetic_png(&target2, 36, 36, 40, 80, 120);
    let job_id2 = drive_to_pending_undo(&registry, &clock, &target2, JobMode::Trash);
    let _active_writer = fs::OpenOptions::new().write(true).open(&target2).unwrap();
    clock.advance(UNDO_WINDOW_MS);
    let writer_blocked = registry.try_commit_job_due(&job_id2).unwrap();
    assert_eq!(writer_blocked.state, JobState::Failed);
    assert_eq!(mock.calls().len(), 0);
}

#[test]
fn s05_failure_and_unknown_never_retry_and_committing_blocks_cancel() {
    let temp = TempDir::new().expect("tempdir");
    let fail_img = temp.path().join("fail_img.png");
    let unk_img = temp.path().join("unk_img.png");
    let slow_img = temp.path().join("slow_img.png");
    write_synthetic_png(&fail_img, 24, 24, 200, 10, 10);
    write_synthetic_png(&unk_img, 24, 24, 10, 200, 10);
    write_synthetic_png(&slow_img, 24, 24, 10, 10, 200);

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = Arc::new(JobRegistry::new(
        mock.clone(),
        None,
        clock.clone(),
        Arc::new(SystemWallClock),
    ));

    // 1. Definite failure -> Failed, original file untouched, no stats increase
    mock.push_behavior(MockBehavior::DefiniteFailure {
        code: String::from("TRASH_MOVE_FAILED"),
        detail: String::from("Simulated recycle bin unavailable"),
    });
    let fail_id = drive_to_pending_undo(&registry, &clock, &fail_img, JobMode::Trash);
    clock.advance(UNDO_WINDOW_MS);
    let failed = registry.try_commit_job_due(&fail_id).unwrap();
    assert_eq!(failed.state, JobState::Failed);
    assert_eq!(failed.error_code.as_deref(), Some("TRASH_MOVE_FAILED"));
    assert!(fail_img.exists());
    assert_eq!(registry.get_stats().recycled_count, 0);

    // 2. Unknown outcome -> Unknown, no retry, no stats increase
    mock.push_behavior(MockBehavior::UnknownOutcome {
        detail: String::from("Simulated unknown syscall return"),
    });
    let unk_id = drive_to_pending_undo(&registry, &clock, &unk_img, JobMode::Trash);
    clock.advance(UNDO_WINDOW_MS);
    let unknown = registry.try_commit_job_due(&unk_id).unwrap();
    assert_eq!(unknown.state, JobState::Unknown);
    assert!(registry.try_commit_job_due(&unk_id).is_none());
    assert_eq!(registry.get_stats().recycled_count, 0);

    // 3. Delayed commit -> cancel rejected while committing, mock completion still does NOT increment real stats
    mock.push_behavior(MockBehavior::DelayedSuccess {
        delay: Duration::from_millis(180),
    });
    let slow_id = drive_to_pending_undo(&registry, &clock, &slow_img, JobMode::Trash);
    clock.advance(UNDO_WINDOW_MS);

    let barrier = Arc::new(Barrier::new(2));
    let reg_bg = registry.clone();
    let slow_bg = slow_id.clone();
    let b_bg = barrier.clone();
    let handle = std::thread::spawn(move || {
        reg_bg.try_commit_job_due_with_hook(&slow_bg, |_| {
            b_bg.wait();
        })
    });

    barrier.wait();
    let cancel_during_commit =
        registry.cancel_job(registry.session_id(), TRUSTED_WINDOW_LABEL, &slow_id);
    assert_eq!(cancel_during_commit.unwrap_err().code, "COMMIT_IN_PROGRESS");

    let completed_mock = handle.join().unwrap().unwrap();
    assert_eq!(completed_mock.state, JobState::Completed);
    assert!(completed_mock.is_mock_trash);
    assert_eq!(registry.get_stats().recycled_count, 0);
    assert_eq!(registry.get_stats().recycled_bytes, 0);
}

#[test]
fn s06_shutdown_cancels_uncommitted_and_restart_never_auto_commits() {
    let temp = TempDir::new().expect("tempdir");
    let store_dir = temp.path().join("app_data");
    let persistence = Arc::new(PersistenceStore::new(store_dir.clone()).unwrap());
    let img = temp.path().join("pending_on_close.png");
    write_synthetic_png(&img, 30, 30, 120, 120, 120);

    // Settings never persist trash mode across restarts
    let saved_settings = persistence
        .save_settings(AppSettings {
            mode: String::from("trash"),
            volume: 0.75,
            ..AppSettings::default()
        })
        .unwrap();
    assert_eq!(saved_settings.mode, "simulation");
    let (loaded, corrupt) = persistence.load_settings();
    assert!(!corrupt);
    assert_eq!(loaded.mode, "simulation");
    assert!((loaded.volume - 0.75).abs() < 1e-6);

    // Corrupt settings fall back cleanly
    fs::write(store_dir.join("settings.v1.json"), b"{bad-json").unwrap();
    let (fallback, was_corrupt) = persistence.load_settings();
    assert!(was_corrupt);
    assert_eq!(fallback, AppSettings::default());

    // Shutdown cancels PendingUndo jobs cleanly
    let clock = Arc::new(ManualMonotonicClock::new(0));
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = JobRegistry::new(
        mock.clone(),
        Some(persistence.clone()),
        clock.clone(),
        Arc::new(SystemWallClock),
    );
    let pending_id = drive_to_pending_undo(&registry, &clock, &img, JobMode::Trash);
    let cancelled = registry.shutdown_cancel_uncommitted();
    assert_eq!(cancelled.len(), 1);
    assert_eq!(cancelled[0].id, pending_id);
    assert_eq!(cancelled[0].state, JobState::Cancelled);
    clock.advance(UNDO_WINDOW_MS + 1000);
    assert!(registry.try_commit_job_due(&pending_id).is_none());
    assert_eq!(mock.calls().len(), 0);

    // Crash during commit leaves anonymous per-job marker -> surfaced on restart without retrying
    let secret_job_uuid = "12345678-dead-beef-cafe-000000000000";
    persistence
        .write_in_flight_marker(secret_job_uuid, 1_700_000_000_000)
        .unwrap();
    let marker_raw = fs::read_to_string(store_dir.join("in_flight_12345678.json")).unwrap();
    assert!(!marker_raw.contains("pending_on_close"));
    assert!(!marker_raw.contains(&temp.path().to_string_lossy().to_string()));

    let mock_after_restart = Arc::new(MockTrashAdapter::new(true));
    let restarted = JobRegistry::new(
        mock_after_restart.clone(),
        Some(persistence.clone()),
        Arc::new(ManualMonotonicClock::new(0)),
        Arc::new(SystemWallClock),
    );
    let notice = restarted
        .crash_recovery_notice()
        .expect("crash notice expected");
    assert_eq!(notice.job_token, "12345678");
    assert_eq!(mock_after_restart.calls().len(), 0);
    restarted.acknowledge_crash_recovery_notice();
    assert!(restarted.crash_recovery_notice().is_none());
}

fn crc32_bytes(data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for &byte in data {
        crc ^= byte as u32;
        for _ in 0..8 {
            crc = if (crc & 1) != 0 {
                (crc >> 1) ^ 0xEDB8_8320
            } else {
                crc >> 1
            };
        }
    }
    !crc
}

fn write_oversized_header_png(path: &Path, width: u32, height: u32) {
    let mut out = vec![0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    let mut ihdr = Vec::with_capacity(13);
    ihdr.extend_from_slice(&width.to_be_bytes());
    ihdr.extend_from_slice(&height.to_be_bytes());
    ihdr.push(8); // bit depth
    ihdr.push(6); // RGBA
    ihdr.push(0); // compression
    ihdr.push(0); // filter
    ihdr.push(0); // interlace

    let mut chunk = Vec::with_capacity(4 + ihdr.len());
    chunk.extend_from_slice(b"IHDR");
    chunk.extend_from_slice(&ihdr);
    out.extend_from_slice(&(ihdr.len() as u32).to_be_bytes());
    out.extend_from_slice(&chunk);
    out.extend_from_slice(&crc32_bytes(&chunk).to_be_bytes());

    let iend = b"IEND";
    out.extend_from_slice(&0u32.to_be_bytes());
    out.extend_from_slice(iend);
    out.extend_from_slice(&crc32_bytes(iend).to_be_bytes());
    fs::write(path, out).expect("write oversized IHDR PNG");
}

#[test]
fn s03_m5_closures_oversized_device_names_attributes_and_reparse() {
    let temp = TempDir::new().expect("tempdir");

    // 1. > 40 MP dimensions (10000 x 5000 = 50 MP) rejected without OOM
    let mega_png = temp.path().join("50mp_bomb.png");
    write_oversized_header_png(&mega_png, 10_000, 5_000);
    assert_eq!(
        validate_and_decode_local_image(&mega_png)
            .unwrap_err()
            .code
            .as_str(),
        "DIMENSIONS_TOO_LARGE"
    );

    // 2. Reject DOS reserved device names, ADS streams, trailing dots/spaces, and device namespaces
    #[cfg(windows)]
    {
        for bad_path in [
            Path::new(r"C:\tmp\CON.png"),
            Path::new(r"C:\tmp\NUL.png"),
            Path::new(r"C:\tmp\LPT1.png"),
            Path::new(r"C:\tmp\shot.png:Zone.Identifier"),
            Path::new(r"C:\tmp\trailing_space.png "),
            Path::new(r"C:\tmp\trailing_dot.png."),
            Path::new(r"\\?\UNC\server\share\shot.png"),
            Path::new(r"\\.\PhysicalDrive0"),
        ] {
            assert_eq!(
                check_path_syntax_for_audit(bad_path)
                    .unwrap_err()
                    .code
                    .as_str(),
                "UNSAFE_FILE_LOCATION",
                "Expected UNSAFE_FILE_LOCATION for {bad_path:?}"
            );
        }

        // 3. Attribute bitmask checks for cloud placeholders & reparse points
        assert!(has_forbidden_windows_attributes(0x0400)); // FILE_ATTRIBUTE_REPARSE_POINT
        assert!(has_forbidden_windows_attributes(0x1000)); // FILE_ATTRIBUTE_OFFLINE
        assert!(has_forbidden_windows_attributes(0x0040_0000)); // RECALL_ON_DATA_ACCESS
        assert!(has_forbidden_windows_attributes(0x0004_0000)); // RECALL_ON_OPEN
        assert!(has_forbidden_windows_attributes(0x0040)); // DEVICE
        assert!(!has_forbidden_windows_attributes(0x0020)); // FILE_ATTRIBUTE_ARCHIVE is normal

        // 4. Parent NTFS junction test inside isolated TempDir (unprivileged on Windows)
        let real_dir = temp.path().join("real_target_dir");
        let junction_dir = temp.path().join("junction_parent");
        fs::create_dir_all(&real_dir).unwrap();
        let target_png = real_dir.join("inside_junction.png");
        write_synthetic_png(&target_png, 32, 32, 120, 40, 200);

        let mklink_status = std::process::Command::new("cmd")
            .args([
                "/C",
                "mklink",
                "/J",
                &junction_dir.to_string_lossy(),
                &real_dir.to_string_lossy(),
            ])
            .output();
        if let Ok(out) = mklink_status {
            if out.status.success() && junction_dir.exists() {
                let via_junction = junction_dir.join("inside_junction.png");
                assert_eq!(
                    validate_and_decode_local_image(&via_junction)
                        .unwrap_err()
                        .code
                        .as_str(),
                    "UNSAFE_FILE_LOCATION",
                    "Parent NTFS junction must be rejected"
                );
                let _ = fs::remove_dir(&junction_dir);
            }
        }
    }
}

#[test]
fn s06_m5_marker_failure_aborts_before_trash_and_multi_markers_never_clobber() {
    let temp = TempDir::new().expect("tempdir");
    let store_dir = temp.path().join("app_data");
    let persistence = Arc::new(PersistenceStore::new(store_dir).unwrap());
    let img = temp.path().join("fail_marker.png");
    write_synthetic_png(&img, 32, 32, 30, 180, 90);

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = Arc::new(JobRegistry::new(
        mock.clone(),
        Some(persistence.clone()),
        clock.clone(),
        Arc::new(SystemWallClock),
    ));

    // If atomic crash-marker write fails, commit MUST fail closed BEFORE calling TrashAdapter
    let job_id = drive_to_pending_undo(&registry, &clock, &img, JobMode::Trash);
    persistence.set_fail_marker_writes_for_test(true);
    clock.advance(UNDO_WINDOW_MS);
    let aborted = registry.try_commit_job_due(&job_id).unwrap();
    assert_eq!(aborted.state, JobState::Failed);
    assert_eq!(aborted.error_code.as_deref(), Some("TRASH_MOVE_FAILED"));
    assert_eq!(mock.calls().len(), 0);
    persistence.set_fail_marker_writes_for_test(false);

    // Distinct per-job anonymous markers do not overwrite each other
    persistence
        .write_in_flight_marker("aaaa1111-0000-0000-0000-000000000001", 1000)
        .unwrap();
    persistence
        .write_in_flight_marker("bbbb2222-0000-0000-0000-000000000002", 2000)
        .unwrap();
    let markers = persistence.read_in_flight_markers();
    assert_eq!(markers.len(), 2);
    assert_eq!(markers[0].job_token, "aaaa1111");
    assert_eq!(markers[1].job_token, "bbbb2222");

    // Clearing one leaves the other intact
    persistence
        .clear_in_flight_marker("aaaa1111-0000-0000-0000-000000000001")
        .unwrap();
    let remaining = persistence.read_in_flight_markers();
    assert_eq!(remaining.len(), 1);
    assert_eq!(remaining[0].job_token, "bbbb2222");
    persistence.clear_all_in_flight_markers().unwrap();
    assert!(persistence.read_in_flight_markers().is_empty());
}

#[test]
fn s03_m6_batch_import_enforces_pending_cap_10_and_dedup() {
    use shredly_lib::commands::import_authorized_paths;
    use shredly_lib::jobs::MAX_PENDING_QUEUE;

    let temp = TempDir::new().unwrap();
    let store_dir = temp.path().join("store");
    let persistence = Arc::new(PersistenceStore::new(store_dir).unwrap());

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let registry = JobRegistry::new(
        Arc::new(DisabledTrashAdapter),
        Some(persistence.clone()),
        clock,
        Arc::new(SystemWallClock),
    );

    let mut paths = Vec::new();
    for idx in 0..(MAX_PENDING_QUEUE + 2) {
        let p = temp.path().join(format!("batch_{idx}.png"));
        write_synthetic_png(
            &p,
            32 + idx as u32,
            32 + idx as u32,
            (idx * 20) as u8,
            120,
            200,
        );
        paths.push(p);
    }

    // Also include a duplicate path inside the batch
    let mut batch = paths.clone();
    batch.push(paths[0].clone());

    let res = import_authorized_paths(
        &registry,
        JobMode::Simulation,
        JobAuthorizationSource::NativeDragDrop,
        batch,
    );

    assert_eq!(res.accepted.len(), MAX_PENDING_QUEUE);
    assert_eq!(res.rejected.len(), 3);
    assert!(res
        .rejected
        .iter()
        .all(|r| r.error_code == "QUEUE_FULL" || r.error_code == "DUPLICATE_IMAGE"));

    // Verify cut_mode and material persistence sanitize safely while mode resets to simulation
    let saved = persistence
        .save_settings(AppSettings {
            mode: String::from("trash"),
            material: String::from("auto"),
            cut_mode: String::from("micro"),
            ..AppSettings::default()
        })
        .unwrap();
    assert_eq!(saved.mode, "simulation");
    assert_eq!(saved.material, "auto");
    assert_eq!(saved.cut_mode, "micro");

    let fallback = persistence
        .save_settings(AppSettings {
            material: String::from("invalid_mat"),
            cut_mode: String::from("invalid_mode"),
            ..AppSettings::default()
        })
        .unwrap();
    assert_eq!(fallback.material, "plain_paper");
    assert_eq!(fallback.cut_mode, "strip");
}

#[test]
fn s04_m7_parent_directory_swap_junction_and_handle_share_semantics() {
    let temp = TempDir::new().expect("tempdir");

    // 1. Parent directory rename/swap between authorization and commit MUST fail closed
    let folder_a = temp.path().join("folder_a");
    let folder_b = temp.path().join("folder_b");
    fs::create_dir_all(&folder_a).unwrap();
    fs::create_dir_all(&folder_b).unwrap();
    let victim_in_a = folder_a.join("photo.png");
    let decoy_in_b = folder_b.join("photo.png");
    write_synthetic_png(&victim_in_a, 32, 32, 20, 110, 220);
    write_synthetic_png(&decoy_in_b, 32, 32, 220, 40, 40);

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = JobRegistry::new(mock.clone(), None, clock.clone(), Arc::new(SystemWallClock));
    let swap_job = drive_to_pending_undo(&registry, &clock, &victim_in_a, JobMode::Trash);

    let folder_a_backup = temp.path().join("folder_a_orig");
    fs::rename(&folder_a, &folder_a_backup).unwrap();
    fs::rename(&folder_b, &folder_a).unwrap();

    clock.advance(UNDO_WINDOW_MS);
    let swapped = registry.try_commit_job_due(&swap_job).unwrap();
    assert_eq!(swapped.state, JobState::Failed);
    assert_eq!(swapped.error_code.as_deref(), Some("FILE_IDENTITY_CHANGED"));
    assert_eq!(mock.calls().len(), 0);

    // 2. Parent directory swapped for NTFS Junction before commit MUST fail with UNSAFE_FILE_LOCATION
    #[cfg(windows)]
    {
        let junction_parent = temp.path().join("junc_swap_parent");
        let real_stage = temp.path().join("real_stage");
        fs::create_dir_all(&junction_parent).unwrap();
        fs::create_dir_all(&real_stage).unwrap();
        let stage_img = junction_parent.join("target.png");
        let decoy_img = real_stage.join("target.png");
        write_synthetic_png(&stage_img, 32, 32, 10, 200, 90);
        write_synthetic_png(&decoy_img, 32, 32, 10, 200, 90);

        let j_clock = Arc::new(ManualMonotonicClock::new(0));
        let j_mock = Arc::new(MockTrashAdapter::new(true));
        let j_reg = JobRegistry::new(
            j_mock.clone(),
            None,
            j_clock.clone(),
            Arc::new(SystemWallClock),
        );
        let j_job = drive_to_pending_undo(&j_reg, &j_clock, &stage_img, JobMode::Trash);

        fs::remove_dir_all(&junction_parent).unwrap();
        let mk = std::process::Command::new("cmd")
            .args([
                "/C",
                "mklink",
                "/J",
                &junction_parent.to_string_lossy(),
                &real_stage.to_string_lossy(),
            ])
            .output();
        if let Ok(out) = mk {
            if out.status.success() && junction_parent.exists() {
                j_clock.advance(UNDO_WINDOW_MS);
                let j_res = j_reg.try_commit_job_due(&j_job).unwrap();
                assert_eq!(j_res.state, JobState::Failed);
                assert_eq!(j_res.error_code.as_deref(), Some("UNSAFE_FILE_LOCATION"));
                assert_eq!(j_mock.calls().len(), 0);
                let _ = fs::remove_dir(&junction_parent);
            }
        }

        // 3. Reproducible Windows share-mode experiment (FILE_SHARE_READ only vs post-close TOCTOU)
        use std::os::windows::fs::OpenOptionsExt;
        use windows_sys::Win32::Storage::FileSystem::FILE_SHARE_READ;

        let lock_dir = temp.path().join("share_lock_dir");
        let lock_dir_renamed = temp.path().join("share_lock_dir_renamed");
        fs::create_dir_all(&lock_dir).unwrap();
        let lock_file = lock_dir.join("locked.png");
        write_synthetic_png(&lock_file, 24, 24, 90, 90, 90);

        let held_handle = fs::OpenOptions::new()
            .read(true)
            .share_mode(FILE_SHARE_READ)
            .open(&lock_file)
            .expect("open with FILE_SHARE_READ only");

        // While held without FILE_SHARE_WRITE/DELETE, both content write and parent dir rename fail
        assert!(
            fs::OpenOptions::new().write(true).open(&lock_file).is_err(),
            "FILE_SHARE_READ handle must block concurrent writer"
        );
        assert!(
            fs::rename(&lock_dir, &lock_dir_renamed).is_err(),
            "Omitting FILE_SHARE_DELETE on child handle must block parent dir rename while held"
        );

        // Once closed (as required before path-based Windows Shell RecycleItem), same-user rename/swap succeeds immediately
        drop(held_handle);
        assert!(
            fs::rename(&lock_dir, &lock_dir_renamed).is_ok(),
            "Dropping handle immediately re-opens parent rename / path swap window"
        );
    }
}

#[test]
fn s05_m7_concurrent_jobs_unknown_abort_and_delayed_shutdown() {
    let temp = TempDir::new().expect("tempdir");
    let store_dir = temp.path().join("store");
    let persistence = Arc::new(PersistenceStore::new(store_dir.clone()).unwrap());

    let img_a = temp.path().join("job_a.png");
    let img_b = temp.path().join("job_b.png");
    write_synthetic_png(&img_a, 32, 32, 200, 100, 50);
    write_synthetic_png(&img_b, 32, 32, 50, 100, 200);

    let clock = Arc::new(ManualMonotonicClock::new(0));
    let mock = Arc::new(MockTrashAdapter::new(true));
    let registry = Arc::new(JobRegistry::new(
        mock.clone(),
        Some(persistence.clone()),
        clock.clone(),
        Arc::new(SystemWallClock),
    ));

    // DelayedUnknown on job A + shutdown must never retry, never increment recycled stats
    mock.push_behavior(MockBehavior::DelayedUnknown {
        delay: Duration::from_millis(120),
        detail: String::from("Simulated indeterminate COM timeout"),
    });
    mock.push_behavior(MockBehavior::Success);

    let id_a = drive_to_pending_undo(&registry, &clock, &img_a, JobMode::Trash);
    let id_b = drive_to_pending_undo(&registry, &clock, &img_b, JobMode::Trash);

    // Duplicate mark_animation_complete from PendingUndo must reject cleanly
    assert_eq!(
        registry
            .mark_animation_complete(registry.session_id(), TRUSTED_WINDOW_LABEL, &id_a)
            .unwrap_err()
            .code,
        "INVALID_STATE_TRANSITION"
    );

    clock.advance(UNDO_WINDOW_MS);

    let barrier = Arc::new(Barrier::new(2));
    let r_bg = registry.clone();
    let id_a_bg = id_a.clone();
    let b_bg = barrier.clone();
    let commit_thread = std::thread::spawn(move || {
        r_bg.try_commit_job_due_with_hook(&id_a_bg, |_| {
            b_bg.wait();
        })
    });

    barrier.wait();
    assert!(registry.has_committing_jobs());
    // Shutdown cancels job_b (PendingUndo) while NOT aborting in-flight job_a commit
    let cancelled = registry.shutdown_cancel_uncommitted();
    assert_eq!(cancelled.len(), 1);
    assert_eq!(cancelled[0].id, id_b);
    assert_eq!(cancelled[0].state, JobState::Cancelled);

    let final_a = commit_thread.join().unwrap().unwrap();
    assert_eq!(final_a.state, JobState::Unknown);
    assert_eq!(final_a.error_code.as_deref(), Some("TRASH_OUTCOME_UNKNOWN"));

    // Subsequent cancel or retry on terminal Unknown/Cancelled jobs must reject cleanly
    assert!(registry.try_commit_job_due(&id_a).is_none());
    assert!(registry.try_commit_job_due(&id_b).is_none());
    assert_eq!(
        registry
            .cancel_job(registry.session_id(), TRUSTED_WINDOW_LABEL, &id_a)
            .unwrap_err()
            .code,
        "INVALID_STATE_TRANSITION"
    );
    assert_eq!(registry.get_stats().recycled_count, 0);
    assert!(persistence.read_in_flight_markers().is_empty());
}

#[test]
fn s05_m8_windows_candidate_parsing_hresult_and_locked_state() {
    use shredly_lib::trash_adapter::{
        classify_windows_recycle_hresult, to_audited_shell_parsing_name, CommitTrashRequest,
        RecycleHresultDisposition, TrashAdapter, TrashError,
    };

    // 1. Parsing name validator strips verbatim prefix cleanly and rejects unsafe forms
    #[cfg(windows)]
    {
        let parsed = to_audited_shell_parsing_name(Path::new(r"\\?\C:\Temp\sample.png")).unwrap();
        assert_eq!(parsed, r"C:\Temp\sample.png");
        assert!(to_audited_shell_parsing_name(Path::new(r"\\server\share\sample.png")).is_err());
        assert!(to_audited_shell_parsing_name(Path::new(r"C:\Temp\..\sample.png")).is_err());
    }

    // 2. Conservative HRESULT classification: known Shell pre-move blocks vs indeterminate
    assert_eq!(
        classify_windows_recycle_hresult(0x8027_0037),
        (
            "COPYENGINE_E_RECYCLE_FORCE_NUKE",
            RecycleHresultDisposition::DefinitePreMoveFailure
        )
    );
    assert_eq!(
        classify_windows_recycle_hresult(0x8027_0038),
        (
            "COPYENGINE_E_RECYCLE_SIZE_TOO_BIG",
            RecycleHresultDisposition::DefinitePreMoveFailure
        )
    );
    assert_eq!(
        classify_windows_recycle_hresult(0x8027_003A),
        (
            "COPYENGINE_E_RECYCLE_BIN_NOT_FOUND",
            RecycleHresultDisposition::DefinitePreMoveFailure
        )
    );
    assert_eq!(
        classify_windows_recycle_hresult(0x8000_FFFF).1,
        RecycleHresultDisposition::UnknownOutcome
    );

    // 3. Audit-feature Windows candidate fails closed when locked or when file swapped (0 OS trash calls)
    #[cfg(all(windows, feature = "audit-windows-recycle"))]
    {
        use shredly_lib::trash_adapter::windows_candidate::WindowsShellRecycleCandidateAdapter;

        let temp = TempDir::new().unwrap();
        let target = temp.path().join("candidate_swap.png");
        write_synthetic_png(&target, 32, 32, 80, 140, 200);
        let validated = validate_and_decode_local_image(&target).unwrap();

        let locked = WindowsShellRecycleCandidateAdapter::new_locked();
        assert!(!locked.supports_trash_mode());
        let req_locked = CommitTrashRequest {
            job_id: String::from("m8-locked"),
            snapshot: validated.snapshot.clone(),
        };
        assert!(matches!(
            locked.move_to_trash(&req_locked),
            Err(TrashError::Disabled { .. })
        ));

        // Mutate file before commit -> verify_identity_before_commit MUST abort BEFORE any Shell COM call
        write_synthetic_png(&target, 32, 32, 240, 20, 20);
        let candidate = WindowsShellRecycleCandidateAdapter::new_authorized_audit_only();
        assert!(candidate.supports_trash_mode());
        let res = candidate.move_to_trash(&req_locked);
        assert!(matches!(
            res,
            Err(TrashError::IdentityMismatch { ref code, .. }) if code == "FILE_IDENTITY_CHANGED"
        ));
    }

    // Keep unused warning quiet on non-feature runs while verifying CommitTrashRequest shape
    let _ = std::any::type_name::<CommitTrashRequest>();
    let _ = std::any::type_name::<TrashError>();
    let _ = std::any::type_name::<&dyn TrashAdapter>();
}
