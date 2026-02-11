use std::time::Instant;

use anyhow::{anyhow, Context, Result};
use serde::{Deserialize, Serialize};

use crate::models::{CustomModel, Provider, SessionDefaultSettings};

use super::settings_manager::SettingsManager;

/// Result of a model connection test.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TestResult {
    /// Whether the connection test succeeded
    pub success: bool,
    /// Human-readable message describing the result
    pub message: String,
    /// Latency in milliseconds, if the request completed
    #[serde(skip_serializing_if = "Option::is_none")]
    pub latency_ms: Option<u64>,
}

/// Manages custom models stored in global `settings.json`.
///
/// Custom models allow users to bring their own API keys (BYOK) for
/// various providers (Anthropic, OpenAI, generic chat completion APIs).
pub struct ModelManager;

impl ModelManager {
    /// List all custom models from global settings.
    ///
    /// Returns an empty list if no models are configured.
    pub fn list_models() -> Result<Vec<CustomModel>> {
        let settings = SettingsManager::read_global_settings()?;
        Ok(settings.custom_models)
    }

    /// Save a model (add or update by index).
    ///
    /// If the model has an `index` field set and a model at that index exists,
    /// it will be updated. Otherwise, the model is appended to the list.
    pub fn save_model(model: &CustomModel) -> Result<()> {
        let mut settings = SettingsManager::read_global_settings()?;

        if let Some(idx) = model.index {
            if idx < settings.custom_models.len() {
                settings.custom_models[idx] = model.clone();
            } else {
                settings.custom_models.push(model.clone());
            }
        } else {
            // Check if a model with the same model ID exists
            let existing = settings
                .custom_models
                .iter()
                .position(|m| m.model == model.model && m.base_url == model.base_url);

            if let Some(idx) = existing {
                settings.custom_models[idx] = model.clone();
            } else {
                settings.custom_models.push(model.clone());
            }
        }

        SettingsManager::write_global_settings(&settings)
            .context("Failed to save model to global settings")?;

        Ok(())
    }

    /// Delete a model by index.
    ///
    /// Returns an error if the index is out of bounds.
    pub fn delete_model(index: usize) -> Result<()> {
        let mut settings = SettingsManager::read_global_settings()?;

        if index >= settings.custom_models.len() {
            return Err(anyhow!(
                "Model index {} is out of bounds (have {} models)",
                index,
                settings.custom_models.len()
            ));
        }

        settings.custom_models.remove(index);

        SettingsManager::write_global_settings(&settings)
            .context("Failed to save settings after deleting model")?;

        Ok(())
    }

    /// Test model connection by sending a simple API request.
    ///
    /// Sends a minimal request to the model's API endpoint and measures latency.
    /// - For Anthropic: POST to `{base_url}/v1/messages`
    /// - For OpenAI/Generic: POST to `{base_url}/chat/completions`
    ///
    /// Uses a 10-second timeout.
    pub async fn test_model_connection(model: &CustomModel) -> Result<TestResult> {
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(10))
            .build()
            .context("Failed to create HTTP client")?;

        let start = Instant::now();

        let result = match model.provider {
            Provider::Anthropic => Self::test_anthropic(&client, model).await,
            Provider::OpenAi | Provider::GenericChatCompletionApi => {
                Self::test_openai_compatible(&client, model).await
            }
        };

        let latency_ms = start.elapsed().as_millis() as u64;

