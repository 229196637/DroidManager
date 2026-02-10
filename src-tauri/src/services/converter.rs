//! Configuration converter service for importing/exporting between CLI tools
//! Supports conversion between Factory, Claude Code, and OpenCode formats

use anyhow::{Context, Result, bail};
use std::path::{Path, PathBuf};
use std::fs;

use crate::services::scanner::ConfigSource;

/// Conversion target
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ConversionTarget {
    Factory,
    ClaudeCode,
    OpenCode,
}

impl ConversionTarget {
    pub fn as_str(&self) -> &'static str {
        match self {
            ConversionTarget::Factory => "factory",
            ConversionTarget::ClaudeCode => "claude",
            ConversionTarget::OpenCode => "opencode",
        }
    }
    
    /// Get the base directory for this target
    pub fn get_base_dir(&self) -> Result<PathBuf> {
        let home = dirs::home_dir().context("Could not find home directory")?;
        Ok(match self {
            ConversionTarget::Factory => home.join(".factory"),
            ConversionTarget::ClaudeCode => home.join(".claude"),
            ConversionTarget::OpenCode => home.join(".opencode"),
        })
    }
    
    /// Get the skills/commands directory for this target
    pub fn get_skills_dir(&self) -> Result<PathBuf> {
        let base = self.get_base_dir()?;
        Ok(match self {
            ConversionTarget::Factory => base.join("skills"),
            ConversionTarget::ClaudeCode => base.join("commands"),
            ConversionTarget::OpenCode => base.join("skills"),
        })
    }
    
    /// Get the droids/agents directory for this target
    pub fn get_droids_dir(&self) -> Result<PathBuf> {
        let base = self.get_base_dir()?;
        Ok(match self {
            ConversionTarget::Factory => base.join("droids"),
            ConversionTarget::ClaudeCode => base.join("agents"),
            ConversionTarget::OpenCode => base.join("droids"),
        })
    }
}

/// Conversion result
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversionResult {
    pub success: bool,
    pub source_path: String,
    pub target_path: String,
    pub message: String,
}

/// Convert a skill from one format to another
/// 
/// Factory SKILL.md format:
/// ```text
/// ---
/// name: skill-name
/// description: Description
/// allowed_tools: [tool1, tool2]
/// argument_hint: hint
/// ---
/// Skill body content
/// ```
/// 
/// Claude Code command format (similar but in commands/ directory)
pub fn convert_skill(
    source_path: &Path,
    target: ConversionTarget,
    new_name: Option<&str>,
) -> Result<ConversionResult> {
    // Read source skill
    let skill_file = if source_path.join("SKILL.md").exists() {
        source_path.join("SKILL.md")
    } else if source_path.join("skill.mdx").exists() {
        source_path.join("skill.mdx")
    } else {
        bail!("No SKILL.md or skill.mdx found in {:?}", source_path);
    };
    
    let content = fs::read_to_string(&skill_file)
        .with_context(|| format!("Failed to read skill file: {:?}", skill_file))?;
    
    // Parse frontmatter
    let (yaml, _body) = crate::parsers::frontmatter::parse_frontmatter(&content)?;
    
    // Get skill name
    let original_name = crate::parsers::frontmatter::get_yaml_string(&yaml, "name")
        .unwrap_or_else(|| {
            source_path.file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| "unnamed-skill".to_string())
        });
    
    let skill_name = new_name.unwrap_or(&original_name);
    
    // Create target directory
    let target_dir = target.get_skills_dir()?.join(skill_name);
    fs::create_dir_all(&target_dir)
        .with_context(|| format!("Failed to create directory: {:?}", target_dir))?;
    
    // Determine target file name based on target format
    let target_file = match target {
        ConversionTarget::Factory | ConversionTarget::OpenCode => target_dir.join("SKILL.md"),
        ConversionTarget::ClaudeCode => target_dir.join("SKILL.md"), // Claude also uses SKILL.md in commands/
    };
    
    // Write converted content (format is mostly compatible)
    fs::write(&target_file, &content)
        .with_context(|| format!("Failed to write skill file: {:?}", target_file))?;
    
    // Copy supporting files if any
    if let Ok(entries) = fs::read_dir(source_path) {
        for entry in entries.flatten() {
            let path = entry.path();
            let file_name = path.file_name().unwrap_or_default();
            
            // Skip the main skill file
            if file_name == "SKILL.md" || file_name == "skill.mdx" {
                continue;
            }
            
            // Copy other files
            let target_path = target_dir.join(file_name);
            if path.is_file() {
                fs::copy(&path, &target_path)?;
            } else if path.is_dir() {
                copy_dir_recursive(&path, &target_path)?;
            }
        }
    }
    
    Ok(ConversionResult {
        success: true,
        source_path: source_path.to_string_lossy().to_string(),
        target_path: target_dir.to_string_lossy().to_string(),
        message: format!("Successfully converted skill '{}' to {}", skill_name, target.as_str()),
    })
}

