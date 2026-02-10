use anyhow::Result;
use serde::{Deserialize, Deserializer, Serialize, Serializer};

use super::scope::ConfigScope;

/// Represents how tools are configured for a droid.
#[derive(Debug, Clone)]
pub enum ToolsConfig {
    /// All tools allowed (tools field omitted in YAML)
    All,
    /// A named category of tools, e.g. "read-only"
    Category(String),
    /// An explicit list of tool names, e.g. ["Read", "Edit"]
    Explicit(Vec<String>),
}

impl Serialize for ToolsConfig {
    fn serialize<S>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error>
    where
        S: Serializer,
    {
        use serde::ser::SerializeMap;
        match self {
            ToolsConfig::All => {
                let mut map = serializer.serialize_map(Some(1))?;
                map.serialize_entry("type", "all")?;
                map.end()
            }
            ToolsConfig::Category(cat) => {
                let mut map = serializer.serialize_map(Some(2))?;
                map.serialize_entry("type", "category")?;
                map.serialize_entry("value", cat)?;
                map.end()
            }
            ToolsConfig::Explicit(tools) => {
                let mut map = serializer.serialize_map(Some(2))?;
                map.serialize_entry("type", "explicit")?;
                map.serialize_entry("value", tools)?;
                map.end()
            }
        }
    }
}

impl<'de> Deserialize<'de> for ToolsConfig {
    fn deserialize<D>(deserializer: D) -> std::result::Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        let value: serde_json::Value = serde_json::Value::deserialize(deserializer)?;

        // Handle tagged format from frontend: {"type": "all"}, {"type": "category", "value": "read-only"}, etc.
        if let Some(obj) = value.as_object() {
            if let Some(type_val) = obj.get("type").and_then(|v| v.as_str()) {
                return match type_val {
                    "all" => Ok(ToolsConfig::All),
                    "category" => {
                        let val = obj.get("value").and_then(|v| v.as_str()).unwrap_or("read-only");
                        Ok(ToolsConfig::Category(val.to_string()))
                    }
                    "explicit" => {
                        let val = obj.get("value")
                            .and_then(|v| v.as_array())
                            .map(|arr| arr.iter().filter_map(|v| v.as_str().map(|s| s.to_string())).collect())
                            .unwrap_or_default();
                        Ok(ToolsConfig::Explicit(val))
                    }
                    _ => Err(serde::de::Error::custom(format!("unknown tools type: {}", type_val))),
                };
            }
        }

        // Handle YAML format: null, string, or array
        match &value {
            serde_json::Value::Null => Ok(ToolsConfig::All),
            serde_json::Value::String(s) => Ok(ToolsConfig::Category(s.clone())),
            serde_json::Value::Array(arr) => {
                let tools: Vec<String> = arr
                    .iter()
                    .filter_map(|v| v.as_str().map(|s| s.to_string()))
                    .collect();
                Ok(ToolsConfig::Explicit(tools))
            }
            _ => Err(serde::de::Error::custom(
                "tools must be a tagged object, string, array of strings, or null",
            )),
        }
    }
}

impl Default for ToolsConfig {
    fn default() -> Self {
        ToolsConfig::All
    }
}

/// Represents a Droid configuration parsed from a .md file with YAML frontmatter.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Droid {
    /// Droid name: lowercase letters, hyphens, underscores, digits
    pub name: String,

    /// Optional description (≤500 chars)
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Model identifier, defaults to "inherit"
    #[serde(default = "default_model")]
    pub model: String,

    /// Reasoning effort level: low, medium, or high
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reasoning_effort: Option<String>,

    /// Tools configuration
    #[serde(default)]
    pub tools: ToolsConfig,

    /// Markdown body content after the frontmatter
    #[serde(default)]
    pub body: String,

    /// The scope this droid belongs to (Global or Project)
    #[serde(default)]
    pub scope: ConfigScope,

    /// Absolute path to the .md file
    #[serde(default)]
    pub file_path: String,
}

fn default_model() -> String {
    "inherit".to_string()
}

impl Default for Droid {
    fn default() -> Self {
        Self {
            name: String::new(),
            description: None,
            model: default_model(),
            reasoning_effort: None,
            tools: ToolsConfig::All,
            body: String::new(),
            scope: ConfigScope::Global,
            file_path: String::new(),
        }
    }
}

