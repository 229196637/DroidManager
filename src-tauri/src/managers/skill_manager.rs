use std::path::Path;

use anyhow::{anyhow, Context, Result};

use crate::models::{ConfigScope, Skill};
use crate::parsers::frontmatter::{
    get_yaml_string, get_yaml_string_array, parse_frontmatter, serialize_frontmatter,
};

/// Manages skill directories in `{scope}/skills/`.
///
/// Each skill is a directory containing a main markdown file (`SKILL.md` or `skill.mdx`)
/// and optional supporting files. The directory name is the skill name.
pub struct SkillManager;

impl SkillManager {
    /// List all skills for a given scope.
    ///
    /// Reads all subdirectories from the `skills/` directory under the scope's base dir.
    /// Returns an empty list if the directory does not exist.
    pub fn list_skills(scope: &ConfigScope) -> Result<Vec<Skill>> {
        let skills_dir = scope.base_dir().join("skills");
        if !skills_dir.exists() {
            return Ok(Vec::new());
        }

        let mut skills = Vec::new();
        let entries = std::fs::read_dir(&skills_dir)
            .with_context(|| format!("Failed to read skills directory: {}", skills_dir.display()))?;

        for entry in entries {
            let entry = entry?;
            let path = entry.path();

            if path.is_dir() {
                match Self::parse_skill_dir(&path, scope) {
                    Ok(skill) => skills.push(skill),
                    Err(e) => {
                        eprintln!(
                            "[SkillManager] Warning: failed to parse skill dir {}: {}",
                            path.display(),
                            e
                        );
                    }
                }
            }
        }

        skills.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(skills)
    }

    /// Get a single skill by name and scope.
    ///
    /// The directory name matches the skill name.
    pub fn get_skill(scope: &ConfigScope, name: &str) -> Result<Skill> {
        let dir = scope.base_dir().join("skills").join(name);
        if !dir.exists() {
            return Err(anyhow!(
                "Skill '{}' not found at {}",
                name,
                dir.display()
            ));
        }
        Self::parse_skill_dir(&dir, scope)
    }

    /// Save a skill (create or update).
    ///
    /// Creates the skill directory and writes the main `SKILL.md` file.
    /// The frontmatter includes description, allowedTools, and argumentHint if present.
    pub fn save_skill(skill: &Skill) -> Result<()> {
        let skill_dir = Path::new(&skill.dir_path);
        std::fs::create_dir_all(skill_dir)
            .with_context(|| format!("Failed to create skill directory: {}", skill_dir.display()))?;

        // Build YAML frontmatter
        let mut mapping = serde_yaml::Mapping::new();

        if let Some(ref desc) = skill.description {
            mapping.insert(
                serde_yaml::Value::String("description".to_string()),
                serde_yaml::Value::String(desc.clone()),
            );
        }

        if let Some(ref tools) = skill.allowed_tools {
            let seq: Vec<serde_yaml::Value> = tools
                .iter()
                .map(|t| serde_yaml::Value::String(t.clone()))
                .collect();
            mapping.insert(
                serde_yaml::Value::String("allowedTools".to_string()),
                serde_yaml::Value::Sequence(seq),
            );
        }

        if let Some(ref hint) = skill.argument_hint {
            mapping.insert(
                serde_yaml::Value::String("argumentHint".to_string()),
                serde_yaml::Value::String(hint.clone()),
            );
        }

        let yaml = serde_yaml::Value::Mapping(mapping);
        let content = serialize_frontmatter(&yaml, &skill.body);

        // Write the main SKILL.md file
        let main_file = skill_dir.join("SKILL.md");
        std::fs::write(&main_file, content)
            .with_context(|| format!("Failed to write skill file: {}", main_file.display()))?;

        Ok(())
    }

    /// Delete a skill by name and scope.
    ///
    /// Removes the entire skill directory and all its contents.
    pub fn delete_skill(scope: &ConfigScope, name: &str) -> Result<()> {
        let dir = scope.base_dir().join("skills").join(name);
        if !dir.exists() {
            return Err(anyhow!(
                "Skill '{}' not found at {}",
                name,
                dir.display()
            ));
        }

        std::fs::remove_dir_all(&dir)
            .with_context(|| format!("Failed to delete skill directory: {}", dir.display()))?;

        Ok(())
    }

    /// List supporting files in a skill directory.
    ///
    /// Returns filenames of all files in the skill directory except the main skill file.
    pub fn list_skill_files(scope: &ConfigScope, name: &str) -> Result<Vec<String>> {
        let dir = scope.base_dir().join("skills").join(name);
        if !dir.exists() {
            return Ok(Vec::new());
        }

        let mut files = Vec::new();
        let entries = std::fs::read_dir(&dir)
            .with_context(|| format!("Failed to read skill directory: {}", dir.display()))?;

        for entry in entries {
            let entry = entry?;
            let path = entry.path();

            if path.is_file() {
                if let Some(filename) = path.file_name() {
                    let filename_str = filename.to_string_lossy().to_string();
                    // Exclude the main skill file
                    if !Self::is_main_skill_file(&filename_str) {
                        files.push(filename_str);
                    }
                }
            }
        }

        files.sort();
        Ok(files)
    }

