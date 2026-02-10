use std::path::PathBuf;

use anyhow::{anyhow, Context, Result};
use chrono::Utc;

use crate::models::{AgentsFile, ConfigScope};

/// Manages `AGENTS.md` files at global and project scopes.
///
/// `AGENTS.md` files provide instructions to the AI agent. They can exist at:
/// - Global scope: `~/.factory/AGENTS.md`
/// - Project scope: `<repo>/AGENTS.md` and/or `<repo>/.factory/AGENTS.md`
pub struct AgentsManager;

impl AgentsManager {
    /// List all `AGENTS.md` files across global and all registered project paths.
    ///
    /// Checks:
    /// 1. `~/.factory/AGENTS.md` (global)
    /// 2. For each project path: `<path>/AGENTS.md` and `<path>/.factory/AGENTS.md`
    ///
    /// Returns only files that actually exist on disk.
    pub fn list_agents_files(project_paths: &[String]) -> Result<Vec<AgentsFile>> {
        let mut files = Vec::new();

        // 1. Check global AGENTS.md
        let global_path = ConfigScope::Global.base_dir().join("AGENTS.md");
        if global_path.exists() {
            if let Ok(agents_file) = Self::read_agents_file(&global_path, ConfigScope::Global) {
                files.push(agents_file);
            }
        }

        // 2. Check each project path
        for project_path in project_paths {
            let scope = ConfigScope::Project(project_path.clone());

            // Check <path>/AGENTS.md (project root)
            let root_agents = PathBuf::from(project_path).join("AGENTS.md");
            if root_agents.exists() {
                if let Ok(agents_file) = Self::read_agents_file(&root_agents, scope.clone()) {
                    files.push(agents_file);
                }
            }

            // Check <path>/.factory/AGENTS.md
            let factory_agents = scope.base_dir().join("AGENTS.md");
            if factory_agents.exists() && factory_agents != root_agents {
                if let Ok(agents_file) = Self::read_agents_file(&factory_agents, scope) {
                    files.push(agents_file);
                }
            }
        }

        Ok(files)
    }

    /// Read content of a specific `AGENTS.md` file by its absolute path.
    pub fn get_agents_content(path: &str) -> Result<String> {
        let file_path = PathBuf::from(path);
        if !file_path.exists() {
            return Err(anyhow!("AGENTS.md file not found at {}", path));
        }

        std::fs::read_to_string(&file_path)
            .with_context(|| format!("Failed to read AGENTS.md from {}", path))
    }

    /// Write content to a specific `AGENTS.md` file by its absolute path.
    ///
    /// Creates parent directories if they don't exist.
    pub fn save_agents_content(path: &str, content: &str) -> Result<()> {
        let file_path = PathBuf::from(path);

        if let Some(parent) = file_path.parent() {
            std::fs::create_dir_all(parent)
                .with_context(|| format!("Failed to create directory {}", parent.display()))?;
        }

        std::fs::write(&file_path, content)
            .with_context(|| format!("Failed to write AGENTS.md to {}", path))?;

        Ok(())
    }

    /// Read an AGENTS.md file and construct an `AgentsFile` struct.
    fn read_agents_file(path: &PathBuf, scope: ConfigScope) -> Result<AgentsFile> {
        let content = std::fs::read_to_string(path)
            .with_context(|| format!("Failed to read {}", path.display()))?;

        let last_modified = std::fs::metadata(path)
            .ok()
            .and_then(|m| m.modified().ok())
            .map(|t| {
                let datetime: chrono::DateTime<Utc> = t.into();
                datetime.to_rfc3339()
            });

        let mut agents_file = AgentsFile::new(
            path.to_string_lossy().to_string(),
            scope,
            content,
        );
        agents_file.last_modified = last_modified;

        Ok(agents_file)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_list_agents_files_no_projects() {
        // With no project paths, should at most return the global file
        let files = AgentsManager::list_agents_files(&[]).unwrap();
        // We can't assert exact count since global file may or may not exist
        // but it should not error
        assert!(files.len() <= 1);
    }

    #[test]
    fn test_get_agents_content_missing() {
        let result = AgentsManager::get_agents_content("/nonexistent/path/AGENTS.md");
        assert!(result.is_err());
    }

    #[test]
    fn test_list_agents_files_nonexistent_projects() {
        let paths = vec!["/nonexistent/project1".to_string()];
        let files = AgentsManager::list_agents_files(&paths).unwrap();
        // Nonexistent paths should be silently skipped
        // Only global might exist
        for file in &files {
            assert!(PathBuf::from(&file.path).exists());
        }
    }
}
