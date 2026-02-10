use crate::managers::ProjectRegistry;
use crate::models::Project;

#[tauri::command]
pub fn list_projects() -> Result<Vec<Project>, String> {
    ProjectRegistry::list_projects().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn add_project(path: String) -> Result<Project, String> {
    ProjectRegistry::add_project(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn remove_project(path: String) -> Result<(), String> {
    ProjectRegistry::remove_project(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn scan_workspace(root: String) -> Result<Vec<Project>, String> {
    ProjectRegistry::scan_workspace(&root).map_err(|e| e.to_string())
}