    /// Save a supporting file in a skill directory.
    ///
    /// Creates the skill directory if it doesn't exist.
    pub fn save_skill_file(
        scope: &ConfigScope,
        skill_name: &str,
        filename: &str,
        content: &str,
    ) -> Result<()> {
        let dir = scope.base_dir().join("skills").join(skill_name);
        std::fs::create_dir_all(&dir)
            .with_context(|| format!("Failed to create skill directory: {}", dir.display()))?;

        let file_path = dir.join(filename);
        std::fs::write(&file_path, content)
            .with_context(|| format!("Failed to write skill file: {}", file_path.display()))?;

        Ok(())
    }

    /// Parse a skill directory into a `Skill` struct.
    ///
    /// Looks for the main skill file (case-insensitive: `SKILL.md`, `skill.md`, `SKILL.mdx`, `skill.mdx`)
    /// and reads its frontmatter for metadata.
    fn parse_skill_dir(dir: &Path, scope: &ConfigScope) -> Result<Skill> {
        let name = dir
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();

        // Find the main skill file (case-insensitive)
        let main_file = Self::find_main_skill_file(dir)?;

        let content = std::fs::read_to_string(&main_file)
            .with_context(|| format!("Failed to read skill file: {}", main_file.display()))?;

        let (yaml, body) = parse_frontmatter(&content)
            .with_context(|| format!("Failed to parse frontmatter in: {}", main_file.display()))?;

        let description = get_yaml_string(&yaml, "description");
        let allowed_tools = get_yaml_string_array(&yaml, "allowedTools");
        let argument_hint = get_yaml_string(&yaml, "argumentHint");

        // Collect supporting files (everything except the main skill file)
        let main_filename = main_file
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();

        let mut supporting_files = Vec::new();
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() {
                    if let Some(filename) = path.file_name() {
                        let filename_str = filename.to_string_lossy().to_string();
                        if filename_str != main_filename {
                            supporting_files.push(filename_str);
                        }
                    }
                }
            }
        }
        supporting_files.sort();

        Ok(Skill {
            name,
            description,
            allowed_tools,
            argument_hint,
            body,
            scope: scope.clone(),
            dir_path: dir.to_string_lossy().to_string(),
            supporting_files,
        })
    }

    /// Find the main skill file in a directory.
    ///
    /// Checks for (in priority order): `SKILL.md`, `skill.md`, `SKILL.mdx`, `skill.mdx`.
    /// Falls back to a case-insensitive search if none of the exact names match.
    fn find_main_skill_file(dir: &Path) -> Result<std::path::PathBuf> {
        // Check exact names in priority order
        let candidates = ["SKILL.md", "skill.md", "SKILL.mdx", "skill.mdx"];
        for candidate in &candidates {
            let path = dir.join(candidate);
            if path.exists() {
                return Ok(path);
            }
        }

        // Case-insensitive fallback: scan directory for any file matching skill.md or skill.mdx
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() {
                    if let Some(filename) = path.file_name() {
                        let lower = filename.to_string_lossy().to_lowercase();
                        if lower == "skill.md" || lower == "skill.mdx" {
                            return Ok(path);
                        }
                    }
                }
            }
        }

        Err(anyhow!(
            "No main skill file (SKILL.md or skill.mdx) found in {}",
            dir.display()
        ))
    }

    /// Check if a filename is the main skill file (case-insensitive).
    fn is_main_skill_file(filename: &str) -> bool {
        let lower = filename.to_lowercase();
        lower == "skill.md" || lower == "skill.mdx"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_main_skill_file() {
        assert!(SkillManager::is_main_skill_file("SKILL.md"));
        assert!(SkillManager::is_main_skill_file("skill.md"));
        assert!(SkillManager::is_main_skill_file("SKILL.mdx"));
        assert!(SkillManager::is_main_skill_file("skill.mdx"));
        assert!(SkillManager::is_main_skill_file("Skill.MD"));
        assert!(!SkillManager::is_main_skill_file("helper.md"));
        assert!(!SkillManager::is_main_skill_file("README.md"));
    }

    #[test]
    fn test_list_skills_missing_dir() {
        let scope = ConfigScope::Project("/nonexistent/path/that/does/not/exist".to_string());
        let skills = SkillManager::list_skills(&scope).unwrap();
        assert!(skills.is_empty());
    }

    #[test]
    fn test_list_skill_files_missing_dir() {
        let scope = ConfigScope::Project("/nonexistent/path/that/does/not/exist".to_string());
        let files = SkillManager::list_skill_files(&scope, "some-skill").unwrap();
        assert!(files.is_empty());
    }
}
