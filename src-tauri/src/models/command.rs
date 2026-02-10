use serde::{Deserialize, Serialize};

use super::scope::ConfigScope;

/// The type of a slash command.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum CommandType {
    /// A markdown-based command (.md file)
    Markdown,
    /// An executable command (file with shebang)
    Executable,
}

/// Represents a slash command configuration.
/// Slash commands are files in the commands/ directory.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SlashCommand {
    /// Command name (slug derived from filename)
    pub name: String,

    /// Original filename
    pub filename: String,

    /// Optional description from frontmatter
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Optional argument hint
    #[serde(skip_serializing_if = "Option::is_none")]
    pub argument_hint: Option<String>,

    /// The type of command (Markdown or Executable)
    pub command_type: CommandType,

    /// Body content of the command
    pub body: String,

    /// The scope this command belongs to (Global or Project)
    pub scope: ConfigScope,

    /// Absolute path to the command file
    pub file_path: String,
}

impl SlashCommand {
    /// Derive a slug from a filename.
    /// Removes the file extension and replaces non-alphanumeric characters with hyphens.
    ///
    /// Examples:
    /// - "my-command.md" -> "my-command"
    /// - "run_tests.sh" -> "run-tests"
    /// - "build.py" -> "build"
    pub fn slug_from_filename(filename: &str) -> String {
        let stem = std::path::Path::new(filename)
            .file_stem()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| filename.to_string());

        // Replace underscores and other non-alphanumeric/non-hyphen chars with hyphens
        let slug: String = stem
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '-' {
                    c.to_ascii_lowercase()
                } else {
                    '-'
                }
            })
            .collect();

        // Remove leading/trailing hyphens and collapse multiple hyphens
        let mut result = String::new();
        let mut prev_hyphen = true; // treat start as if preceded by hyphen to skip leading
        for c in slug.chars() {
            if c == '-' {
                if !prev_hyphen {
                    result.push('-');
                }
                prev_hyphen = true;
            } else {
                result.push(c);
                prev_hyphen = false;
            }
        }

        // Remove trailing hyphen
        if result.ends_with('-') {
            result.pop();
        }

        result
    }

    /// Determine the command type from file content.
    /// If the file starts with a shebang (#!), it's executable; otherwise markdown.
    pub fn detect_type(content: &str, filename: &str) -> CommandType {
        if content.starts_with("#!") {
            CommandType::Executable
        } else if filename.ends_with(".md") {
            CommandType::Markdown
        } else {
            CommandType::Executable
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_slug_from_filename_md() {
        assert_eq!(SlashCommand::slug_from_filename("my-command.md"), "my-command");
    }

    #[test]
    fn test_slug_from_filename_sh() {
        assert_eq!(SlashCommand::slug_from_filename("run_tests.sh"), "run-tests");
    }

    #[test]
    fn test_slug_from_filename_no_ext() {
        assert_eq!(SlashCommand::slug_from_filename("build"), "build");
    }

    #[test]
    fn test_slug_from_filename_complex() {
        assert_eq!(
            SlashCommand::slug_from_filename("My__Complex  Name.py"),
            "my-complex-name"
        );
    }

    #[test]
    fn test_detect_type_shebang() {
        assert_eq!(
            SlashCommand::detect_type("#!/bin/bash\necho hello", "run.sh"),
            CommandType::Executable
        );
    }

    #[test]
    fn test_detect_type_markdown() {
        assert_eq!(
            SlashCommand::detect_type("# My Command\nDo something", "cmd.md"),
            CommandType::Markdown
        );
    }
}
