use serde::{Deserialize, Serialize};
use std::path::PathBuf;

/// Represents the scope of a configuration item.
/// Global scope lives under ~/.factory/, while Project scope lives under <repo>/.factory/.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", content = "path", rename_all = "lowercase")]
pub enum ConfigScope {
    // Note: Default is Global, used when deserializing structs with #[serde(skip)] scope fields
    /// Global configuration stored in ~/.factory/
    Global,
    /// Project-specific configuration stored in <path>/.factory/
    Project(String),
}

impl Default for ConfigScope {
    fn default() -> Self {
        ConfigScope::Global
    }
}

impl ConfigScope {
    /// Returns the base directory for this scope.
    /// - Global: ~/.factory/
    /// - Project: <path>/.factory/
    pub fn base_dir(&self) -> PathBuf {
        match self {
            ConfigScope::Global => {
                let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
                home.join(".factory")
            }
            ConfigScope::Project(path) => PathBuf::from(path).join(".factory"),
        }
    }

    /// Returns a human-readable display name for this scope.
    /// - Global: "Global"
    /// - Project: the last component of the project path
    pub fn display_name(&self) -> String {
        match self {
            ConfigScope::Global => "Global".to_string(),
            ConfigScope::Project(path) => {
                let p = PathBuf::from(path);
                p.file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_else(|| path.clone())
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_global_display_name() {
        let scope = ConfigScope::Global;
        assert_eq!(scope.display_name(), "Global");
    }

    #[test]
    fn test_project_display_name() {
        let scope = ConfigScope::Project("/home/user/my-project".to_string());
        assert_eq!(scope.display_name(), "my-project");
    }

    #[test]
    fn test_global_base_dir() {
        let scope = ConfigScope::Global;
        let base = scope.base_dir();
        assert!(base.ends_with(".factory"));
    }

    #[test]
    fn test_project_base_dir() {
        let scope = ConfigScope::Project("/home/user/my-project".to_string());
        let base = scope.base_dir();
        assert_eq!(base, PathBuf::from("/home/user/my-project/.factory"));
    }
}
