//! Unified scanner service for skills and droids from multiple sources
//! Supports Factory, Claude Code, and OpenCode configurations

use anyhow::{Context, Result};
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};

use crate::database::{self, CachedDroid, CachedSkill};
use crate::parsers::frontmatter::{parse_frontmatter, get_yaml_string};

/// Source of configuration
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ConfigSource {
    Factory,
    ClaudeCode,
    OpenCode,
}

impl ConfigSource {
    pub fn as_str(&self) -> &'static str {
        match self {
            ConfigSource::Factory => "factory",
            ConfigSource::ClaudeCode => "claude",
            ConfigSource::OpenCode => "opencode",
        }
    }
}

/// Scan result summary
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult {
    pub skills_found: usize,
    pub droids_found: usize,
    pub sources_scanned: Vec<String>,
    pub errors: Vec<String>,
}

/// Get all skill directories to scan
fn get_skill_directories() -> Vec<(PathBuf, ConfigSource, String, Option<String>)> {
    let mut dirs = Vec::new();
    
    // Factory global skills
    if let Some(home) = dirs::home_dir() {
        let factory_skills = home.join(".factory").join("skills");
        if factory_skills.exists() {
            dirs.push((factory_skills, ConfigSource::Factory, "global".to_string(), None));
        }
        
        // Claude Code commands (treated as skills)
        let claude_commands = home.join(".claude").join("commands");
        if claude_commands.exists() {
            dirs.push((claude_commands, ConfigSource::ClaudeCode, "global".to_string(), None));
        }
        
        // OpenCode skills
        let opencode_skills = home.join(".opencode").join("skills");
        if opencode_skills.exists() {
            dirs.push((opencode_skills, ConfigSource::OpenCode, "global".to_string(), None));
        }
    }
    
    dirs
}

/// Get all droid directories to scan
fn get_droid_directories() -> Vec<(PathBuf, ConfigSource, String, Option<String>)> {
    let mut dirs = Vec::new();
    
    if let Some(home) = dirs::home_dir() {
        // Factory global droids
        let factory_droids = home.join(".factory").join("droids");
        if factory_droids.exists() {
            dirs.push((factory_droids, ConfigSource::Factory, "global".to_string(), None));
        }
        
        // Claude Code agents (treated as droids)
        let claude_agents = home.join(".claude").join("agents");
        if claude_agents.exists() {
            dirs.push((claude_agents, ConfigSource::ClaudeCode, "global".to_string(), None));
        }
        
        // OpenCode droids
        let opencode_droids = home.join(".opencode").join("droids");
        if opencode_droids.exists() {
            dirs.push((opencode_droids, ConfigSource::OpenCode, "global".to_string(), None));
        }
    }
    
    dirs
}

/// Calculate content hash for change detection
fn calculate_hash(content: &str) -> String {
    let mut hasher = DefaultHasher::new();
    content.hash(&mut hasher);
    format!("{:x}", hasher.finish())
}

/// Scan a single skill directory
fn scan_skill_dir(
    skill_dir: &Path,
    source: ConfigSource,
    scope_type: &str,
    scope_path: Option<&str>,
) -> Result<Option<CachedSkill>> {
    // Look for SKILL.md or skill.mdx
    let skill_file = if skill_dir.join("SKILL.md").exists() {
        skill_dir.join("SKILL.md")
    } else if skill_dir.join("skill.mdx").exists() {
        skill_dir.join("skill.mdx")
    } else {
        return Ok(None);
    };
    
    let content = std::fs::read_to_string(&skill_file)
        .with_context(|| format!("Failed to read skill file: {:?}", skill_file))?;
    
    let (yaml, _body) = parse_frontmatter(&content)?;
    
    let name = get_yaml_string(&yaml, "name")
        .unwrap_or_else(|| {
            skill_dir.file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default()
        });
    
    let description = get_yaml_string(&yaml, "description");
    
    let id = format!("{}:{}:{}", source.as_str(), scope_type, name);
    let now = chrono::Utc::now().to_rfc3339();
    
    Ok(Some(CachedSkill {
        id,
        name,
        description,
        source: source.as_str().to_string(),
        scope_type: scope_type.to_string(),
        scope_path: scope_path.map(|s| s.to_string()),
        dir_path: skill_dir.to_string_lossy().to_string(),
        content_hash: calculate_hash(&content),
        last_scanned: now,
    }))
}

