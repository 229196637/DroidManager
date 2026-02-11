use crate::managers::{ModelManager, TestResult};
use crate::models::{CustomModel, SessionDefaultSettings};

#[tauri::command]
pub fn list_models() -> Result<Vec<CustomModel>, String> {
    ModelManager::list_models().map_err(|e| e.to_string())
}

/// Get models from droid's global settings (~/.factory/settings.json)
/// This is read-only and used for AI generation dialogs
#[tauri::command]
pub fn get_droid_models() -> Result<Vec<CustomModel>, String> {
    ModelManager::list_models().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_model(model: CustomModel) -> Result<(), String> {
    ModelManager::save_model(&model).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_model(index: usize) -> Result<(), String> {
    ModelManager::delete_model(index).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn test_model_connection(model: CustomModel) -> Result<TestResult, String> {
    ModelManager::test_model_connection(&model)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_default_model_settings() -> Result<SessionDefaultSettings, String> {
    ModelManager::get_default_model_settings().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_default_model_settings(settings: SessionDefaultSettings) -> Result<(), String> {
    ModelManager::save_default_model_settings(&settings).map_err(|e| e.to_string())
}
