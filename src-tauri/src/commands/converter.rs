//! Tauri commands for configuration conversion between CLI tools

use crate::services::converter::{
    ConversionTarget, ConversionResult,
    export_skill_to_target, export_droid_to_target,
    batch_export_skills, batch_export_droids,
};
use crate::services::scanner::ConfigSource;

/// Convert source string to ConfigSource enum
fn parse_source(source: &str) -> Result<ConfigSource, String> {
    match source.to_lowercase().as_str() {
        "factory" => Ok(ConfigSource::Factory),
        "claude" | "claudecode" => Ok(ConfigSource::ClaudeCode),
        "opencode" => Ok(ConfigSource::OpenCode),
        _ => Err(format!("Unknown source: {}", source)),
    }
}

/// Convert target string to ConversionTarget enum
fn parse_target(target: &str) -> Result<ConversionTarget, String> {
    match target.to_lowercase().as_str() {
        "factory" => Ok(ConversionTarget::Factory),
        "claude" | "claudecode" => Ok(ConversionTarget::ClaudeCode),
        "opencode" => Ok(ConversionTarget::OpenCode),
        _ => Err(format!("Unknown target: {}", target)),
    }
}

/// Export a single skill to another CLI tool
#[tauri::command]
pub async fn export_skill(
    skill_name: String,
    source: String,
    target: String,
) -> Result<ConversionResult, String> {
    let source = parse_source(&source)?;
    let target = parse_target(&target)?;
    
    export_skill_to_target(&skill_name, source, target)
        .map_err(|e| e.to_string())
}

/// Export a single droid to another CLI tool
#[tauri::command]
pub async fn export_droid(
    droid_name: String,
    source: String,
    target: String,
) -> Result<ConversionResult, String> {
    let source = parse_source(&source)?;
    let target = parse_target(&target)?;
    
    export_droid_to_target(&droid_name, source, target)
        .map_err(|e| e.to_string())
}

/// Batch export all skills from one source to another
#[tauri::command]
pub async fn batch_export_all_skills(
    source: String,
    target: String,
) -> Result<Vec<ConversionResult>, String> {
    let source = parse_source(&source)?;
    let target = parse_target(&target)?;
    
    batch_export_skills(source, target)
        .map_err(|e| e.to_string())
}

/// Batch export all droids from one source to another
#[tauri::command]
pub async fn batch_export_all_droids(
    source: String,
    target: String,
) -> Result<Vec<ConversionResult>, String> {
    let source = parse_source(&source)?;
    let target = parse_target(&target)?;
    
    batch_export_droids(source, target)
        .map_err(|e| e.to_string())
}

/// Get available CLI tools (check which directories exist)
#[tauri::command]
pub async fn get_available_cli_tools() -> Result<Vec<String>, String> {
    let mut tools = Vec::new();
    
    if let Some(home) = dirs::home_dir() {
        if home.join(".factory").exists() {
            tools.push("factory".to_string());
        }
        if home.join(".claude").exists() {
            tools.push("claude".to_string());
        }
        if home.join(".opencode").exists() {
            tools.push("opencode".to_string());
        }
    }
    
    Ok(tools)
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_parse_source() {
        assert!(matches!(parse_source("factory"), Ok(ConfigSource::Factory)));
        assert!(matches!(parse_source("claude"), Ok(ConfigSource::ClaudeCode)));
        assert!(matches!(parse_source("claudecode"), Ok(ConfigSource::ClaudeCode)));
        assert!(matches!(parse_source("opencode"), Ok(ConfigSource::OpenCode)));
        assert!(parse_source("unknown").is_err());
    }
    
    #[test]
    fn test_parse_target() {
        assert!(matches!(parse_target("factory"), Ok(ConversionTarget::Factory)));
        assert!(matches!(parse_target("claude"), Ok(ConversionTarget::ClaudeCode)));
        assert!(matches!(parse_target("opencode"), Ok(ConversionTarget::OpenCode)));
        assert!(parse_target("unknown").is_err());
    }
}
