#[tauri::command]
fn app_info() -> serde_json::Value {
    serde_json::json!({
        "name": "MOVIX Management",
        "version": env!("CARGO_PKG_VERSION"),
        "platform": std::env::consts::OS,
        "phase": "phase-1"
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info])
        .run(tauri::generate_context!())
        .expect("error while running MOVIX Management desktop application");
}
