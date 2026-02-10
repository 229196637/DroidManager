use crate::managers::SettingsManager;
use crate::models::Settings;

#[tauri::command]
pub fn get_settings() -> Result<Settings, String> {
    SettingsManager::read_global_settings().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_settings(settings: Settings) -> Result<(), String> {
    SettingsManager::write_global_settings(&settings).map_err(|e| e.to_string())
}
