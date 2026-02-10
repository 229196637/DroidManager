use crate::managers::{CommandManager, ProjectRegistry};
use crate::models::{ConfigScope, SlashCommand};

#[tauri::command]
pub fn list_commands(scope: Option<ConfigScope>) -> Result<Vec<SlashCommand>, String> {
    match scope {
        Some(s) => CommandManager::list_commands(&s).map_err(|e| e.to_string()),
        None => {
            // List commands from ALL scopes: global + all registered projects
            let mut all_commands = Vec::new();

            // Global commands
            let global_commands = CommandManager::list_commands(&ConfigScope::Global)
                .map_err(|e| e.to_string())?;
            all_commands.extend(global_commands);

            // Project commands
            let projects = ProjectRegistry::list_projects().map_err(|e| e.to_string())?;
            for project in projects {
                let project_scope = ConfigScope::Project(project.path.clone());
                match CommandManager::list_commands(&project_scope) {
                    Ok(commands) => all_commands.extend(commands),
                    Err(e) => {
                        eprintln!(
                            "[commands::slash_commands] Warning: failed to list commands for project {}: {}",
                            project.path, e
                        );
                    }
                }
            }

            Ok(all_commands)
        }
    }
}

#[tauri::command]
pub fn get_command(scope: ConfigScope, name: String) -> Result<SlashCommand, String> {
    CommandManager::get_command(&scope, &name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_command(command: SlashCommand) -> Result<(), String> {
    CommandManager::save_command(&command).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_command(scope: ConfigScope, name: String) -> Result<(), String> {
    CommandManager::delete_command(&scope, &name).map_err(|e| e.to_string())
}
