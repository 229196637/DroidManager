use anyhow::{anyhow, Result};

/// Parse YAML frontmatter from a markdown file.
///
/// The expected format is:
/// ```text
/// ---
/// key: value
/// key2: value2
/// ---
///
/// Markdown body here
/// ```
///
/// Returns a tuple of (parsed YAML value, body string).
/// If no frontmatter is found, returns an empty YAML mapping and the full content as body.
pub fn parse_frontmatter(content: &str) -> Result<(serde_yaml::Value, String)> {
    let trimmed = content.trim_start();

    // Check if content starts with frontmatter delimiter
    if !trimmed.starts_with("---") {
        // No frontmatter: return empty mapping and full content as body
        return Ok((
            serde_yaml::Value::Mapping(serde_yaml::Mapping::new()),
            content.to_string(),
        ));
    }

    // Find the end of the opening delimiter line
    let after_first_delimiter = match trimmed[3..].find('\n') {
        Some(pos) => 3 + pos + 1,
        None => {
            // Only "---" with nothing after it
            return Ok((
                serde_yaml::Value::Mapping(serde_yaml::Mapping::new()),
                String::new(),
            ));
        }
    };

    // Verify the opening delimiter line is just "---" (possibly with trailing whitespace)
    let first_line = trimmed[3..after_first_delimiter - 1].trim();
    if !first_line.is_empty() {
        // The first line has content after "---", not a valid frontmatter delimiter
        return Ok((
            serde_yaml::Value::Mapping(serde_yaml::Mapping::new()),
            content.to_string(),
        ));
    }

    // Find the closing "---" delimiter
    let rest = &trimmed[after_first_delimiter..];
    let closing_pos = find_closing_delimiter(rest);

    match closing_pos {
        Some(pos) => {
            let yaml_str = &rest[..pos];
            let body_start = pos + 3; // skip "---"

            // Skip the rest of the closing delimiter line
            let body = if body_start < rest.len() {
                let after_close = &rest[body_start..];
                // Skip the newline after ---
                if after_close.starts_with('\n') {
                    after_close[1..].to_string()
                } else if after_close.starts_with("\r\n") {
                    after_close[2..].to_string()
                } else {
                    after_close.to_string()
                }
            } else {
                String::new()
            };

            // Parse the YAML
            let yaml_value: serde_yaml::Value = serde_yaml::from_str(yaml_str)
                .map_err(|e| anyhow!("Failed to parse YAML frontmatter: {}", e))?;

            // Ensure we got a mapping (or null which we convert to empty mapping)
            let yaml_value = match yaml_value {
                serde_yaml::Value::Null => {
                    serde_yaml::Value::Mapping(serde_yaml::Mapping::new())
                }
                serde_yaml::Value::Mapping(_) => yaml_value,
                _ => {
                    return Err(anyhow!(
                        "YAML frontmatter must be a mapping, got {:?}",
                        yaml_value
                    ));
                }
            };

            Ok((yaml_value, body))
        }
        None => Err(anyhow!(
            "Unclosed frontmatter: found opening '---' but no closing '---'"
        )),
    }
}

/// Find the position of the closing "---" delimiter.
/// The closing delimiter must be at the start of a line.
fn find_closing_delimiter(content: &str) -> Option<usize> {
    let mut pos = 0;
    for line in content.lines() {
        let trimmed_line = line.trim();
        if trimmed_line == "---" {
            // Found closing delimiter at the start of this line
            // Return the position of "---" within the content
            let line_start = pos;
            // Find the actual "---" within the line (skip leading whitespace)
            let dash_offset = line.find("---").unwrap_or(0);
            return Some(line_start + dash_offset);
        }
        pos += line.len() + 1; // +1 for the newline character
    }
    None
}

/// Serialize a YAML value and body back to frontmatter format.
///
/// Produces:
/// ```text
/// ---
/// key: value
/// ---
///
/// body content
/// ```
pub fn serialize_frontmatter(yaml: &serde_yaml::Value, body: &str) -> String {
    let yaml_str = serde_yaml::to_string(yaml).unwrap_or_default();

    let body = body.trim();
    if body.is_empty() {
        format!("---\n{}---\n", yaml_str)
    } else {
        format!("---\n{}---\n\n{}\n", yaml_str, body)
    }
}

