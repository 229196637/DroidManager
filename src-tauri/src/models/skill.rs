use serde::{Deserialize, Serialize};

use super::scope::ConfigScope;

/// Represents a Skill configuration.
/// Skills are directories containing a main .md file and optional supporting files.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Skill {
    /// Skill name (derived from directory name)
    pub name: String,

    /// Optional description from frontmatter
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Optional list of allowed tools for this skill
    #[serde(skip_serializing_if = "Option::is_none")]
    pub allowed_tools: Option<Vec<String>>,

    /// Optional argument hint displayed to the user
    #[serde(skip_serializing_if = "Option::is_none")]
    pub argument_hint: Option<String>,

    /// Markdown body content of the skill
    pub body: String,

    /// The scope this skill belongs to (Global or Project)
    pub scope: ConfigScope,

    /// Absolute path to the skill directory
    pub dir_path: String,

    /// List of other files in the skill directory (relative filenames)
    pub supporting_files: Vec<String>,
}

impl Skill {
    /// Returns the full path to the main skill markdown file.
    pub fn main_file_path(&self) -> String {
        let dir = std::path::PathBuf::from(&self.dir_path);
        dir.join(format!("{}.md", self.name))
            .to_string_lossy()
            .to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_skill_main_file_path() {
        let skill = Skill {
            name: "my-skill".to_string(),
            description: Some("A test skill".to_string()),
            allowed_tools: Some(vec!["Read".to_string()]),
            argument_hint: None,
            body: "Skill body".to_string(),
            scope: ConfigScope::Global,
            dir_path: "/home/user/.factory/skills/my-skill".to_string(),
            supporting_files: vec!["helper.txt".to_string()],
        };
        let path = skill.main_file_path();
        assert!(path.ends_with("my-skill.md"));
    }
}
