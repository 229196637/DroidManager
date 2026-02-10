//! Scanner commands for Tauri IPC

use crate::database::{self, CachedDroid, CachedSkill};
use crate::services::scanner::{self, ScanResult};

/// Scan all skills and droids from all sources and cache them
#[tauri::command]
pub fn scan_all_configs() -> Result<ScanResult, String> {
    scanner::scan_and_cache_all().map_err(|e| e.to_string())
}

/// Scan a specific project's configurations
#[tauri::command]
pub fn scan_project_configs(project_path: String) -> Result<ScanResult, String> {
    let path = std::path::Path::new(&project_path);
    scanner::scan_project_configs(path).map_err(|e| e.to_string())
}

/// Get all cached skills
#[tauri::command]
pub fn get_cached_skills() -> Result<Vec<CachedSkill>, String> {
    database::get_all_skills().map_err(|e| e.to_string())
}

/// Get all cached droids
#[tauri::command]
pub fn get_cached_droids() -> Result<Vec<CachedDroid>, String> {
    database::get_all_droids().map_err(|e| e.to_string())
}

/// Get cached skills by source
#[tauri::command]
pub fn get_cached_skills_by_source(source: String) -> Result<Vec<CachedSkill>, String> {
    database::get_skills_by_source(&source).map_err(|e| e.to_string())
}

/// Get cached droids by source
#[tauri::command]
pub fn get_cached_droids_by_source(source: String) -> Result<Vec<CachedDroid>, String> {
    database::get_droids_by_source(&source).map_err(|e| e.to_string())
}