/// Scan a single droid file
fn scan_droid_file(
    droid_file: &Path,
    source: ConfigSource,
    scope_type: &str,
    scope_path: Option<&str>,
) -> Result<Option<CachedDroid>> {
    if !droid_file.extension().map(|e| e == "md").unwrap_or(false) {
        return Ok(None);
    }
    
    let content = std::fs::read_to_string(droid_file)
        .with_context(|| format!("Failed to read droid file: {:?}", droid_file))?;
    
    let (yaml, _body) = parse_frontmatter(&content)?;
    
    let name = get_yaml_string(&yaml, "name")
        .unwrap_or_else(|| {
            droid_file.file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default()
        });
    
    let description = get_yaml_string(&yaml, "description");
    let model = get_yaml_string(&yaml, "model").unwrap_or_else(|| "inherit".to_string());
    
    let id = format!("{}:{}:{}", source.as_str(), scope_type, name);
    let now = chrono::Utc::now().to_rfc3339();
    
    Ok(Some(CachedDroid {
        id,
        name,
        description,
        model,
        source: source.as_str().to_string(),
        scope_type: scope_type.to_string(),
        scope_path: scope_path.map(|s| s.to_string()),
        file_path: droid_file.to_string_lossy().to_string(),
        content_hash: calculate_hash(&content),
        last_scanned: now,
    }))
}

/// Scan all skills from all sources
pub fn scan_all_skills() -> Result<Vec<CachedSkill>> {
    let mut all_skills = Vec::new();
    let dirs = get_skill_directories();
    
    for (base_dir, source, scope_type, scope_path) in dirs {
        if !base_dir.exists() {
            continue;
        }
        
        // Each subdirectory is a skill
        let entries = std::fs::read_dir(&base_dir)
            .with_context(|| format!("Failed to read directory: {:?}", base_dir))?;
        
        for entry in entries {
            let entry = entry?;
            let path = entry.path();
            
            if path.is_dir() {
                match scan_skill_dir(&path, source, &scope_type, scope_path.as_deref()) {
                    Ok(Some(skill)) => {
                        all_skills.push(skill);
                    }
                    Ok(None) => {}
                    Err(e) => {
                        log::warn!("Failed to scan skill at {:?}: {}", path, e);
                    }
                }
            }
        }
    }
    
    Ok(all_skills)
}

/// Scan all droids from all sources
pub fn scan_all_droids() -> Result<Vec<CachedDroid>> {
    let mut all_droids = Vec::new();
    let dirs = get_droid_directories();
    
    for (base_dir, source, scope_type, scope_path) in dirs {
        if !base_dir.exists() {
            continue;
        }
        
        // Each .md file is a droid
        let entries = std::fs::read_dir(&base_dir)
            .with_context(|| format!("Failed to read directory: {:?}", base_dir))?;
        
        for entry in entries {
            let entry = entry?;
            let path = entry.path();
            
            if path.is_file() {
                match scan_droid_file(&path, source, &scope_type, scope_path.as_deref()) {
                    Ok(Some(droid)) => {
                        all_droids.push(droid);
                    }
                    Ok(None) => {}
                    Err(e) => {
                        log::warn!("Failed to scan droid at {:?}: {}", path, e);
                    }
                }
            }
        }
    }
    
    Ok(all_droids)
}

