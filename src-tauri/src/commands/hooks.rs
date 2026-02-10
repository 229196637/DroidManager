use crate::managers::HookManager;
use crate::models::{ConfigScope, HooksConfig};

#[tauri::command]
pub fn get_hooks(scope: ConfigScope) -> Result<HooksConfig, String> {
    HookManager::get_hooks(&scope).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_hooks(scope: ConfigScope, hooks: HooksConfig) -> Result<(), String> {
    HookManager::save_hooks(&scope, &hooks).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_hooks_disabled() -> Result<bool, String> {
    HookManager::get_hooks_disabled().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_hooks_disabled(disabled: bool) -> Result<(), String> {
    HookManager::set_hooks_disabled(disabled).map_err(|e| e.to_string())
}