/// Extract a string value from a YAML mapping by key.
pub fn get_yaml_string(yaml: &serde_yaml::Value, key: &str) -> Option<String> {
    yaml.as_mapping()
        .and_then(|m| m.get(&serde_yaml::Value::String(key.to_string())))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
}

/// Extract a string array from a YAML mapping by key.
pub fn get_yaml_string_array(yaml: &serde_yaml::Value, key: &str) -> Option<Vec<String>> {
    yaml.as_mapping()
        .and_then(|m| m.get(&serde_yaml::Value::String(key.to_string())))
        .and_then(|v| v.as_sequence())
        .map(|seq| {
            seq.iter()
                .filter_map(|v| v.as_str().map(|s| s.to_string()))
                .collect()
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_basic_frontmatter() {
        let content = "---\nname: test-droid\ndescription: A test\n---\n\nHello world\n";
        let (yaml, body) = parse_frontmatter(content).unwrap();

        assert_eq!(get_yaml_string(&yaml, "name").unwrap(), "test-droid");
        assert_eq!(get_yaml_string(&yaml, "description").unwrap(), "A test");
        assert_eq!(body.trim(), "Hello world");
    }

    #[test]
    fn test_parse_no_frontmatter() {
        let content = "Just some markdown\nwith no frontmatter\n";
        let (yaml, body) = parse_frontmatter(content).unwrap();

        assert!(yaml.as_mapping().unwrap().is_empty());
        assert_eq!(body, content);
    }

    #[test]
    fn test_parse_empty_frontmatter() {
        let content = "---\n---\n\nBody here\n";
        let (yaml, body) = parse_frontmatter(content).unwrap();

        assert!(yaml.as_mapping().unwrap().is_empty());
        assert_eq!(body.trim(), "Body here");
    }

    #[test]
    fn test_parse_unclosed_frontmatter() {
        let content = "---\nname: test\nno closing delimiter\n";
        let result = parse_frontmatter(content);
        assert!(result.is_err());
        assert!(result
            .unwrap_err()
            .to_string()
            .contains("Unclosed frontmatter"));
    }

    #[test]
    fn test_parse_frontmatter_with_array() {
        let content = "---\nname: test\ntools:\n  - Read\n  - Edit\n---\n\nBody\n";
        let (yaml, body) = parse_frontmatter(content).unwrap();

        assert_eq!(get_yaml_string(&yaml, "name").unwrap(), "test");
        let tools = get_yaml_string_array(&yaml, "tools").unwrap();
        assert_eq!(tools, vec!["Read", "Edit"]);
        assert_eq!(body.trim(), "Body");
    }

    #[test]
    fn test_serialize_frontmatter() {
        let mut mapping = serde_yaml::Mapping::new();
        mapping.insert(
            serde_yaml::Value::String("name".to_string()),
            serde_yaml::Value::String("test".to_string()),
        );
        let yaml = serde_yaml::Value::Mapping(mapping);

        let result = serialize_frontmatter(&yaml, "Hello world");
        assert!(result.starts_with("---\n"));
        assert!(result.contains("name: test"));
        assert!(result.contains("---\n\nHello world\n"));
    }

    #[test]
    fn test_serialize_frontmatter_empty_body() {
        let mapping = serde_yaml::Mapping::new();
        let yaml = serde_yaml::Value::Mapping(mapping);

        let result = serialize_frontmatter(&yaml, "");
        assert!(result.starts_with("---\n"));
        assert!(result.ends_with("---\n"));
        assert!(!result.contains("\n\n"));
    }

    #[test]
    fn test_roundtrip() {
        let original = "---\nname: my-droid\ndescription: A helpful droid\n---\n\nYou are a helpful assistant.\n";
        let (yaml, body) = parse_frontmatter(original).unwrap();
        let serialized = serialize_frontmatter(&yaml, &body);

        // Parse again to verify
        let (yaml2, body2) = parse_frontmatter(&serialized).unwrap();
        assert_eq!(get_yaml_string(&yaml, "name"), get_yaml_string(&yaml2, "name"));
        assert_eq!(
            get_yaml_string(&yaml, "description"),
            get_yaml_string(&yaml2, "description")
        );
        assert_eq!(body.trim(), body2.trim());
    }
}
