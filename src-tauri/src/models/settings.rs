use serde::{Deserialize, Serialize};

use super::custom_model::CustomModel;
use super::hook::HooksConfig;

/// Default settings for new sessions.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SessionDefaultSettings {
    /// Default model to use
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,

    /// Default reasoning effort level
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reasoning_effort: Option<String>,

    /// Default autonomy mode
    #[serde(skip_serializing_if = "Option::is_none")]
    pub autonomy_mode: Option<String>,

    /// Reasoning effort for spec mode
    #[serde(skip_serializing_if = "Option::is_none")]
    pub spec_mode_reasoning_effort: Option<String>,
}

/// Represents the complete settings.json configuration.
///
/// Uses `#[serde(flatten)]` with `extra` to preserve any fields we don't
/// explicitly model, so they survive a read-modify-write cycle.
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    /// Custom model configurations (BYOK)
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub custom_models: Vec<CustomModel>,

    /// Default settings for new sessions
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session_default_settings: Option<SessionDefaultSettings>,

    /// Whether hooks are globally disabled
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hooks_disabled: Option<bool>,

    /// Hooks configuration
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hooks: Option<HooksConfig>,

    /// All other fields we don't explicitly model.
    /// This ensures we preserve unknown keys during read-modify-write.
    #[serde(flatten)]
    pub extra: serde_json::Map<String, serde_json::Value>,
}

impl Settings {
    /// Create a new empty Settings.
    pub fn new() -> Self {
        Self::default()
    }

    /// Returns true if hooks are enabled (not explicitly disabled).
    pub fn hooks_enabled(&self) -> bool {
        !self.hooks_disabled.unwrap_or(false)
    }

    /// Returns the number of custom models configured.
    pub fn custom_model_count(&self) -> usize {
        self.custom_models.len()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_settings_default() {
        let settings = Settings::new();
        assert!(settings.custom_models.is_empty());
        assert!(settings.session_default_settings.is_none());
        assert!(settings.hooks_disabled.is_none());
        assert!(settings.hooks.is_none());
        assert!(settings.extra.is_empty());
        assert!(settings.hooks_enabled());
    }

    #[test]
    fn test_settings_roundtrip_with_extra_fields() {
        let json = r#"{
            "customModels": [],
            "hooksDisabled": false,
            "someUnknownField": "preserved",
            "anotherField": 42
        }"#;

        let settings: Settings = serde_json::from_str(json).unwrap();
        assert!(!settings.hooks_disabled.unwrap());
        assert_eq!(
            settings.extra.get("someUnknownField").unwrap(),
            &serde_json::Value::String("preserved".to_string())
        );
        assert_eq!(
            settings.extra.get("anotherField").unwrap(),
            &serde_json::json!(42)
        );

        // Re-serialize and verify extra fields are preserved
        let output = serde_json::to_string_pretty(&settings).unwrap();
        assert!(output.contains("someUnknownField"));
        assert!(output.contains("preserved"));
        assert!(output.contains("anotherField"));
    }

    #[test]
    fn test_settings_with_session_defaults() {
        let json = r#"{
            "sessionDefaultSettings": {
                "model": "claude-opus-4-20250918",
                "reasoningEffort": "high",
                "autonomyMode": "auto"
            }
        }"#;

        let settings: Settings = serde_json::from_str(json).unwrap();
        let defaults = settings.session_default_settings.unwrap();
        assert_eq!(defaults.model.unwrap(), "claude-opus-4-20250918");
        assert_eq!(defaults.reasoning_effort.unwrap(), "high");
        assert_eq!(defaults.autonomy_mode.unwrap(), "auto");
        assert!(defaults.spec_mode_reasoning_effort.is_none());
    }

    #[test]
    fn test_hooks_enabled() {
        let mut settings = Settings::new();
        assert!(settings.hooks_enabled());

        settings.hooks_disabled = Some(true);
        assert!(!settings.hooks_enabled());

        settings.hooks_disabled = Some(false);
        assert!(settings.hooks_enabled());
    }
}
