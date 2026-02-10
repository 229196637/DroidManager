use serde::{Deserialize, Serialize};

use super::scope::ConfigScope;

/// Represents an AGENTS.md file that provides instructions to the AI agent.
/// These files can exist at global (~/.factory/AGENTS.md) or project (<repo>/.factory/AGENTS.md) scope.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentsFile {
    /// Absolute path to the AGENTS.md file
    pub path: String,

    /// The scope this file belongs to (Global or Project)
    pub scope: ConfigScope,

    /// The full text content of the file
    pub content: String,

    /// ISO 8601 timestamp of last modification, if available
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_modified: Option<String>,
}

impl AgentsFile {
    /// Create a new AgentsFile with the given parameters.
    pub fn new(path: String, scope: ConfigScope, content: String) -> Self {
        Self {
            path,
            scope,
            content,
            last_modified: None,
        }
    }

    /// Returns the byte length of the content.
    pub fn content_length(&self) -> usize {
        self.content.len()
    }

    /// Returns true if the content is empty or only whitespace.
    pub fn is_empty(&self) -> bool {
        self.content.trim().is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_agents_file_new() {
        let file = AgentsFile::new(
            "/home/user/.factory/AGENTS.md".to_string(),
            ConfigScope::Global,
            "# Instructions\nBe helpful.".to_string(),
        );
        assert_eq!(file.content_length(), 26);
        assert!(!file.is_empty());
        assert!(file.last_modified.is_none());
    }

    #[test]
    fn test_agents_file_empty() {
        let file = AgentsFile::new(
            "/project/.factory/AGENTS.md".to_string(),
            ConfigScope::Project("/project".to_string()),
            "   \n  ".to_string(),
        );
        assert!(file.is_empty());
    }
}
