use serde::{Deserialize, Deserializer, Serialize, Serializer};
use std::collections::HashMap;

/// Supported model providers for BYOK (Bring Your Own Key) configuration.
#[derive(Debug, Clone, PartialEq)]
pub enum Provider {
    Anthropic,
    OpenAi,
    GenericChatCompletionApi,
}

impl Serialize for Provider {
    fn serialize<S>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error>
    where
        S: Serializer,
    {
        let s = match self {
            Provider::Anthropic => "anthropic",
            Provider::OpenAi => "openai",
            Provider::GenericChatCompletionApi => "generic-chat-completion-api",
        };
        serializer.serialize_str(s)
    }
}

impl<'de> Deserialize<'de> for Provider {
    fn deserialize<D>(deserializer: D) -> std::result::Result<Self, D::Error>
    where
        D: Deserializer<'de>,
    {
        let s = String::deserialize(deserializer)?;
        match s.as_str() {
            "anthropic" => Ok(Provider::Anthropic),
            "openai" => Ok(Provider::OpenAi),
            "generic-chat-completion-api" => Ok(Provider::GenericChatCompletionApi),
            other => Err(serde::de::Error::custom(format!(
                "unknown provider '{}', expected one of: anthropic, openai, generic-chat-completion-api",
                other
            ))),
        }
    }
}

/// Represents a custom model configuration for BYOK (Bring Your Own Key).
///
/// This maps to the JSON format used in Factory's settings.json:
/// ```json
/// {
///   "model": "claude-opus-4-20250918",
///   "displayName": "My Custom Claude",
///   "baseUrl": "https://api.anthropic.com/v1",
///   "apiKey": "sk-...",
///   "provider": "anthropic",
///   "maxOutputTokens": 16384
/// }
/// ```
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomModel {
    /// The model identifier string
    pub model: String,

    /// Optional unique ID for this configuration
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,

    /// Optional display order index
    #[serde(skip_serializing_if = "Option::is_none")]
    pub index: Option<usize>,

    /// Optional human-readable display name
    #[serde(skip_serializing_if = "Option::is_none")]
    pub display_name: Option<String>,

    /// Base URL for the API endpoint
    pub base_url: String,

    /// API key for authentication
    pub api_key: String,

    /// The provider type
    pub provider: Provider,

    /// Optional maximum output tokens
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_output_tokens: Option<u32>,

    /// Whether the model does NOT support images (maps to noImageSupport in JSON)
    #[serde(rename = "noImageSupport", skip_serializing_if = "Option::is_none")]
    pub no_image_support: Option<bool>,

    /// Whether the model supports images
    #[serde(skip_serializing_if = "Option::is_none")]
    pub supports_images: Option<bool>,

    /// Extra arguments to pass to the API
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extra_args: Option<serde_json::Value>,

    /// Extra HTTP headers to include in API requests
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extra_headers: Option<HashMap<String, String>>,
}

impl CustomModel {
    /// Returns the effective display name: displayName if set, otherwise the model identifier.
    pub fn effective_name(&self) -> &str {
        self.display_name.as_deref().unwrap_or(&self.model)
    }

    /// Returns true if this model supports image inputs.
    pub fn has_image_support(&self) -> bool {
        if let Some(no_image) = self.no_image_support {
            return !no_image;
        }
        if let Some(supports) = self.supports_images {
            return supports;
        }
        // Default: assume image support based on provider
        matches!(self.provider, Provider::Anthropic | Provider::OpenAi)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_provider_serde() {
        let json = serde_json::to_string(&Provider::Anthropic).unwrap();
        assert_eq!(json, "\"anthropic\"");

        let json = serde_json::to_string(&Provider::OpenAi).unwrap();
        assert_eq!(json, "\"openai\"");

        let json = serde_json::to_string(&Provider::GenericChatCompletionApi).unwrap();
        assert_eq!(json, "\"generic-chat-completion-api\"");

        let parsed: Provider = serde_json::from_str("\"anthropic\"").unwrap();
        assert_eq!(parsed, Provider::Anthropic);

        let parsed: Provider = serde_json::from_str("\"generic-chat-completion-api\"").unwrap();
        assert_eq!(parsed, Provider::GenericChatCompletionApi);
    }

    #[test]
    fn test_custom_model_serde_roundtrip() {
        let model = CustomModel {
            model: "claude-opus-4-20250918".to_string(),
            id: Some("my-claude".to_string()),
            index: Some(0),
            display_name: Some("My Claude".to_string()),
            base_url: "https://api.anthropic.com/v1".to_string(),
            api_key: "sk-test-key".to_string(),
            provider: Provider::Anthropic,
            max_output_tokens: Some(16384),
            no_image_support: None,
            supports_images: Some(true),
            extra_args: None,
            extra_headers: None,
        };

        let json = serde_json::to_string_pretty(&model).unwrap();
        assert!(json.contains("\"displayName\""));
        assert!(json.contains("\"baseUrl\""));
        assert!(json.contains("\"apiKey\""));
        assert!(json.contains("\"maxOutputTokens\""));
        assert!(!json.contains("noImageSupport")); // None should be skipped

        let parsed: CustomModel = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed.model, "claude-opus-4-20250918");
        assert_eq!(parsed.effective_name(), "My Claude");
        assert!(parsed.has_image_support());
    }

    #[test]
    fn test_effective_name_fallback() {
        let model = CustomModel {
            model: "gpt-4".to_string(),
            id: None,
            index: None,
            display_name: None,
            base_url: "https://api.openai.com/v1".to_string(),
            api_key: "sk-test".to_string(),
            provider: Provider::OpenAi,
            max_output_tokens: None,
            no_image_support: None,
            supports_images: None,
            extra_args: None,
            extra_headers: None,
        };
        assert_eq!(model.effective_name(), "gpt-4");
    }

    #[test]
    fn test_no_image_support_flag() {
        let model = CustomModel {
            model: "local-llm".to_string(),
            id: None,
            index: None,
            display_name: None,
            base_url: "http://localhost:8080".to_string(),
            api_key: "none".to_string(),
            provider: Provider::GenericChatCompletionApi,
            max_output_tokens: None,
            no_image_support: Some(true),
            supports_images: None,
            extra_args: None,
            extra_headers: None,
        };
        assert!(!model.has_image_support());
    }
}
