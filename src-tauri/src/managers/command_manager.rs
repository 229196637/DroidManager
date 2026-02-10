use std::path::Path;

use anyhow::{anyhow, Context, Result};

use crate::models::{CommandType, ConfigScope, SlashCommand};
use crate::parsers::frontmatter::{get_yaml_string, parse_frontmatter, serialize_frontmatter};

/// Manages command files in `{scope}/commands/` directories.
///
/// Each command is a file (typically `.md`) in the `commands/` directory.
/// The command name (slug) is derived from the filename.
pub struct CommandManager;

impl CommandManager {
    /// List all commands for a given scope.
    ///
    /// Reads all files from the `commands/` directory under the scope's base dir.
    /// Returns an empty list if the directory does not exist.
    pub fn list_commands(scope: &ConfigScope) -> Result<Vec<SlashCommand>> {
        let commands_dir = scope.base_dir().join("commands");
        if !commands_dir.exists() {
            return Ok(Vec::new());
        }

        let mut commands = Vec::new();
        let entries = std::fs::read_dir(&commands_dir).with_context(|| {
            format!(
                "Failed to read commands directory: {}",
                commands_dir.display()
            )
        })?;

        for entry in entries {
            let entry = entry?;
            let path = entry.path();

            if path.is_file() {
                match Self::parse_command_file(&path, scope) {
                    Ok(cmd) => commands.push(cmd),
                    Err(e) => {
                        eprintln!(
                            "[CommandManager] Warning: failed to parse {}: {}",
                            path.display(),
                            e
                        );
                    }
                }
            }
        }

        commands.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(commands)
    }

    /// Get a single command by name and scope.
    ///
    /// Searches the `commands/` directory for a file whose slug matches the given name.
    pub fn get_command(scope: &ConfigScope, name: &str) -> Result<SlashCommand> {
        let commands_dir = scope.base_dir().join("commands");
        if !commands_dir.exists() {
            return Err(anyhow!(
                "Command '{}' not found: commands directory does not exist",
                name
            ));
        }

        let entries = std::fs::read_dir(&commands_dir).with_context(|| {
            format!(
                "Failed to read commands directory: {}",
                commands_dir.display()
            )
        })?;

        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(filename) = path.file_name() {
                    let filename_str = filename.to_string_lossy().to_string();
                    let slug = SlashCommand::slug_from_filename(&filename_str);
                    if slug == name {
                        return Self::parse_command_file(&path, scope);
                    }
                }
            }
        }

        Err(anyhow!(
            "Command '{}' not found in {}",
            name,
            commands_dir.display()
        ))
    }

    /// Save a command (create or update).
    ///
    /// Writes the command file to the scope's `commands/` directory.
    /// For markdown commands, includes frontmatter with description and argumentHint.
    /// Creates the `commands/` directory if it doesn't exist.
    pub fn save_command(command: &SlashCommand) -> Result<()> {
        let commands_dir = command.scope.base_dir().join("commands");
        std::fs::create_dir_all(&commands_dir).with_context(|| {
            format!(
                "Failed to create commands directory: {}",
                commands_dir.display()
            )
        })?;

        let file_path = commands_dir.join(&command.filename);

        let content = match command.command_type {
            CommandType::Markdown => {
                // Build frontmatter for markdown commands
                let mut mapping = serde_yaml::Mapping::new();

                if let Some(ref desc) = command.description {
                    mapping.insert(
                        serde_yaml::Value::String("description".to_string()),
                        serde_yaml::Value::String(desc.clone()),
                    );
                }

                if let Some(ref hint) = command.argument_hint {
                    mapping.insert(
                        serde_yaml::Value::String("argumentHint".to_string()),
                        serde_yaml::Value::String(hint.clone()),
                    );
                }

                if mapping.is_empty() {
                    // No frontmatter needed, just write the body
                    command.body.clone()
                } else {
                    let yaml = serde_yaml::Value::Mapping(mapping);
                    serialize_frontmatter(&yaml, &command.body)
                }
            }
            CommandType::Executable => {
                // Executable commands are written as-is
                command.body.clone()
            }
        };

        std::fs::write(&file_path, &content)
            .with_context(|| format!("Failed to write command file: {}", file_path.display()))?;

        Ok(())
    }

    /// Delete a command by name and scope.
    ///
    /// Searches for the file matching the slug and removes it.
    pub fn delete_command(scope: &ConfigScope, name: &str) -> Result<()> {
        let commands_dir = scope.base_dir().join("commands");
        if !commands_dir.exists() {
            return Err(anyhow!(
                "Command '{}' not found: commands directory does not exist",
                name
            ));
        }

        let entries = std::fs::read_dir(&commands_dir).with_context(|| {
            format!(
                "Failed to read commands directory: {}",
                commands_dir.display()
            )
        })?;

        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(filename) = path.file_name() {
                    let filename_str = filename.to_string_lossy().to_string();
                    let slug = SlashCommand::slug_from_filename(&filename_str);
                    if slug == name {
                        std::fs::remove_file(&path).with_context(|| {
                            format!("Failed to delete command file: {}", path.display())
                        })?;
                        return Ok(());
                    }
                }
            }
        }

        Err(anyhow!(
            "Command '{}' not found in {}",
            name,
            commands_dir.display()
        ))
    }

    /// Parse a command file into a `SlashCommand` struct.
    ///
    /// Reads the file, detects the command type, and extracts frontmatter metadata
    /// for markdown commands.
    fn parse_command_file(path: &Path, scope: &ConfigScope) -> Result<SlashCommand> {
        let content = std::fs::read_to_string(path)
            .with_context(|| format!("Failed to read command file: {}", path.display()))?;

        let filename = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();

        let name = SlashCommand::slug_from_filename(&filename);
        let command_type = SlashCommand::detect_type(&content, &filename);

        let (description, argument_hint, body) = match command_type {
            CommandType::Markdown => {
                // Try to parse frontmatter for markdown commands
                match parse_frontmatter(&content) {
                    Ok((yaml, body)) => {
                        let desc = get_yaml_string(&yaml, "description");
                        let hint = get_yaml_string(&yaml, "argumentHint");
                        (desc, hint, body)
                    }
                    Err(_) => {
                        // If frontmatter parsing fails, treat entire content as body
                        (None, None, content.clone())
                    }
                }
            }
            CommandType::Executable => {
                // Executable commands don't have frontmatter
                (None, None, content.clone())
            }
        };

        Ok(SlashCommand {
            name,
            filename,
            description,
            argument_hint,
            command_type,
            body,
            scope: scope.clone(),
            file_path: path.to_string_lossy().to_string(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_list_commands_missing_dir() {
        let scope = ConfigScope::Project("/nonexistent/path/that/does/not/exist".to_string());
        let commands = CommandManager::list_commands(&scope).unwrap();
        assert!(commands.is_empty());
    }

    #[test]
    fn test_get_command_missing_dir() {
        let scope = ConfigScope::Project("/nonexistent/path/that/does/not/exist".to_string());
        let result = CommandManager::get_command(&scope, "test");
        assert!(result.is_err());
    }
}