impl Droid {
    /// Serialize the droid back to a file content string (YAML frontmatter + markdown body).
    pub fn to_file_content(&self) -> String {
        let mut frontmatter = serde_yaml::Mapping::new();

        // name is always present
        frontmatter.insert(
            serde_yaml::Value::String("name".to_string()),
            serde_yaml::Value::String(self.name.clone()),
        );

        // description
        if let Some(ref desc) = self.description {
            frontmatter.insert(
                serde_yaml::Value::String("description".to_string()),
                serde_yaml::Value::String(desc.clone()),
            );
        }

        // model (only if not default)
        if self.model != "inherit" {
            frontmatter.insert(
                serde_yaml::Value::String("model".to_string()),
                serde_yaml::Value::String(self.model.clone()),
            );
        }

        // reasoningEffort
        if let Some(ref effort) = self.reasoning_effort {
            frontmatter.insert(
                serde_yaml::Value::String("reasoningEffort".to_string()),
                serde_yaml::Value::String(effort.clone()),
            );
        }

        // tools
        match &self.tools {
            ToolsConfig::All => {
                // Omit tools field entirely
            }
            ToolsConfig::Category(cat) => {
                frontmatter.insert(
                    serde_yaml::Value::String("tools".to_string()),
                    serde_yaml::Value::String(cat.clone()),
                );
            }
            ToolsConfig::Explicit(tools) => {
                let seq: Vec<serde_yaml::Value> = tools
                    .iter()
                    .map(|t| serde_yaml::Value::String(t.clone()))
                    .collect();
                frontmatter.insert(
                    serde_yaml::Value::String("tools".to_string()),
                    serde_yaml::Value::Sequence(seq),
                );
            }
        }

        let yaml_str =
            serde_yaml::to_string(&serde_yaml::Value::Mapping(frontmatter)).unwrap_or_default();

        let body = self.body.trim();
        if body.is_empty() {
            format!("---\n{}---\n", yaml_str)
        } else {
            format!("---\n{}---\n\n{}\n", yaml_str, body)
        }
    }

    /// Validate the droid configuration. Returns a list of validation errors.
    pub fn validate(&self) -> Result<(), Vec<String>> {
        let mut errors = Vec::new();

        // Validate name: must be non-empty, lowercase + hyphens + underscores + digits
        if self.name.is_empty() {
            errors.push("Name is required".to_string());
        } else {
            let name_re = regex::Regex::new(r"^[a-z0-9_-]+$").unwrap();
            if !name_re.is_match(&self.name) {
                errors.push(format!(
                    "Name '{}' must contain only lowercase letters, digits, hyphens, and underscores",
                    self.name
                ));
            }
        }

        // Validate description length
        if let Some(ref desc) = self.description {
            if desc.len() > 500 {
                errors.push(format!(
                    "Description is {} chars, maximum is 500",
                    desc.len()
                ));
            }
        }

        // Validate reasoning effort
        if let Some(ref effort) = self.reasoning_effort {
            let valid_efforts = ["low", "medium", "high"];
            if !valid_efforts.contains(&effort.as_str()) {
                errors.push(format!(
                    "reasoningEffort '{}' must be one of: low, medium, high",
                    effort
                ));
            }
        }

        // Validate model is not empty
        if self.model.is_empty() {
            errors.push("Model cannot be empty".to_string());
        }

        if errors.is_empty() {
            Ok(())
        } else {
            Err(errors)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_valid_droid() {
        let droid = Droid {
            name: "my-droid_1".to_string(),
            description: Some("A test droid".to_string()),
            model: "inherit".to_string(),
            reasoning_effort: Some("high".to_string()),
            tools: ToolsConfig::Explicit(vec!["Read".to_string(), "Edit".to_string()]),
            body: "You are a helpful assistant.".to_string(),
            scope: ConfigScope::Global,
            file_path: "/home/user/.factory/droids/my-droid.md".to_string(),
        };
        assert!(droid.validate().is_ok());
    }

    #[test]
    fn test_invalid_name() {
        let droid = Droid {
            name: "My Droid!".to_string(),
            ..Default::default()
        };
        let result = droid.validate();
        assert!(result.is_err());
        let errors = result.unwrap_err();
        assert!(errors.iter().any(|e| e.contains("must contain only")));
    }

    #[test]
    fn test_description_too_long() {
        let droid = Droid {
            name: "test".to_string(),
            description: Some("x".repeat(501)),
            ..Default::default()
        };
        let result = droid.validate();
        assert!(result.is_err());
        let errors = result.unwrap_err();
        assert!(errors.iter().any(|e| e.contains("maximum is 500")));
    }

    #[test]
    fn test_to_file_content_roundtrip() {
        let droid = Droid {
            name: "test-droid".to_string(),
            description: Some("A test".to_string()),
            model: "inherit".to_string(),
            reasoning_effort: None,
            tools: ToolsConfig::All,
            body: "Hello world".to_string(),
            scope: ConfigScope::Global,
            file_path: String::new(),
        };
        let content = droid.to_file_content();
        assert!(content.starts_with("---\n"));
        assert!(content.contains("name: test-droid"));
        assert!(content.contains("Hello world"));
    }

    #[test]
    fn test_tools_config_serialization() {
        // Category
        let json = serde_json::to_string(&ToolsConfig::Category("read-only".to_string())).unwrap();
        assert!(json.contains("\"type\":\"category\""));
        assert!(json.contains("\"value\":\"read-only\""));

        // Explicit
        let json = serde_json::to_string(&ToolsConfig::Explicit(vec![
            "Read".to_string(),
            "Edit".to_string(),
        ]))
        .unwrap();
        assert!(json.contains("\"type\":\"explicit\""));
        assert!(json.contains("\"value\":[\"Read\",\"Edit\"]"));

        // All
        let json = serde_json::to_string(&ToolsConfig::All).unwrap();
        assert!(json.contains("\"type\":\"all\""));
    }
}
