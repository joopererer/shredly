pub mod commands;
pub mod files;
pub mod jobs;
pub mod portable;
pub mod settings;
pub mod trash_adapter;

use std::sync::Arc;

use tauri::{
    DragDropEvent, Emitter, LogicalPosition, LogicalSize, Manager, RunEvent, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};

use crate::commands::{import_authorized_paths, BackendState};
use crate::jobs::{
    JobAuthorizationSource, JobRegistry, SystemMonotonicClock, SystemWallClock,
    TRUSTED_WINDOW_LABEL,
};
use crate::portable::{
    has_webview2_runtime, resolve_portable_config, show_missing_webview2_dialog,
};
use crate::settings::{PersistenceStore, WindowBounds};
use crate::trash_adapter::DisabledTrashAdapter;

/// Clamps restored window dimensions and position strictly within an available visible
/// monitor work area so disconnected displays or bad geometry never strand the window offscreen.
pub fn clamp_bounds_to_monitors(window: &WebviewWindow, bounds: WindowBounds) -> WindowBounds {
    let clamped_w = bounds.width.clamp(340, 3840);
    let clamped_h = bounds.height.clamp(460, 2400);

    let monitors = window.available_monitors().unwrap_or_default();
    if monitors.is_empty() {
        return WindowBounds {
            x: bounds.x.max(0),
            y: bounds.y.max(0),
            width: clamped_w,
            height: clamped_h,
        };
    }

    // Pick monitor closest to saved top-left or containing center
    let mut best_rect = None;
    let mut best_dist = i64::MAX;
    for monitor in &monitors {
        let sf = monitor.scale_factor().max(0.5);
        let pos = monitor.position().to_logical::<i32>(sf);
        let size = monitor.size().to_logical::<i32>(sf);
        let right = pos.x + size.width;
        let bottom = pos.y + size.height;
        let inside = bounds.x >= pos.x - 100
            && bounds.x < right - 80
            && bounds.y >= pos.y
            && bounds.y < bottom - 80;
        if inside {
            best_rect = Some((pos.x, pos.y, size.width, size.height));
            break;
        }
        let cx = pos.x + size.width / 2;
        let cy = pos.y + size.height / 2;
        let dx = (bounds.x - cx) as i64;
        let dy = (bounds.y - cy) as i64;
        let dist = dx * dx + dy * dy;
        if dist < best_dist {
            best_dist = dist;
            best_rect = Some((pos.x, pos.y, size.width, size.height));
        }
    }

    let Some((mx, my, mw, mh)) = best_rect else {
        return WindowBounds {
            x: 80,
            y: 80,
            width: clamped_w,
            height: clamped_h,
        };
    };

    let safe_w = clamped_w.min(mw.max(340) as u32);
    let safe_h = clamped_h.min(mh.max(460) as u32);
    let max_x = mx + (mw - safe_w as i32).max(0);
    let max_y = my + (mh - safe_h as i32).max(0);

    WindowBounds {
        x: bounds.x.clamp(mx, max_x),
        y: bounds.y.clamp(my, max_y),
        width: safe_w,
        height: safe_h,
    }
}