/// Convert a droid from one format to another
/// 
/// Factory droid format:
/// ```text
/// ---
/// name: droid-name
/// description: Description
/// model: claude-sonnet-4-20250514
/// reasoning_effort: medium
/// tools: all
/// ---
/// System prompt content
/// ```
/// 
/// Claude Code agent format (similar but in agents/ directory)
pub fn convert_droid(
    source_path: &Path,
    target: ConversionTarget,
    new_name: Option<&str>,
) -> Result<ConversionResult> {
    // Read source droid
    let content = fs::read_to_string(source_path)
        .with_context(|| format!("Failed to read droid file: {:?}", source_path))?;
    
    // Parse frontmatter
    let (yaml, _body) = crate::parsers::frontmatter::parse_frontmatter(&content)?;
    
    // Get droid name
    let original_name = crate::parsers::frontmatter::get_yaml_string(&yaml, "name")
        .unwrap_or_else(|| {
            source_path.file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| "unnamed-droid".to_string())
        });
    
    let droid_name = new_name.unwrap_or(&original_name);
    
    // Create target directory
    let target_dir = target.get_droids_dir()?;
    fs::create_dir_all(&target_dir)
        .with_context(|| format!("Failed to create directory: {:?}", target_dir))?;
    
    // Target file
    let target_file = target_dir.join(format!("{}.md", droid_name));
    
    // Write converted content (format is mostly compatible)
    fs::write(&target_file, &content)
        .with_context(|| format!("Failed to write droid file: {:?}", target_file))?;
    
    Ok(ConversionResult {
        success: true,
        source_path: source_path.to_string_lossy().to_string(),
        target_path: target_file.to_string_lossy().to_string(),
        message: format!("Successfully converted droid '{}' to {}", droid_name, target.as_str()),
    })
}

/// Export a skill to a specific target CLI
pub fn export_skill_to_target(
    skill_name: &str,
    source: ConfigSource,
    target: ConversionTarget,
) -> Result<ConversionResult> {
    // Find source skill directory
    let source_dir = match source {
        ConfigSource::Factory => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".factory")
                .join("skills")
                .join(skill_name)
        }
        ConfigSource::ClaudeCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".claude")
                .join("commands")
                .join(skill_name)
        }
        ConfigSource::OpenCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".opencode")
                .join("skills")
                .join(skill_name)
        }
    };
    
    if !source_dir.exists() {
        bail!("Source skill not found: {:?}", source_dir);
    }
    
    convert_skill(&source_dir, target, None)
}

/// Export a droid to a specific target CLI
pub fn export_droid_to_target(
    droid_name: &str,
    source: ConfigSource,
    target: ConversionTarget,
) -> Result<ConversionResult> {
    // Find source droid file
    let source_file = match source {
        ConfigSource::Factory => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".factory")
                .join("droids")
                .join(format!("{}.md", droid_name))
        }
        ConfigSource::ClaudeCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".claude")
                .join("agents")
                .join(format!("{}.md", droid_name))
        }
        ConfigSource::OpenCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".opencode")
                .join("droids")
                .join(format!("{}.md", droid_name))
        }
    };
    
    if !source_file.exists() {
        bail!("Source droid not found: {:?}", source_file);
    }
    
    convert_droid(&source_file, target, None)
}

/// Recursively copy a directory
fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<()> {
    fs::create_dir_all(dst)?;
    
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let path = entry.path();
        let target = dst.join(entry.file_name());
        
        if path.is_dir() {
            copy_dir_recursive(&path, &target)?;
        } else {
            fs::copy(&path, &target)?;
        }
    }
    
    Ok(())
}

/// Batch export all skills from one source to another
pub fn batch_export_skills(
    source: ConfigSource,
    target: ConversionTarget,
) -> Result<Vec<ConversionResult>> {
    let mut results = Vec::new();
    
    let source_dir = match source {
        ConfigSource::Factory => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".factory")
                .join("skills")
        }
        ConfigSource::ClaudeCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".claude")
                .join("commands")
        }
        ConfigSource::OpenCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".opencode")
                .join("skills")
        }
    };
    
    if !source_dir.exists() {
        return Ok(results);
    }
    
    for entry in fs::read_dir(&source_dir)? {
        let entry = entry?;
        let path = entry.path();
        
        if path.is_dir() {
            match convert_skill(&path, target, None) {
                Ok(result) => results.push(result),
                Err(e) => results.push(ConversionResult {
                    success: false,
                    source_path: path.to_string_lossy().to_string(),
                    target_path: String::new(),
                    message: format!("Failed: {}", e),
                }),
            }
        }
    }
    
    Ok(results)
}

/// Batch export all droids from one source to another
pub fn batch_export_droids(
    source: ConfigSource,
    target: ConversionTarget,
) -> Result<Vec<ConversionResult>> {
    let mut results = Vec::new();
    
    let source_dir = match source {
        ConfigSource::Factory => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".factory")
                .join("droids")
        }
        ConfigSource::ClaudeCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".claude")
                .join("agents")
        }
        ConfigSource::OpenCode => {
            dirs::home_dir()
                .context("Could not find home directory")?
                .join(".opencode")
                .join("droids")
        }
    };
    
    if !source_dir.exists() {
        return Ok(results);
    }
    
    for entry in fs::read_dir(&source_dir)? {
        let entry = entry?;
        let path = entry.path();
        
        if path.is_file() && path.extension().map(|e| e == "md").unwrap_or(false) {
            match convert_droid(&path, target, None) {
                Ok(result) => results.push(result),
                Err(e) => results.push(ConversionResult {
                    success: false,
                    source_path: path.to_string_lossy().to_string(),
                    target_path: String::new(),
                    message: format!("Failed: {}", e),
                }),
            }
        }
    }
    
    Ok(results)
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_conversion_target_as_str() {
        assert_eq!(ConversionTarget::Factory.as_str(), "factory");
        assert_eq!(ConversionTarget::ClaudeCode.as_str(), "claude");
        assert_eq!(ConversionTarget::OpenCode.as_str(), "opencode");
    }
    
    #[test]
    fn test_get_base_dir() {
        let factory_dir = ConversionTarget::Factory.get_base_dir().unwrap();
        assert!(factory_dir.ends_with(".factory"));
        
        let claude_dir = ConversionTarget::ClaudeCode.get_base_dir().unwrap();
        assert!(claude_dir.ends_with(".claude"));
        
        let opencode_dir = ConversionTarget::OpenCode.get_base_dir().unwrap();
        assert!(opencode_dir.ends_with(".opencode"));
    }
}
