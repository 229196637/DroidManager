use crate::managers::{ProjectRegistry, SkillManager};
use crate::models::{ConfigScope, Skill};

#[tauri::command]
pub fn list_skills(scope: Option<ConfigScope>) -> Result<Vec<Skill>, String> {
    match scope {
        Some(s) => SkillManager::list_skills(&s).map_err(|e| e.to_string()),
        None => {
            // List skills from ALL scopes: global + all registered projects
            let mut all_skills = Vec::new();

            // Global skills
            let global_skills = SkillManager::list_skills(&ConfigScope::Global)
                .map_err(|e| e.to_string())?;
            all_skills.extend(global_skills);

            // Project skills
            let projects = ProjectRegistry::list_projects().map_err(|e| e.to_string())?;
            for project in projects {
                let project_scope = ConfigScope::Project(project.path.clone());
                match SkillManager::list_skills(&project_scope) {
                    Ok(skills) => all_skills.extend(skills),
                    Err(e) => {
                        eprintln!(
                            "[commands::skills] Warning: failed to list skills for project {}: {}",
                            project.path, e
                        );
                    }
                }
            }

            Ok(all_skills)
        }
    }
}

#[tauri::command]
pub fn get_skill(scope: ConfigScope, name: String) -> Result<Skill, String> {
    SkillManager::get_skill(&scope, &name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_skill(skill: Skill) -> Result<(), String> {
    SkillManager::save_skill(&skill).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_skill(scope: ConfigScope, name: String) -> Result<(), String> {
    SkillManager::delete_skill(&scope, &name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_skill_files(scope: ConfigScope, name: String) -> Result<Vec<String>, String> {
    SkillManager::list_skill_files(&scope, &name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_skill_file(
    scope: ConfigScope,
    skill_name: String,
    filename: String,
    content: String,
) -> Result<(), String> {
    SkillManager::save_skill_file(&scope, &skill_name, &filename, &content)
        .map_err(|e| e.to_string())
}