/// Scan all and update cache
pub fn scan_and_cache_all() -> Result<ScanResult> {
    let mut errors = Vec::new();
    let mut sources_scanned = Vec::new();
    
    // Scan skills
    let skills = match scan_all_skills() {
        Ok(s) => {
            sources_scanned.push("skills".to_string());
            s
        }
        Err(e) => {
            errors.push(format!("Failed to scan skills: {}", e));
            Vec::new()
        }
    };
    
    // Scan droids
    let droids = match scan_all_droids() {
        Ok(d) => {
            sources_scanned.push("droids".to_string());
            d
        }
        Err(e) => {
            errors.push(format!("Failed to scan droids: {}", e));
            Vec::new()
        }
    };
    
    // Clear and update cache
    if let Err(e) = database::clear_skill_cache() {
        errors.push(format!("Failed to clear skill cache: {}", e));
    }
    
    if let Err(e) = database::clear_droid_cache() {
        errors.push(format!("Failed to clear droid cache: {}", e));
    }
    
    // Insert skills
    for skill in &skills {
        if let Err(e) = database::upsert_skill(skill) {
            errors.push(format!("Failed to cache skill {}: {}", skill.name, e));
        }
    }
    
    // Insert droids
    for droid in &droids {
        if let Err(e) = database::upsert_droid(droid) {
            errors.push(format!("Failed to cache droid {}: {}", droid.name, e));
        }
    }
    
    Ok(ScanResult {
        skills_found: skills.len(),
        droids_found: droids.len(),
        sources_scanned,
        errors,
    })
}

/// Add project-specific directories to scan
pub fn scan_project_configs(project_path: &Path) -> Result<ScanResult> {
    let mut skills = Vec::new();
    let mut droids = Vec::new();
    let mut errors = Vec::new();
    
    let project_path_str = project_path.to_string_lossy().to_string();
    
    // Factory project skills
    let factory_skills = project_path.join(".factory").join("skills");
    if factory_skills.exists() {
        if let Ok(entries) = std::fs::read_dir(&factory_skills) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    match scan_skill_dir(&path, ConfigSource::Factory, "project", Some(&project_path_str)) {
                        Ok(Some(skill)) => skills.push(skill),
                        Ok(None) => {}
                        Err(e) => errors.push(format!("Skill scan error: {}", e)),
                    }
                }
            }
        }
    }
    
    // Factory project droids
    let factory_droids = project_path.join(".factory").join("droids");
    if factory_droids.exists() {
        if let Ok(entries) = std::fs::read_dir(&factory_droids) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() {
                    match scan_droid_file(&path, ConfigSource::Factory, "project", Some(&project_path_str)) {
                        Ok(Some(droid)) => droids.push(droid),
                        Ok(None) => {}
                        Err(e) => errors.push(format!("Droid scan error: {}", e)),
                    }
                }
            }
        }
    }
    
    // Claude Code project configs
    let claude_dir = project_path.join(".claude");
    if claude_dir.exists() {
        // Claude agents
        let claude_agents = claude_dir.join("agents");
        if claude_agents.exists() {
            if let Ok(entries) = std::fs::read_dir(&claude_agents) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.is_file() {
                        match scan_droid_file(&path, ConfigSource::ClaudeCode, "project", Some(&project_path_str)) {
                            Ok(Some(droid)) => droids.push(droid),
                            Ok(None) => {}
                            Err(e) => errors.push(format!("Claude agent scan error: {}", e)),
                        }
                    }
                }
            }
        }
        
        // Claude commands (as skills)
        let claude_commands = claude_dir.join("commands");
        if claude_commands.exists() {
            if let Ok(entries) = std::fs::read_dir(&claude_commands) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.is_dir() {
                        match scan_skill_dir(&path, ConfigSource::ClaudeCode, "project", Some(&project_path_str)) {
                            Ok(Some(skill)) => skills.push(skill),
                            Ok(None) => {}
                            Err(e) => errors.push(format!("Claude command scan error: {}", e)),
                        }
                    }
                }
            }
        }
    }
    
    // Cache the results
    for skill in &skills {
        let _ = database::upsert_skill(skill);
    }
    
    for droid in &droids {
        let _ = database::upsert_droid(droid);
    }
    
    Ok(ScanResult {
        skills_found: skills.len(),
        droids_found: droids.len(),
        sources_scanned: vec![project_path_str],
        errors,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_config_source_as_str() {
        assert_eq!(ConfigSource::Factory.as_str(), "factory");
        assert_eq!(ConfigSource::ClaudeCode.as_str(), "claude");
        assert_eq!(ConfigSource::OpenCode.as_str(), "opencode");
    }
    
    #[test]
    fn test_calculate_hash() {
        let hash1 = calculate_hash("hello");
        let hash2 = calculate_hash("hello");
        let hash3 = calculate_hash("world");
        
        assert_eq!(hash1, hash2);
        assert_ne!(hash1, hash3);
    }
}
