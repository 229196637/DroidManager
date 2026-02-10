use std::path::PathBuf;

use anyhow::{Context, Result};

use crate::models::{ConfigScope, Settings};

/// Manages reading and writing of `settings.json` files at both global and project scopes.
///
/// Global settings live at `~/.factory/settings.json`.
/// Project settings live at `<project>/.factory/settings.json`.
pub struct SettingsManager;

impl SettingsManager {
    /// Read settings from a scope's `settings.json`.
    ///
    /// If the file does not exist, returns a default (empty) `Settings`.
    pub fn read_settings(scope: &ConfigScope) -> Result<Settings> {
        let path = Self::settings_path(scope);
        if !path.exists() {
            return Ok(Settings::default());
        }

        let content = std::fs::read_to_string(&path)
            .with_context(|| format!("Failed to read settings from {}", path.display()))?;

        let settings: Settings = serde_json::from_str(&content)
            .with_context(|| format!("Failed to parse settings from {}", path.display()))?;

        Ok(settings)
    }

    /// Write settings to a scope's `settings.json`.
    ///
    /// Creates parent directories if they don't exist.
    /// Preserves unknown fields via the `#[serde(flatten)]` extra map on `Settings`.
    pub fn write_settings(scope: &ConfigScope, settings: &Settings) -> Result<()> {
        let path = Self::settings_path(scope);

        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .with_context(|| format!("Failed to create directory {}", parent.display()))?;
        }

        let content = serde_json::to_string_pretty(settings)
            .context("Failed to serialize settings to JSON")?;

        std::fs::write(&path, content)
            .with_context(|| format!("Failed to write settings to {}", path.display()))?;

        Ok(())
    }

    /// Read the global settings file (`~/.factory/settings.json`).
    pub fn read_global_settings() -> Result<Settings> {
        Self::read_settings(&ConfigScope::Global)
    }

    /// Write the global settings file (`~/.factory/settings.json`).
    pub fn write_global_settings(settings: &Settings) -> Result<()> {
        Self::write_settings(&ConfigScope::Global, settings)
    }

    /// Get the path to `settings.json` for a given scope.
    fn settings_path(scope: &ConfigScope) -> PathBuf {
        scope.base_dir().join("settings.json")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_settings_path_global() {
        let path = SettingsManager::settings_path(&ConfigScope::Global);
        assert!(path.ends_with("settings.json"));
        assert!(path.to_string_lossy().contains(".factory"));
    }

    #[test]
    fn test_settings_path_project() {
        let scope = ConfigScope::Project("/tmp/my-project".to_string());
        let path = SettingsManager::settings_path(&scope);
        let expected = PathBuf::from("/tmp/my-project/.factory/settings.json");
        assert_eq!(path, expected);
    }

    #[test]
    fn test_read_missing_settings_returns_default() {
        let scope = ConfigScope::Project("/nonexistent/path/that/does/not/exist".to_string());
        let settings = SettingsManager::read_settings(&scope).unwrap();
        assert!(settings.custom_models.is_empty());
        assert!(settings.hooks.is_none());
        assert!(settings.extra.is_empty());
    }
}
