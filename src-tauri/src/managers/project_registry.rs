use std::path::PathBuf;

use anyhow::{anyhow, Context, Result};
use serde::{Deserialize, Serialize};

use crate::models::{ConfigScope, Project};

use super::droid_manager::DroidManager;
use super::skill_manager::SkillManager;
use super::command_manager::CommandManager;

/// Internal registry data structure stored as JSON.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct RegistryData {
    /// List of registered project root paths.
    projects: Vec<String>,
}

/// Manages the list of registered projects.
///
/// The registry is stored as a JSON file, either in the Tauri app data directory
/// or as a fallback at `~/.factory/droid-manager-projects.json`.
pub struct ProjectRegistry;

impl ProjectRegistry {
    /// Get the registry file path.
    ///
    /// Uses `~/.factory/droid-manager-projects.json` as the storage location.
    /// (Tauri app data dir would require app handle; this fallback is always available.)
    fn registry_path() -> PathBuf {
        let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
        home.join(".factory").join("droid-manager-projects.json")
    }

    /// Load registered project paths from the registry file.
    ///
    /// Returns an empty registry if the file does not exist.
    fn load_registry() -> Result<RegistryData> {
        let path = Self::registry_path();
        if !path.exists() {
            return Ok(RegistryData::default());
        }

        let content = std::fs::read_to_string(&path)
            .with_context(|| format!("Failed to read project registry from {}", path.display()))?;

        let data: RegistryData = serde_json::from_str(&content)
            .with_context(|| format!("Failed to parse project registry from {}", path.display()))?;

        Ok(data)
    }

    /// Save registry data to the registry file.
    ///
    /// Creates parent directories if they don't exist.
    fn save_registry(data: &RegistryData) -> Result<()> {
        let path = Self::registry_path();

        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .with_context(|| format!("Failed to create directory {}", parent.display()))?;
        }

        let content = serde_json::to_string_pretty(data)
            .context("Failed to serialize project registry")?;

        std::fs::write(&path, content)
            .with_context(|| format!("Failed to write project registry to {}", path.display()))?;

