use anyhow::{Context, Result};

use crate::models::{ConfigScope, HooksConfig};

use super::settings_manager::SettingsManager;

/// Manages hooks stored in `settings.json`.
///
/// Hooks are event-driven commands that execute at specific points in the
/// Factory workflow (e.g., before/after tool use, on notification, etc.).
/// They are stored as part of the settings configuration.
pub struct HookManager;

impl HookManager {
    /// Get hooks config from a scope's `settings.json`.
    ///
    /// Returns a default (empty) `HooksConfig` if no hooks are configured.
    pub fn get_hooks(scope: &ConfigScope) -> Result<HooksConfig> {
        let settings = SettingsManager::read_settings(scope)?;
        Ok(settings.hooks.unwrap_or_default())
    }

    /// Save hooks config to a scope's `settings.json`.
    ///
    /// Reads the existing settings, updates only the hooks field, and writes back.
    /// This preserves all other settings fields (custom models, session defaults, etc.).
    pub fn save_hooks(scope: &ConfigScope, hooks: &HooksConfig) -> Result<()> {
        let mut settings = SettingsManager::read_settings(scope)?;
        settings.hooks = Some(hooks.clone());
        SettingsManager::write_settings(scope, &settings)
            .context("Failed to save hooks to settings")?;
        Ok(())
    }

    /// Get the global `hooksDisabled` flag.
    ///
    /// Returns `false` if the flag is not set (hooks are enabled by default).
    pub fn get_hooks_disabled() -> Result<bool> {
        let settings = SettingsManager::read_global_settings()?;
        Ok(settings.hooks_disabled.unwrap_or(false))
    }

    /// Set the global `hooksDisabled` flag.
    ///
    /// Reads the existing global settings, updates the flag, and writes back.
    pub fn set_hooks_disabled(disabled: bool) -> Result<()> {
        let mut settings = SettingsManager::read_global_settings()?;
        settings.hooks_disabled = Some(disabled);
        SettingsManager::write_global_settings(&settings)
            .context("Failed to save hooksDisabled to global settings")?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_get_hooks_missing_settings() {
        let scope = ConfigScope::Project("/nonexistent/path/that/does/not/exist".to_string());
        let hooks = HookManager::get_hooks(&scope).unwrap();
        // Should return default empty hooks
        assert!(hooks.pre_tool_use.is_empty());
        assert!(hooks.post_tool_use.is_empty());
        assert!(hooks.notification.is_empty());
        assert!(hooks.stop.is_empty());
    }
}