        match result {
            Ok(msg) => Ok(TestResult {
                success: true,
                message: msg,
                latency_ms: Some(latency_ms),
            }),
            Err(e) => Ok(TestResult {
                success: false,
                message: format!("Connection failed: {}", e),
                latency_ms: Some(latency_ms),
            }),
        }
    }

    /// Get default model settings from global settings.
    pub fn get_default_model_settings() -> Result<SessionDefaultSettings> {
        let settings = SettingsManager::read_global_settings()?;
        Ok(settings.session_default_settings.unwrap_or_default())
    }

    /// Save default model settings to global settings.
    ///
    /// Reads existing settings, updates only the session defaults, and writes back.
    pub fn save_default_model_settings(defaults: &SessionDefaultSettings) -> Result<()> {
        let mut settings = SettingsManager::read_global_settings()?;
        settings.session_default_settings = Some(defaults.clone());
        SettingsManager::write_global_settings(&settings)
            .context("Failed to save default model settings")?;
        Ok(())
    }

    /// Test connection to an Anthropic API endpoint.
    ///
    /// Sends a minimal messages request with `max_tokens: 1`.
    ///
    /// Key logic:
    /// - Official Anthropic API (api.anthropic.com) → uses native /v1/messages format
    /// - Proxy services → always use OpenAI-compatible /chat/completions format
    async fn test_anthropic(client: &reqwest::Client, model: &CustomModel) -> Result<String> {
        // Check if this is the official Anthropic API or a proxy service
        let is_official_api = model
            .base_url
            .to_lowercase()
            .contains("api.anthropic.com");

        let (url, body, use_native_format) = if is_official_api {
            // Official Anthropic API - use native format
            (
                format!("{}/v1/messages", model.base_url.trim_end_matches('/')),
                serde_json::json!({
                    "model": model.model,
                    "max_tokens": 1,
                    "messages": [
                        {
                            "role": "user",
                            "content": "Hello"
                        }
                    ]
                }),
                true,
            )
        } else {
            // Proxy service - use OpenAI-compatible format
            let endpoint = if model.base_url.contains("/chat/completions") {
                model.base_url.trim_end_matches('/').to_string()
            } else {
                format!("{}/chat/completions", model.base_url.trim_end_matches('/'))
            };
            (
                endpoint,
                serde_json::json!({
                    "model": model.model,
                    "max_tokens": 1,
                    "messages": [
                        {
                            "role": "user",
                            "content": "Hello"
                        }
                    ]
                }),
                false,
            )
        };

        let mut request = client
            .post(&url)
            .header("Content-Type", "application/json");

        if use_native_format {
            // Native Anthropic API headers
            request = request
                .header("x-api-key", &model.api_key)
                .header("anthropic-version", "2023-06-01");
        } else {
            // OpenAI-compatible headers (for proxy services)
            request = request.header("Authorization", format!("Bearer {}", model.api_key));
        }

        // Add extra headers if configured
        if let Some(ref headers) = model.extra_headers {
            for (key, value) in headers {
                request = request.header(key, value);
            }
        }

        let response = request
            .json(&body)
            .send()
            .await
            .context("Failed to send request to Anthropic API")?;

        let status = response.status();
        if status.is_success() {
            Ok(format!(
                "Connected successfully to Anthropic API (model: {})",
                model.model
            ))
        } else {
            let error_text = response.text().await.unwrap_or_default();
            Err(anyhow!(
                "Anthropic API returned status {}: {}",
                status,
                error_text
            ))
        }
    }

    /// Test connection to an OpenAI-compatible API endpoint.
    ///
    /// Sends a minimal chat completions request with `max_tokens: 1`.
    async fn test_openai_compatible(
        client: &reqwest::Client,
        model: &CustomModel,
    ) -> Result<String> {
        let url = format!(
            "{}/chat/completions",
            model.base_url.trim_end_matches('/')
        );

        let body = serde_json::json!({
            "model": model.model,
            "max_tokens": 1,
            "messages": [
                {
                    "role": "user",
                    "content": "Hello"
                }
            ]
        });

        let mut request = client
            .post(&url)
            .header("Content-Type", "application/json")
            .header("Authorization", format!("Bearer {}", model.api_key));

        // Add extra headers if configured
        if let Some(ref headers) = model.extra_headers {
            for (key, value) in headers {
                request = request.header(key, value);
            }
        }

        let response = request
            .json(&body)
            .send()
            .await
            .context("Failed to send request to OpenAI-compatible API")?;

        let status = response.status();
        let provider_name = match model.provider {
            Provider::OpenAi => "OpenAI",
            Provider::GenericChatCompletionApi => "Generic Chat Completion",
            _ => "API",
        };

        if status.is_success() {
            Ok(format!(
                "Connected successfully to {} API (model: {})",
                provider_name, model.model
            ))
        } else {
            let error_text = response.text().await.unwrap_or_default();
            Err(anyhow!(
                "{} API returned status {}: {}",
                provider_name,
                status,
                error_text
            ))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_test_result_serialization() {
        let result = TestResult {
            success: true,
            message: "Connected".to_string(),
            latency_ms: Some(150),
        };
        let json = serde_json::to_string(&result).unwrap();
        assert!(json.contains("\"success\":true"));
        assert!(json.contains("\"latencyMs\":150"));
    }

    #[test]
    fn test_test_result_no_latency() {
        let result = TestResult {
            success: false,
            message: "Timeout".to_string(),
            latency_ms: None,
        };
        let json = serde_json::to_string(&result).unwrap();
        assert!(!json.contains("latencyMs"));
    }
}