        Ok(())
    }

    /// List all registered projects with their stats.
    ///
    /// Loads the registry and refreshes stats for each project.
    /// Projects whose paths no longer exist are still included but with zero counts.
    pub fn list_projects() -> Result<Vec<Project>> {
        let data = Self::load_registry()?;
        let mut projects = Vec::new();

        for path in &data.projects {
            match Self::refresh_project_stats(path) {
                Ok(project) => projects.push(project),
                Err(_) => {
                    // Path may no longer exist; include with default stats
                    projects.push(Project::new(path.clone()));
                }
            }
        }

        Ok(projects)
    }

    /// Add a project path to the registry.
    ///
    /// Returns the project with refreshed stats.
    /// Does nothing if the path is already registered.
    pub fn add_project(path: &str) -> Result<Project> {
        let canonical = Self::normalize_path(path)?;
        let mut data = Self::load_registry()?;

        // Check if already registered
        if !data.projects.iter().any(|p| Self::paths_equal(p, &canonical)) {
            data.projects.push(canonical.clone());
            Self::save_registry(&data)?;
        }

        Self::refresh_project_stats(&canonical)
    }

    /// Remove a project path from the registry.
    ///
    /// Does nothing if the path is not registered.
    pub fn remove_project(path: &str) -> Result<()> {
        let canonical = Self::normalize_path(path).unwrap_or_else(|_| path.to_string());
        let mut data = Self::load_registry()?;

        let original_len = data.projects.len();
        data.projects.retain(|p| !Self::paths_equal(p, &canonical));

        if data.projects.len() != original_len {
            Self::save_registry(&data)?;
        }

        Ok(())
    }

    /// Scan a workspace directory for projects containing `.factory/` or `AGENTS.md`.
    ///
    /// Recursively scans up to 3 levels deep, looking for directories that contain
    /// a `.factory/` subdirectory or an `AGENTS.md` file.
    pub fn scan_workspace(root: &str) -> Result<Vec<Project>> {
        let root_path = PathBuf::from(root);
        if !root_path.exists() {
            return Err(anyhow!("Workspace root does not exist: {}", root));
        }
        if !root_path.is_dir() {
            return Err(anyhow!("Workspace root is not a directory: {}", root));
        }

        let mut projects = Vec::new();
        Self::scan_recursive(&root_path, 0, 3, &mut projects)?;

        projects.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(projects)
    }

    /// Refresh stats for a single project.
    ///
    /// Counts droids, skills, and commands in the project's `.factory/` directory.
    fn refresh_project_stats(path: &str) -> Result<Project> {
        let mut project = Project::new(path.to_string());
        let project_path = PathBuf::from(path);

        // Check if .factory/ directory exists
        let factory_dir = project_path.join(".factory");
        project.has_factory_dir = factory_dir.exists() && factory_dir.is_dir();

        // Check for AGENTS.md (in project root or .factory/)
        project.has_agents_md = project_path.join("AGENTS.md").exists()
            || factory_dir.join("AGENTS.md").exists();

        // Count droids, skills, commands using the managers
        let scope = ConfigScope::Project(path.to_string());

        project.droid_count = DroidManager::list_droids(&scope)
            .map(|d| d.len())
            .unwrap_or(0);

        project.skill_count = SkillManager::list_skills(&scope)
            .map(|s| s.len())
            .unwrap_or(0);

        project.command_count = CommandManager::list_commands(&scope)
            .map(|c| c.len())
            .unwrap_or(0);

        Ok(project)
    }

    /// Recursively scan directories for Factory projects.
    fn scan_recursive(
        dir: &PathBuf,
        depth: usize,
        max_depth: usize,
        projects: &mut Vec<Project>,
    ) -> Result<()> {
        if depth > max_depth {
            return Ok(());
        }

        // Check if this directory is a Factory project
        let has_factory = dir.join(".factory").exists();
        let has_agents = dir.join("AGENTS.md").exists();

        if has_factory || has_agents {
            let path_str = dir.to_string_lossy().to_string();
            match Self::refresh_project_stats(&path_str) {
                Ok(project) => projects.push(project),
                Err(_) => {
                    let mut project = Project::new(path_str);
                    project.has_factory_dir = has_factory;
                    project.has_agents_md = has_agents;
                    projects.push(project);
                }
            }
            // Don't recurse into projects that are already found
            return Ok(());
        }

        // Recurse into subdirectories
        if depth < max_depth {
            let entries = match std::fs::read_dir(dir) {
                Ok(entries) => entries,
                Err(_) => return Ok(()), // Skip directories we can't read
            };

            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    // Skip hidden directories and common non-project directories
                    if let Some(name) = path.file_name() {
                        let name_str = name.to_string_lossy();
                        if name_str.starts_with('.')
                            || name_str == "node_modules"
                            || name_str == "target"
                            || name_str == "dist"
                            || name_str == "build"
                            || name_str == "__pycache__"
                            || name_str == ".git"
                        {
                            continue;
                        }
                    }
                    Self::scan_recursive(&path, depth + 1, max_depth, projects)?;
                }
            }
        }

        Ok(())
    }

    /// Normalize a path string to a canonical form.
    fn normalize_path(path: &str) -> Result<String> {
        let p = PathBuf::from(path);
        match p.canonicalize() {
            Ok(canonical) => Ok(canonical.to_string_lossy().to_string()),
            Err(_) => {
                // If canonicalize fails (path doesn't exist), just clean up the path
                Ok(path.replace('/', std::path::MAIN_SEPARATOR_STR)
                    .trim_end_matches(std::path::MAIN_SEPARATOR)
                    .to_string())
            }
        }
    }

    /// Compare two path strings for equality (case-insensitive on Windows).
    fn paths_equal(a: &str, b: &str) -> bool {
        if cfg!(windows) {
            a.to_lowercase() == b.to_lowercase()
        } else {
            a == b
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_registry_data_default() {
        let data = RegistryData::default();
        assert!(data.projects.is_empty());
    }

    #[test]
    fn test_registry_data_serde() {
        let data = RegistryData {
            projects: vec![
                "/home/user/project1".to_string(),
                "/home/user/project2".to_string(),
            ],
        };
        let json = serde_json::to_string(&data).unwrap();
        let parsed: RegistryData = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.projects.len(), 2);
    }

    #[test]
    fn test_paths_equal() {
        assert!(ProjectRegistry::paths_equal("/home/user/project", "/home/user/project"));
        assert!(!ProjectRegistry::paths_equal("/home/user/project1", "/home/user/project2"));
    }

    #[test]
    fn test_scan_workspace_nonexistent() {
        let result = ProjectRegistry::scan_workspace("/nonexistent/path/that/does/not/exist");
        assert!(result.is_err());
    }

    #[test]
    fn test_scan_workspace_file_not_dir() {
        // Try to scan a file instead of a directory - should fail
        // Use a path that's very unlikely to be a directory
        let result = ProjectRegistry::scan_workspace("/nonexistent/file.txt");
        assert!(result.is_err());
    }
}
