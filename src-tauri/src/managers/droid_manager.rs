use std::path::Path;

use anyhow::{anyhow, Context, Result};

use crate::models::{ConfigScope, Droid, ToolsConfig};
use crate::parsers::frontmatter::{get_yaml_string, parse_frontmatter};

/// Manages droid `.md` files in `{scope}/droids/` directories.
///
/// Each droid is a single markdown file with YAML frontmatter containing
/// configuration (name, description, model, tools, etc.) and a markdown body
/// that serves as the droid's system prompt.
pub struct DroidManager;

impl DroidManager {
    /// List all droids for a given scope.
    ///
    /// Reads all `.md` files from the `droids/` directory under the scope's base dir.
    /// Returns an empty list if the directory does not exist.
    pub fn list_droids(scope: &ConfigScope) -> Result<Vec<Droid>> {
        let droids_dir = scope.base_dir().join("droids");
        if !droids_dir.exists() {
            return Ok(Vec::new());
        }

        let mut droids = Vec::new();
        let entries = std::fs::read_dir(&droids_dir)
            .with_context(|| format!("Failed to read droids directory: {}", droids_dir.display()))?;

        for entry in entries {
            let entry = entry?;
            let path = entry.path();

            if path.is_file() {
                if let Some(ext) = path.extension() {
                    if ext == "md" {
                        match Self::parse_droid_file(&path, scope) {
                            Ok(droid) => droids.push(droid),
                            Err(e) => {
                                eprintln!(
                                    "[DroidManager] Warning: failed to parse {}: {}",
                                    path.display(),
                                    e
                                );
                            }
                        }
                    }
                }
            }
        }

        droids.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(droids)
    }

    /// Get a single droid by name and scope.
    ///
    /// The filename is derived as `{name}.md`.
    pub fn get_droid(scope: &ConfigScope, name: &str) -> Result<Droid> {
        let path = scope.base_dir().join("droids").join(format!("{}.md", name));
        if !path.exists() {
            return Err(anyhow!(
                "Droid '{}' not found at {}",
                name,
                path.display()
            ));
        }
        Self::parse_droid_file(&path, scope)
    }

    /// Save a droid (create or update).
    ///
    /// Writes the `.md` file to the droid's scope directory.
    /// The filename is derived from `droid.name + ".md"`.
    /// Creates the `droids/` directory if it doesn't exist.
    pub fn save_droid(droid: &Droid) -> Result<()> {
        let droids_dir = droid.scope.base_dir().join("droids");
        std::fs::create_dir_all(&droids_dir)
            .with_context(|| format!("Failed to create droids directory: {}", droids_dir.display()))?;

        let file_path = droids_dir.join(format!("{}.md", droid.name));
        let content = droid.to_file_content();

        std::fs::write(&file_path, content)
            .with_context(|| format!("Failed to write droid file: {}", file_path.display()))?;

        Ok(())
    }

    /// Delete a droid by name and scope.
    ///
    /// Removes the `.md` file from the `droids/` directory.
    pub fn delete_droid(scope: &ConfigScope, name: &str) -> Result<()> {
        let path = scope.base_dir().join("droids").join(format!("{}.md", name));
        if !path.exists() {
            return Err(anyhow!(
                "Droid '{}' not found at {}",
                name,
                path.display()
            ));
        }

        std::fs::remove_file(&path)
            .with_context(|| format!("Failed to delete droid file: {}", path.display()))?;

        Ok(())
    }

