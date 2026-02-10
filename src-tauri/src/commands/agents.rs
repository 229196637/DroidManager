use crate::managers::{AgentsManager, ProjectRegistry};
use crate::models::AgentsFile;

#[tauri::command]
pub fn list_agents_files() -> Result<Vec<AgentsFile>, String> {
    // Get all registered project paths
    let projects = ProjectRegistry::list_projects().map_err(|e| e.to_string())?;
    let project_paths: Vec<String> = projects.into_iter().map(|p| p.path).collect();

    AgentsManager::list_agents_files(&project_paths).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_agents_content(path: String) -> Result<String, String> {
    AgentsManager::get_agents_content(&path).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_agents_content(path: String, content: String) -> Result<(), String> {
    AgentsManager::save_agents_content(&path, &content).map_err(|e| e.to_string())
}
