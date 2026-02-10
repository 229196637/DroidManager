use crate::managers::{DroidManager, ProjectRegistry};
use crate::models::{ConfigScope, Droid};

#[tauri::command]
pub fn list_droids(scope: Option<ConfigScope>) -> Result<Vec<Droid>, String> {
    match scope {
        Some(s) => DroidManager::list_droids(&s).map_err(|e| e.to_string()),
        None => {
            // List droids from ALL scopes: global + all registered projects
            let mut all_droids = Vec::new();

            // Global droids
            let global_droids = DroidManager::list_droids(&ConfigScope::Global)
                .map_err(|e| e.to_string())?;
            all_droids.extend(global_droids);

            // Project droids
            let projects = ProjectRegistry::list_projects().map_err(|e| e.to_string())?;
            for project in projects {
                let project_scope = ConfigScope::Project(project.path.clone());
                match DroidManager::list_droids(&project_scope) {
                    Ok(droids) => all_droids.extend(droids),
                    Err(e) => {
                        eprintln!(
                            "[commands::droids] Warning: failed to list droids for project {}: {}",
                            project.path, e
                        );
                    }
                }
            }

            Ok(all_droids)
        }
    }
}

#[tauri::command]
pub fn get_droid(scope: ConfigScope, name: String) -> Result<Droid, String> {
    DroidManager::get_droid(&scope, &name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_droid(droid: Droid) -> Result<(), String> {
    DroidManager::save_droid(&droid).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_droid(scope: ConfigScope, name: String) -> Result<(), String> {
    DroidManager::delete_droid(&scope, &name).map_err(|e| e.to_string())
}
