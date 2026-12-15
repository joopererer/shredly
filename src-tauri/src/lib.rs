pub mod commands;
pub mod files;
pub mod jobs;
pub mod settings;
pub mod trash_adapter;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::get_runtime_capabilities
        ])
        .run(tauri::generate_context!())
        .expect("error while running Shredly Tauri application");
}