    /// Parse a single droid `.md` file into a `Droid` struct.
    ///
    /// 1. Reads the file content
    /// 2. Uses `parse_frontmatter` to extract YAML and body
    /// 3. Extracts name, description, model, reasoningEffort from YAML
    /// 4. Parses tools: if missing → All, if string → Category, if array → Explicit
    /// 5. Sets scope and file_path
    fn parse_droid_file(path: &Path, scope: &ConfigScope) -> Result<Droid> {
        let content = std::fs::read_to_string(path)
            .with_context(|| format!("Failed to read droid file: {}", path.display()))?;

        let (yaml, body) = parse_frontmatter(&content)
            .with_context(|| format!("Failed to parse frontmatter in: {}", path.display()))?;

        // Extract name: from YAML or fall back to filename stem
        let name = get_yaml_string(&yaml, "name").unwrap_or_else(|| {
            path.file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default()
        });

        let description = get_yaml_string(&yaml, "description");
        let model = get_yaml_string(&yaml, "model").unwrap_or_else(|| "inherit".to_string());
        let reasoning_effort = get_yaml_string(&yaml, "reasoningEffort");

        // Parse tools configuration
        let tools = Self::parse_tools_from_yaml(&yaml);

        Ok(Droid {
            name,
            description,
            model,
            reasoning_effort,
            tools,
            body,
            scope: scope.clone(),
            file_path: path.to_string_lossy().to_string(),
        })
    }

    /// Parse the `tools` field from YAML frontmatter.
    ///
    /// - If the key is missing or null → `ToolsConfig::All`
    /// - If the value is a string → `ToolsConfig::Category(string)`
    /// - If the value is an array of strings → `ToolsConfig::Explicit(vec)`
    fn parse_tools_from_yaml(yaml: &serde_yaml::Value) -> ToolsConfig {
        let tools_value = yaml
            .as_mapping()
            .and_then(|m| m.get(&serde_yaml::Value::String("tools".to_string())));

        match tools_value {
            None => ToolsConfig::All,
            Some(serde_yaml::Value::Null) => ToolsConfig::All,
            Some(serde_yaml::Value::String(s)) => ToolsConfig::Category(s.clone()),
            Some(serde_yaml::Value::Sequence(seq)) => {
                let tools: Vec<String> = seq
                    .iter()
                    .filter_map(|v| v.as_str().map(|s| s.to_string()))
                    .collect();
                ToolsConfig::Explicit(tools)
            }
            Some(_) => ToolsConfig::All, // Unknown type, default to All
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_tools_all() {
        let yaml = serde_yaml::Value::Mapping(serde_yaml::Mapping::new());
        let tools = DroidManager::parse_tools_from_yaml(&yaml);
        assert!(matches!(tools, ToolsConfig::All));
    }

    #[test]
    fn test_parse_tools_category() {
        let mut mapping = serde_yaml::Mapping::new();
        mapping.insert(
            serde_yaml::Value::String("tools".to_string()),
            serde_yaml::Value::String("read-only".to_string()),
        );
        let yaml = serde_yaml::Value::Mapping(mapping);
        let tools = DroidManager::parse_tools_from_yaml(&yaml);
        match tools {
            ToolsConfig::Category(cat) => assert_eq!(cat, "read-only"),
            _ => panic!("Expected Category"),
        }
    }

    #[test]
    fn test_parse_tools_explicit() {
        let mut mapping = serde_yaml::Mapping::new();
        mapping.insert(
            serde_yaml::Value::String("tools".to_string()),
            serde_yaml::Value::Sequence(vec![
                serde_yaml::Value::String("Read".to_string()),
                serde_yaml::Value::String("Edit".to_string()),
            ]),
        );
        let yaml = serde_yaml::Value::Mapping(mapping);
        let tools = DroidManager::parse_tools_from_yaml(&yaml);
        match tools {
            ToolsConfig::Explicit(list) => {
                assert_eq!(list, vec!["Read", "Edit"]);
            }
            _ => panic!("Expected Explicit"),
        }
    }

    #[test]
    fn test_list_droids_missing_dir() {
        let scope = ConfigScope::Project("/nonexistent/path/that/does/not/exist".to_string());
        let droids = DroidManager::list_droids(&scope).unwrap();
        assert!(droids.is_empty());
    }
}
