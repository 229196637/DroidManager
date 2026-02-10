use serde::{Deserialize, Serialize};

/// Represents a discovered project that may have Factory configuration.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    /// Absolute path to the project root directory
    pub path: String,

    /// Project name (last component of the path)
    pub name: String,

    /// Whether the project has a .factory/ directory
    pub has_factory_dir: bool,

    /// Whether the project has an AGENTS.md file
    pub has_agents_md: bool,

    /// Number of droid configurations found
    pub droid_count: usize,

    /// Number of skill configurations found
    pub skill_count: usize,

    /// Number of slash command configurations found
    pub command_count: usize,
}

impl Project {
    /// Create a new Project from a path, with all counts initialized to zero.
    pub fn new(path: String) -> Self {
        let name = std::path::Path::new(&path)
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| path.clone());

        Self {
            path,
            name,
            has_factory_dir: false,
            has_agents_md: false,
            droid_count: 0,
            skill_count: 0,
            command_count: 0,
        }
    }

    /// Returns the total number of configuration items in this project.
    pub fn total_config_count(&self) -> usize {
        self.droid_count + self.skill_count + self.command_count
    }

    /// Returns true if the project has any Factory configuration.
    pub fn has_any_config(&self) -> bool {
        self.has_factory_dir || self.has_agents_md
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_project_new() {
        let project = Project::new("/home/user/my-project".to_string());
        assert_eq!(project.name, "my-project");
        assert_eq!(project.path, "/home/user/my-project");
        assert!(!project.has_factory_dir);
        assert!(!project.has_agents_md);
        assert_eq!(project.droid_count, 0);
        assert_eq!(project.total_config_count(), 0);
        assert!(!project.has_any_config());
    }

    #[test]
    fn test_project_with_config() {
        let mut project = Project::new("/home/user/my-project".to_string());
        project.has_factory_dir = true;
        project.has_agents_md = true;
        project.droid_count = 3;
        project.skill_count = 2;
        project.command_count = 1;

        assert_eq!(project.total_config_count(), 6);
        assert!(project.has_any_config());
    }
}