fn capture_logical_window_bounds(window: &WebviewWindow) -> Option<WindowBounds> {
    if window.is_minimized().unwrap_or(false) {
        return None;
    }
    let sf = window.scale_factor().ok()?.max(0.5);
    let pos = window.outer_position().ok()?.to_logical::<i32>(sf);
    let size = window.inner_size().ok()?.to_logical::<u32>(sf);
    if size.width < 340 || size.height < 460 {
        return None;
    }
    Some(WindowBounds {
        x: pos.x,
        y: pos.y,
        width: size.width,
        height: size.height,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if !has_webview2_runtime() {
        show_missing_webview2_dialog(None);
        return;
    }

    let app = tauri::Builder::default()
        .setup(|app| {
            let exe_path = std::env::current_exe().unwrap_or_default();
            let std_local_dir = app.path().app_local_data_dir().ok();
            let portable_cfg = resolve_portable_config(&exe_path, std_local_dir);

            let persistence = portable_cfg
                .app_data_dir
                .clone()
                .and_then(|dir| PersistenceStore::new(dir).ok())
                .map(Arc::new);

            // Public release strictly locks DisabledTrashAdapter (Track B No-Go).
            let adapter = Arc::new(DisabledTrashAdapter);
            let registry = Arc::new(JobRegistry::new(
                adapter,
                persistence.clone(),
                Arc::new(SystemMonotonicClock::default()),
                Arc::new(SystemWallClock),
            ));

            let restored_settings = persistence
                .as_ref()
                .map(|p| p.load_settings().0)
                .unwrap_or_default();

            let backend_state = BackendState::new(
                registry.clone(),
                persistence,
                portable_cfg.is_portable,
                portable_cfg.is_read_only,
            );
            app.manage(backend_state);

            let mut main_window = app.get_webview_window(TRUSTED_WINDOW_LABEL);
            if main_window.is_none() {
                if let Some(win_cfg) = app
                    .config()
                    .app
                    .windows
                    .iter()
                    .find(|w| w.label == TRUSTED_WINDOW_LABEL)
                    .or_else(|| app.config().app.windows.first())
                {
                    let mut builder = WebviewWindowBuilder::from_config(app.handle(), win_cfg)?;
                    if let Some(wv_dir) = portable_cfg.webview_data_dir.clone() {
                        builder = builder.data_directory(wv_dir);
                    }
                    match builder.build() {
                        Ok(win) => {
                            main_window = Some(win);
                        }
                        Err(err) => {
                            show_missing_webview2_dialog(Some(&err.to_string()));
                            return Err(Box::new(err));
                        }
                    }
                }
            }

            if let Some(main_window) = main_window {
                let _ = main_window.set_always_on_top(restored_settings.always_on_top);
                if let Some(saved_bounds) = restored_settings.window_bounds {
                    let clamped = clamp_bounds_to_monitors(&main_window, saved_bounds);
                    let _ = main_window.set_size(LogicalSize::new(clamped.width, clamped.height));
                    let _ = main_window.set_position(LogicalPosition::new(clamped.x, clamped.y));
                }

                let app_handle = app.handle().clone();
                let window_for_events = main_window.clone();
                window_for_events.on_window_event(move |event| match event {
                    WindowEvent::Resized(_) | WindowEvent::Moved(_) => {
                        if let Some(win) = app_handle.get_webview_window(TRUSTED_WINDOW_LABEL) {
                            if let Some(bounds) = capture_logical_window_bounds(&win) {
                                let state = app_handle.state::<BackendState>();
                                if let Ok(mut guard) = state.latest_window_bounds.lock() {
                                    *guard = Some(bounds);
                                };
                            }
                        }
                    }
                    WindowEvent::DragDrop(drop_event) => match drop_event {
                        DragDropEvent::Enter { .. } => {
                            let _ = app_handle.emit_to(
                                TRUSTED_WINDOW_LABEL,
                                "shredly://native-drag-hover",
                                true,
                            );
                        }
                        DragDropEvent::Leave => {
                            let _ = app_handle.emit_to(
                                TRUSTED_WINDOW_LABEL,
                                "shredly://native-drag-hover",
                                false,
                            );
                        }
                        DragDropEvent::Drop { paths, .. } => {
                            let _ = app_handle.emit_to(
                                TRUSTED_WINDOW_LABEL,
                                "shredly://native-drag-hover",
                                false,
                            );
                            let paths = paths.clone();
                            let state = app_handle.state::<BackendState>();
                            let registry = state.registry.clone();
                            let mode = state.current_mode();
                            let handle_for_emit = app_handle.clone();
                            tauri::async_runtime::spawn_blocking(move || {
                                let result = import_authorized_paths(
                                    &registry,
                                    mode,
                                    JobAuthorizationSource::NativeDragDrop,
                                    paths,
                                );
                                let _ = handle_for_emit.emit_to(
                                    TRUSTED_WINDOW_LABEL,
                                    "shredly://native-drop-result",
                                    result,
                                );
                            });
                        }
                        _ => {}
                    },
                    WindowEvent::CloseRequested { .. } => {
                        let state = app_handle.state::<BackendState>();
                        state.shutdown();
                    }
                    _ => {}
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_runtime_capabilities,
            commands::select_images,
            commands::set_session_mode,
            commands::get_job_preview,
            commands::get_job,
            commands::start_job,
            commands::advance_job_to_shredding,
            commands::mark_animation_complete,
            commands::cancel_job,
            commands::load_settings,
            commands::save_settings,
            commands::set_always_on_top,
            commands::load_stats,
            commands::increment_simulation_stat,
            commands::reset_stats,
            commands::get_crash_recovery_notice,
            commands::acknowledge_crash_recovery_notice,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Shredly Tauri application");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
            if let Some(state) = app_handle.try_state::<BackendState>() {
                state.shutdown();
            }
        }
    });
}
